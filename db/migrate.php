<?php

declare(strict_types=1);

/**
 * Aplica db/schema.sql sobre la base de datos SQLite.
 * Es idempotente: todas las tablas e índices usan IF NOT EXISTS.
 */

require __DIR__ . '/../vendor/autoload.php';

$dotenv = Dotenv\Dotenv::createImmutable(__DIR__ . '/..');
$dotenv->safeLoad();

$dbPath = __DIR__ . '/../' . ($_ENV['DB_PATH'] ?? 'db/database.sqlite');
$dbDir = dirname($dbPath);

if (!is_dir($dbDir)) {
    mkdir($dbDir, 0775, true);
}

if (!file_exists($dbPath)) {
    touch($dbPath);
}

$pdo = new PDO('sqlite:' . $dbPath);
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec('PRAGMA busy_timeout = 5000');
$pdo->query('PRAGMA journal_mode = WAL');

$schema = file_get_contents(__DIR__ . '/schema.sql');
if ($schema === false) {
    fwrite(STDERR, "No se pudo leer db/schema.sql\n");
    exit(1);
}

$pdo->exec($schema);

echo "✓ Esquema aplicado en {$dbPath}\n";
