<?php
/**
 * Additive migration for the system improvements:
 *   - products.received_date
 *   - product_categories (managed category list)
 *   - product_batches (per-receipt stock/expiry lots)
 *   - attendance clock_in_at / clock_out_at (full Manila timestamps)
 *
 * Safe to run repeatedly. It never drops a table, column or row. The compact
 * schema is already cut over (compact_staging = 0), so canonical names are used.
 *
 *   C:\xampp2\php\php.exe backend\scripts\migrate_system_improvements.php
 */

declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("This migration script can only be run from the command line.\n");
}

require __DIR__ . '/../bootstrap.php';

use Guinhawa\Database;

function columnExists(string $table, string $column): bool
{
    $row = Database::fetchOne(
        'SELECT COUNT(*) AS total FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
        [$table, $column],
    );
    return (int) ($row['total'] ?? 0) > 0;
}

function tableExists(string $table): bool
{
    $row = Database::fetchOne(
        'SELECT COUNT(*) AS total FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
        [$table],
    );
    return (int) ($row['total'] ?? 0) > 0;
}

try {
    (static function (): void {
        if (!columnExists('products', 'received_date')) {
            Database::execute(
                'ALTER TABLE products ADD COLUMN received_date DATE NULL AFTER expiration_date'
            );
            echo "[add]  products.received_date\n";
        } else {
            echo "[skip] products.received_date\n";
        }

        if (!tableExists('product_categories')) {
            Database::execute(
                'CREATE TABLE product_categories (
                    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
                    name VARCHAR(60) NOT NULL,
                    description VARCHAR(255) NOT NULL DEFAULT "",
                    sort_order INT UNSIGNED NOT NULL DEFAULT 0,
                    active TINYINT(1) NOT NULL DEFAULT 1,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    PRIMARY KEY (id),
                    UNIQUE KEY uq_product_category_name (name)
                 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
            );
            echo "[add]  product_categories\n";
        } else {
            echo "[skip] product_categories\n";
        }

        // Seed the requested categories plus every category already in use.
        $names = ['Feeds', 'Supplements', 'Vitamins', 'Accessories'];
        foreach (Database::fetchAll('SELECT DISTINCT category FROM products ORDER BY category ASC') as $row) {
            $name = trim((string) ($row['category'] ?? ''));
            if ($name !== '') {
                $names[] = $name;
            }
        }
        $names = array_values(array_unique($names));
        foreach ($names as $index => $name) {
            Database::execute(
                'INSERT IGNORE INTO product_categories (name, sort_order, active) VALUES (?, ?, 1)',
                [$name, $index + 1],
            );
        }
        echo "[seed] " . count($names) . " categories\n";

        if (!tableExists('product_batches')) {
            Database::execute(
                'CREATE TABLE product_batches (
                    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                    product_id INT UNSIGNED NOT NULL,
                    variant_key ENUM("A","B") NOT NULL DEFAULT "A",
                    batch_no VARCHAR(60) NOT NULL DEFAULT "",
                    quantity DECIMAL(12,3) NOT NULL DEFAULT 0,
                    received_date DATE NULL,
                    expiration_date DATE NULL,
                    supplier_name VARCHAR(160) NOT NULL DEFAULT "",
                    reference VARCHAR(40) NOT NULL DEFAULT "",
                    movement_id BIGINT UNSIGNED NULL,
                    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    PRIMARY KEY (id),
                    KEY idx_batch_product (product_id),
                    KEY idx_batch_expiry (expiration_date),
                    UNIQUE KEY uq_batch_reference (reference, variant_key),
                    CONSTRAINT fk_batch_product FOREIGN KEY (product_id)
                        REFERENCES products(id) ON DELETE CASCADE ON UPDATE CASCADE,
                    CONSTRAINT fk_batch_movement FOREIGN KEY (movement_id)
                        REFERENCES inventory_transactions(id) ON DELETE SET NULL ON UPDATE CASCADE
                 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
            );
            echo "[add]  product_batches\n";
        } else {
            echo "[skip] product_batches\n";
        }

        if (!columnExists('attendance', 'clock_in_at')) {
            Database::execute('ALTER TABLE attendance ADD COLUMN clock_in_at DATETIME NULL AFTER clock_in');
            echo "[add]  attendance.clock_in_at\n";
        } else {
            echo "[skip] attendance.clock_in_at\n";
        }

        if (!columnExists('attendance', 'clock_out_at')) {
            Database::execute('ALTER TABLE attendance ADD COLUMN clock_out_at DATETIME NULL AFTER clock_out');
            echo "[add]  attendance.clock_out_at\n";
        } else {
            echo "[skip] attendance.clock_out_at\n";
        }
    })();

    // Snapshot existing attendance times into the new full timestamps.
    Database::execute(
        'UPDATE attendance SET clock_in_at = CONCAT(work_date, " ", clock_in)
         WHERE clock_in_at IS NULL AND clock_in IS NOT NULL'
    );
    Database::execute(
        'UPDATE attendance SET clock_out_at = CONCAT(work_date, " ", clock_out)
         WHERE clock_out_at IS NULL AND clock_out IS NOT NULL'
    );

    echo "\nSystem improvements migration complete.\n";
} catch (Throwable $error) {
    fwrite(STDERR, 'Migration failed: ' . $error->getMessage() . "\n");
    exit(1);
}
