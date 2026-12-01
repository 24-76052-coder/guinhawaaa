<?php

declare(strict_types=1);

/**
 * Import the generated Dec 2025 - Nov 2026 daily sales totals into MySQL as
 * completed POS sales. The workbook only has daily aggregates, so transactions
 * and line items are rebuilt deterministically from the real product catalog.
 *
 * Usage:
 *   php backend/scripts/import_dec2025_sales.php --fresh
 *   php backend/scripts/import_dec2025_sales.php --dry-run
 */

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "CLI only.\n");
    exit(1);
}

require __DIR__ . '/../bootstrap.php';

use Guinhawa\Database;
use Guinhawa\Schema;

$options = getopt('', ['fresh', 'dry-run', 'file::']);
$dryRun = isset($options['dry-run']);
$fresh = isset($options['fresh']);
$file = is_string($options['file'] ?? null) ? $options['file'] : __DIR__ . '/data/dec2025_daily.json';

if (!is_file($file)) {
    fwrite(STDERR, "Missing daily data file: {$file}\n");
    exit(1);
}

$days = json_decode((string) file_get_contents($file), true);
if (!is_array($days)) {
    fwrite(STDERR, "Invalid JSON in {$file}\n");
    exit(1);
}

$allowedCategories = ['Feeds', 'Accessories', 'Medicine', 'Dog Food', 'Cat Food'];
$variantRows = Database::fetchAll(
    'SELECT p.id AS product_id, p.name, p.category, v.variant_key, v.unit, v.price
     FROM `' . Schema::t('products') . '` p
     JOIN `' . Schema::t('product_variants') . '` v ON v.product_id = p.id
     ORDER BY p.id, v.variant_key'
);

$variants = [];
$byCategory = array_fill_keys($allowedCategories, []);
foreach ($variantRows as $row) {
    $category = (string) $row['category'];
    if (!in_array($category, $allowedCategories, true)) {
        continue;
    }
    $variant = [
        'product_id' => (int) $row['product_id'],
        'product_name' => (string) $row['name'],
        'category' => $category,
        'variant_key' => (string) $row['variant_key'],
        'unit' => (string) $row['unit'],
        'price' => (float) $row['price'],
    ];
    $variants[] = $variant;
    $byCategory[$category][] = $variant;
}

if (!$variants) {
    fwrite(STDERR, "No usable product variants found.\n");
    exit(1);
}

$dryWeights = ['Feeds' => 0.55, 'Medicine' => 0.14, 'Accessories' => 0.13, 'Dog Food' => 0.12, 'Cat Food' => 0.06];
$rainyWeights = ['Feeds' => 0.535, 'Medicine' => 0.16, 'Accessories' => 0.13, 'Dog Food' => 0.12, 'Cat Food' => 0.055];

/**
 * Pick a category using the seasonal revenue-mix weights.
 */
function pickCategory(array $weights): string
{
    $roll = mt_rand() / mt_getrandmax();
    $total = array_sum($weights);
    $target = $roll * $total;
    $running = 0.0;
    foreach ($weights as $name => $weight) {
        $running += $weight;
        if ($target <= $running) {
            return $name;
        }
    }
    return array_key_last($weights);
}

function pickVariant(array $byCategory, string $category): array
{
    $pool = $byCategory[$category];
    return $pool[mt_rand(0, count($pool) - 1)];
}

function divisorVariant(array $byCategory, array $weights, int $amount, int $maxQty = 60): ?array
{
    $categories = array_keys($weights);
    shuffle($categories);
    foreach ($categories as $category) {
        foreach ($byCategory[$category] as $variant) {
            $price = (int) round($variant['price']);
            if ($price > 0 && $amount % $price === 0) {
                $qty = intdiv($amount, $price);
                if ($qty >= 1 && $qty <= $maxQty) {
                    return [$variant, $qty];
                }
            }
        }
    }
    return null;
}

/**
 * Decompose an exact peso amount into 1-3 real product line items.
 */
function decompose(
    int $amount,
    array $byCategory,
    array $weights,
    array $variants
): ?array {
    if ($amount <= 0) {
        return [];
    }

    $one = divisorVariant($byCategory, $weights, $amount, 60);
    if ($one) {
        return [$one];
    }

    for ($attempt = 0; $attempt < 120; $attempt += 1) {
        $category = pickCategory($weights);
        $first = pickVariant($byCategory, $category);
        $price = (int) round($first['price']);
        if ($price < 1 || $price >= $amount) {
            continue;
        }
        $qty = mt_rand(1, min(40, intdiv($amount - 1, $price)));
        $remainder = $amount - $price * $qty;
        $second = divisorVariant($byCategory, $weights, $remainder, 40);
        if ($second) {
            return [[$first, $qty], $second];
        }
    }

    for ($attempt = 0; $attempt < 220; $attempt += 1) {
        $category = pickCategory($weights);
        $first = pickVariant($byCategory, $category);
        $p1 = (int) round($first['price']);
        if ($p1 < 1 || $p1 >= $amount - 1) {
            continue;
        }
        $q1 = mt_rand(1, min(25, intdiv($amount - 2, $p1)));
        $rem1 = $amount - $p1 * $q1;
        if ($rem1 < 2) {
            continue;
        }
        $category2 = pickCategory($weights);
        $second = pickVariant($byCategory, $category2);
        $p2 = (int) round($second['price']);
        if ($p2 < 1 || $p2 >= $rem1) {
            continue;
        }
        $q2 = mt_rand(1, min(25, intdiv($rem1 - 1, $p2)));
        $rem2 = $rem1 - $p2 * $q2;
        $third = divisorVariant($byCategory, $weights, $rem2, 40);
        if ($third) {
            return [[$first, $q1], [$second, $q2], $third];
        }
    }

    // Exhaustive fallback over the cheapest variants.
    $cheap = $variants;
    usort($cheap, static fn (array $a, array $b): int => $a['price'] <=> $b['price']);
    $cheap = array_slice($cheap, 0, 60);
    foreach ($cheap as $first) {
        $p1 = (int) round($first['price']);
        if ($p1 < 1) {
            continue;
        }
        for ($q1 = 1; $q1 <= min(50, intdiv($amount, $p1)); $q1 += 1) {
            $rem1 = $amount - $p1 * $q1;
            if ($rem1 < 1) {
                break;
            }
            foreach ($cheap as $second) {
                $p2 = (int) round($second['price']);
                if ($p2 < 1) {
                    continue;
                }
                for ($q2 = 1; $q2 <= min(50, intdiv($rem1, $p2)); $q2 += 1) {
                    $rem2 = $rem1 - $p2 * $q2;
                    if ($rem2 < 1) {
                        break;
                    }
                    foreach ($cheap as $third) {
                        $p3 = (int) round($third['price']);
                        if ($p3 > 0 && $rem2 % $p3 === 0 && intdiv($rem2, $p3) <= 60) {
                            return [[$first, $q1], [$second, $q2], [$third, intdiv($rem2, $p3)]];
                        }
                    }
                }
            }
        }
    }

    return null;
}

/**
 * Split a day's revenue into the workbook's transaction count, preserving the
 * reported largest single sale.
 */
function splitDay(int $total, int $count, int $largest): array
{
    $count = max(1, $count);
    $largest = max(1, min($largest, $total));
    if ($count === 1) {
        return [$total];
    }

    // Leave at least ₱80 for every other sale on the day.
    $maxLargest = $total - 80 * ($count - 1);
    if ($maxLargest >= 1) {
        $largest = max(1, min($largest, $maxLargest));
    }

    $remaining = $total - $largest;
    $slots = $count - 1;
    if ($slots === 0) {
        return [$total];
    }

    $values = [];
    if ($slots === 1) {
        $values[] = $remaining;
    } else {
        // Generate slots-1 normal sales, then let the final normal sale take
        // whatever remains so the day always adds up exactly.
        for ($i = 0; $i < $slots - 1; $i += 1) {
            $leftSlots = $slots - 1 - $i;
            $target = intdiv($remaining, $leftSlots + 1);
            $low = max(80, (int) ($target * 0.65));
            $high = min($largest, max($low, (int) ($target * 1.35)));
            $high = max($high, $low);
            $value = mt_rand($low, $high);
            $value = min($value, $remaining - 80 * $leftSlots);
            $value = max($value, 80);
            $values[] = $value;
            $remaining -= $value;
        }
        $values[] = max(80, $remaining);
    }

    if ($remaining < 80 || $remaining > $largest * 2) {
        // Even split fallback keeps every normal sale below the largest one.
        $base = intdiv($total - $largest, $slots);
        $extra = ($total - $largest) % $slots;
        $values = [];
        for ($i = 0; $i < $slots; $i += 1) {
            $values[] = $base + ($i < $extra ? 1 : 0);
        }
    }

    $values[] = $largest;
    return $values;
}

mt_srand(20261201);

$maxOrder = Database::fetchOne(
    'SELECT MAX(CAST(SUBSTRING(order_no, 5) AS UNSIGNED)) AS n FROM `' . Schema::t('orders') . '` WHERE order_no LIKE "RCP-%"'
);
$receiptSeq = max(1000, (int) ($maxOrder['n'] ?? 0) + 1);
$startReceipt = $receiptSeq;
$historySeq = 1;

if ($fresh && !$dryRun) {
    Database::execute(
        'DELETE i FROM `' . Schema::t('order_items') . '` i
         JOIN `' . Schema::t('orders') . '` o ON o.id = i.order_id
         WHERE o.source = "sales" AND o.transaction_id LIKE "HIST-%"'
    );
    Database::execute(
        'DELETE FROM `' . Schema::t('orders') . '`
         WHERE source = "sales" AND transaction_id LIKE "HIST-%"'
    );
    echo "Cleared previous imported sales.\n";
}

$insertOrder = 'INSERT INTO `' . Schema::t('orders') . '`
    (order_no, order_type, status, source, legacy_order_type, legacy_status,
     customer, subtotal, discount, total, payment_method, amount_tendered, change_due,
     cashier, user_id, staff_code, transaction_id, order_date, created_at, updated_at)
    VALUES (?, "pos", "completed", "sales", "Walk-in", "Paid", ?, ?, 0, ?, ?, ?, 0,
            "System Administrator", 1, "ADMIN-01", ?, ?, ?, ?)';

$insertItem = 'INSERT INTO `' . Schema::t('order_items') . '`
    (order_id, product_id, variant_key, product_name, category, unit, quantity, price, total, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';

$importedOrders = 0;
$importedItems = 0;
$importedRevenue = 0.0;
$decomposeFailures = 0;

$work = static function (PDO $pdo) use (
    $days, $dryRun, $byCategory, $variants, $dryWeights, $rainyWeights,
    $insertOrder, $insertItem, &$receiptSeq, &$historySeq,
    &$importedOrders, &$importedItems, &$importedRevenue, &$decomposeFailures
): void {
    $orderStatement = $dryRun ? null : $pdo->prepare($insertOrder);
    $itemStatement = $dryRun ? null : $pdo->prepare($insertItem);

    foreach ($days as $day) {
        $date = (string) $day['date'];
        $season = (string) ($day['season'] ?? (in_array((int) date('m', strtotime($date)), [12, 1, 2, 3, 4, 5], true) ? 'Dry' : 'Rainy'));
        $weights = $season === 'Rainy' ? $rainyWeights : $dryWeights;
        $dailyTotal = (int) $day['revenue'];
        $count = max(1, (int) $day['transactions']);
        $largest = (int) $day['largest'];
        $dayTotals = splitDay($dailyTotal, $count, $largest);

        foreach ($dayTotals as $index => $amount) {
            $lines = decompose($amount, $byCategory, $weights, $variants);
            if ($lines === null) {
                $decomposeFailures += 1;
                continue;
            }

            $orderNo = sprintf('RCP-%06d', $receiptSeq++);
            $transactionId = sprintf('HIST-%06d', $historySeq++);
            $createdAt = $date . ' ' . sprintf('%02d:%02d:00', 8 + intdiv($index, 60), $index % 60);
            $payment = ($index % 5 === 0) ? 'GCash' : 'Cash';

            if (!$dryRun) {
                $orderStatement->execute([
                    $orderNo, 'Walk-in Customer', $amount, $amount, $payment, $amount,
                    $transactionId, $date, $createdAt, $createdAt,
                ]);
                $orderId = (int) $pdo->lastInsertId();

                foreach ($lines as [$variant, $qty]) {
                    $lineTotal = $qty * (int) round($variant['price']);
                    $itemStatement->execute([
                        $orderId,
                        $variant['product_id'],
                        $variant['variant_key'],
                        $variant['product_name'],
                        $variant['category'],
                        $variant['unit'],
                        $qty,
                        $variant['price'],
                        $lineTotal,
                        $createdAt,
                    ]);
                    $importedItems += 1;
                }
            } else {
                $importedItems += count($lines);
            }

            $importedOrders += 1;
            $importedRevenue += $amount;
        }
    }
};

if ($dryRun) {
    $work(Database::pdo());
} else {
    Database::transaction($work);
}

echo json_encode([
    'dry_run' => $dryRun,
    'days' => count($days),
    'orders' => $importedOrders,
    'items' => $importedItems,
    'revenue' => round($importedRevenue, 2),
    'decompose_failures' => $decomposeFailures,
    'first_receipt' => sprintf('RCP-%06d', $startReceipt),
    'last_receipt' => sprintf('RCP-%06d', $startReceipt + $importedOrders - 1),
], JSON_PRETTY_PRINT) . "\n";

if ($decomposeFailures > 0) {
    fwrite(STDERR, "Warning: {$decomposeFailures} sales could not be decomposed.\n");
    exit(2);
}
