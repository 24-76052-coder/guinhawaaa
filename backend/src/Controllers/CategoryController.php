<?php

declare(strict_types=1);

namespace Guinhawa\Controllers;

use Guinhawa\Auth;
use Guinhawa\Database;
use Guinhawa\Http;
use Guinhawa\Validator;

/** Administered product category list used by every product form. */
final class CategoryController
{
    public static function index(): never
    {
        Auth::requireUser();
        $rows = Database::fetchAll(
            'SELECT id, name, description, sort_order, active
             FROM product_categories
             ORDER BY sort_order ASC, name ASC',
        );
        Http::json([
            'categories' => array_map(static fn (array $row): array => [
                'id' => (int) $row['id'],
                'name' => $row['name'],
                'description' => $row['description'],
                'sort_order' => (int) $row['sort_order'],
                'active' => (bool) $row['active'],
            ], $rows),
        ]);
    }

    public static function store(): never
    {
        $actor = Auth::requireRole(['admin', 'inventory-staff']);
        $body = Http::body();
        $name = Validator::text($body['name'] ?? '', 'Category name', 1, 60);
        $description = Validator::optionalText($body['description'] ?? '', 'Description', 255);

        $exists = Database::fetchOne('SELECT id FROM product_categories WHERE name = ? LIMIT 1', [$name]);
        if ($exists) {
            Http::error('That category already exists.', 409, 'CONFLICT');
        }

        Database::execute(
            'INSERT INTO product_categories (name, description, sort_order, active) VALUES (?, ?, ?, 1)',
            [$name, $description, isset($body['sort_order']) ? Validator::integer($body['sort_order'], 'Sort order', 0) : 999],
        );

        Auth::businessAudit('Category Added', "{$name} added to the category list", $actor);
        self::respond();
    }

    public static function update(int $id): never
    {
        $actor = Auth::requireRole(['admin', 'inventory-staff']);
        $body = Http::body();
        $row = Database::fetchOne('SELECT * FROM product_categories WHERE id = ? LIMIT 1', [$id]);
        if (!$row) {
            Http::error('Category not found.', 404, 'NOT_FOUND');
        }

        $name = array_key_exists('name', $body)
            ? Validator::text($body['name'], 'Category name', 1, 60)
            : $row['name'];
        $duplicate = Database::fetchOne(
            'SELECT id FROM product_categories WHERE name = ? AND id <> ? LIMIT 1',
            [$name, $id],
        );
        if ($duplicate) {
            Http::error('That category already exists.', 409, 'CONFLICT');
        }

        Database::execute(
            'UPDATE product_categories SET name = ?, description = ?, active = ?, sort_order = ? WHERE id = ?',
            [
                $name,
                array_key_exists('description', $body)
                    ? Validator::optionalText($body['description'], 'Description', 255)
                    : $row['description'],
                array_key_exists('active', $body) && !$body['active'] ? 0 : 1,
                array_key_exists('sort_order', $body)
                    ? Validator::integer($body['sort_order'], 'Sort order', 0)
                    : (int) $row['sort_order'],
                $id,
            ],
        );

        // Renaming a category keeps every existing product in sync.
        if ($name !== $row['name']) {
            Database::execute('UPDATE products SET category = ? WHERE category = ?', [$name, $row['name']]);
        }

        Auth::businessAudit('Category Edited', "Category {$row['name']} updated", $actor);
        self::respond();
    }

    public static function destroy(int $id): never
    {
        $actor = Auth::requireRole(['admin', 'inventory-staff']);
        $row = Database::fetchOne('SELECT * FROM product_categories WHERE id = ? LIMIT 1', [$id]);
        if (!$row) {
            Http::error('Category not found.', 404, 'NOT_FOUND');
        }
        $inUse = Database::fetchOne('SELECT COUNT(*) AS c FROM products WHERE category = ?', [$row['name']]);
        if ((int) ($inUse['c'] ?? 0) > 0) {
            Http::error('Move or archive the products in this category before deleting it.', 409, 'CONFLICT');
        }

        Database::execute('DELETE FROM product_categories WHERE id = ?', [$id]);
        Auth::businessAudit('Category Deleted', "Category {$row['name']} removed", $actor);
        self::respond();
    }

    private static function respond(): never
    {
        Http::json([
            'categories' => array_map(static fn (array $row): array => [
                'id' => (int) $row['id'],
                'name' => $row['name'],
                'description' => $row['description'],
                'sort_order' => (int) $row['sort_order'],
                'active' => (bool) $row['active'],
            ], Database::fetchAll('SELECT * FROM product_categories ORDER BY sort_order ASC, name ASC')),
        ]);
    }
}
