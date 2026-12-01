<?php

declare(strict_types=1);

namespace Guinhawa\Controllers;

use Guinhawa\Auth;
use Guinhawa\Database;
use Guinhawa\Http;
use Guinhawa\Schema;
use Guinhawa\Validator;

/**
 * Sales analytics derived from completed POS transactions only.
 * Cancelled, voided, refunded and held records never enter these figures.
 */
final class AnalyticsController
{
    private const COMPLETED = "o.status IN ('completed', 'paid') AND o.source = 'sales'";

    public static function index(): never
    {
        Auth::requireUser();

        $from = Validator::date(Http::query('from'), 'From date') ?: null;
        $to = Validator::date(Http::query('to'), 'To date') ?: null;
        if ($from && $to && $from > $to) {
            [$from, $to] = [$to, $from];
        }

        $scopeWhere = self::COMPLETED;
        $scopeParams = [];
        if ($from) {
            $scopeWhere .= ' AND o.order_date >= ?';
            $scopeParams[] = $from;
        }
        if ($to) {
            $scopeWhere .= ' AND o.order_date <= ?';
            $scopeParams[] = $to;
        }

        Http::json([
            'analytics' => [
                'range' => ['from' => $from, 'to' => $to],
                'summary' => self::summary($scopeWhere, $scopeParams),
                'daily' => self::daily($scopeWhere, $scopeParams),
                'payments' => self::payments($scopeWhere, $scopeParams),
                'best_sellers' => self::bestSellers($scopeWhere, $scopeParams),
                'categories' => self::categories($scopeWhere, $scopeParams),
            ],
        ]);
    }

    private static function summary(string $where, array $params): array
    {
        // The report tiles must reflect the selected range, not all-time sales.
        // The subquery appears before the main WHERE in the SQL text, so its
        // placeholders are bound first; the same range is used for both.
        // It joins orders as o2, so rewrite the alias in the shared scope SQL.
        $itemWhere = str_replace('o.', 'o2.', $where);
        $row = Database::fetchOne(
            'SELECT
                COALESCE(SUM(CASE WHEN o.order_date = CURDATE() THEN o.total END), 0) AS today_sales,
                COALESCE(SUM(CASE WHEN o.order_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) THEN o.total END), 0) AS week_sales,
                COALESCE(SUM(CASE WHEN YEAR(o.order_date) = YEAR(CURDATE()) AND MONTH(o.order_date) = MONTH(CURDATE()) THEN o.total END), 0) AS month_sales,
                COALESCE(SUM(CASE WHEN YEAR(o.order_date) = YEAR(CURDATE()) THEN o.total END), 0) AS year_sales,
                COUNT(*) AS transactions,
                COALESCE(SUM(o.total), 0) AS total_sales,
                COALESCE(SUM(o.discount), 0) AS total_discount,
                COALESCE(AVG(o.total), 0) AS average_sale,
                COALESCE((SELECT SUM(i.quantity) FROM ' . Schema::t('order_items') . ' i
                          JOIN ' . Schema::t('orders') . ' o2 ON o2.id = i.order_id
                          WHERE ' . $itemWhere . '), 0) AS items_sold
             FROM ' . Schema::t('orders') . ' o
             WHERE ' . $where,
            array_merge($params, $params),
        );

        return [
            'total_sales' => round((float) ($row['total_sales'] ?? 0), 2),
            'transactions' => (int) ($row['transactions'] ?? 0),
            'items_sold' => (float) ($row['items_sold'] ?? 0),
            'average_sale' => round((float) ($row['average_sale'] ?? 0), 2),
            'total_discount' => round((float) ($row['total_discount'] ?? 0), 2),
            'today_sales' => round((float) ($row['today_sales'] ?? 0), 2),
            'today_transactions' => (int) (Database::fetchOne(
                'SELECT COUNT(*) AS c FROM ' . Schema::t('orders') . ' o
                 WHERE ' . self::COMPLETED . ' AND o.order_date = CURDATE()',
            )['c'] ?? 0),
            'week_sales' => round((float) ($row['week_sales'] ?? 0), 2),
            'month_sales' => round((float) ($row['month_sales'] ?? 0), 2),
            'year_sales' => round((float) ($row['year_sales'] ?? 0), 2),
        ];
    }

    private static function daily(string $where, array $params): array
    {
        $rows = Database::fetchAll(
            'SELECT o.order_date AS date,
                    COUNT(*) AS transactions,
                    COALESCE(SUM(o.total), 0) AS sales
             FROM ' . Schema::t('orders') . ' o
             WHERE ' . $where . '
             GROUP BY o.order_date
             ORDER BY o.order_date ASC',
            $params,
        );

        return array_map(static fn (array $row): array => [
            'date' => $row['date'],
            'transactions' => (int) $row['transactions'],
            'sales' => round((float) $row['sales'], 2),
        ], $rows);
    }

    private static function payments(string $where, array $params): array
    {
        $rows = Database::fetchAll(
            'SELECT COALESCE(o.payment_method, "Cash") AS method,
                    COUNT(*) AS transactions,
                    COALESCE(SUM(o.total), 0) AS sales
             FROM ' . Schema::t('orders') . ' o
             WHERE ' . $where . '
             GROUP BY method
             ORDER BY sales DESC',
            $params,
        );

        return array_map(static fn (array $row): array => [
            'method' => $row['method'],
            'transactions' => (int) $row['transactions'],
            'sales' => round((float) $row['sales'], 2),
        ], $rows);
    }

    private static function bestSellers(string $where, array $params): array
    {
        $rows = Database::fetchAll(
            'SELECT i.product_id,
                    i.product_name,
                    COALESCE(p.image, "") AS image,
                    COALESCE(i.category, p.category, "") AS category,
                    SUM(i.quantity) AS quantity,
                    SUM(i.total) AS revenue,
                    COUNT(DISTINCT i.order_id) AS orders_count
             FROM ' . Schema::t('order_items') . ' i
             JOIN ' . Schema::t('orders') . ' o ON o.id = i.order_id
             LEFT JOIN ' . Schema::t('products') . ' p ON p.id = i.product_id
             WHERE ' . $where . '
             GROUP BY i.product_id, i.product_name
             ORDER BY quantity DESC, revenue DESC',
            $params,
        );

        $rank = 0;
        return array_map(static function (array $row) use (&$rank): array {
            $rank += 1;
            return [
                'rank' => $rank,
                'product_id' => $row['product_id'] !== null ? (int) $row['product_id'] : null,
                'product_name' => $row['product_name'],
                'image' => $row['image'],
                'category' => $row['category'],
                'quantity' => (float) $row['quantity'],
                'revenue' => round((float) $row['revenue'], 2),
                'orders_count' => (int) $row['orders_count'],
            ];
        }, $rows);
    }

    private static function categories(string $where, array $params): array
    {
        $rows = Database::fetchAll(
            'SELECT COALESCE(i.category, p.category, "Uncategorised") AS category,
                    SUM(i.quantity) AS quantity,
                    SUM(i.total) AS sales
             FROM ' . Schema::t('order_items') . ' i
             JOIN ' . Schema::t('orders') . ' o ON o.id = i.order_id
             LEFT JOIN ' . Schema::t('products') . ' p ON p.id = i.product_id
             WHERE ' . $where . '
             GROUP BY category
             ORDER BY sales DESC',
            $params,
        );

        return array_map(static fn (array $row): array => [
            'category' => $row['category'],
            'quantity' => (float) $row['quantity'],
            'sales' => round((float) $row['sales'], 2),
        ], $rows);
    }
}
