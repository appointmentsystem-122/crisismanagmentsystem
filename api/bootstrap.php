<?php
/**
 * CrisisControl API – bootstrap (PDO, config, autoload, error handling)
 */
declare(strict_types=1);

namespace CrisisControl;

use PDO;
use PDOException;
use Throwable;

const CC_API_ROOT = __DIR__;

spl_autoload_register(static function (string $class): void {
    $prefix = 'CrisisControl\\';
    if (strncmp($prefix, $class, strlen($prefix)) !== 0) {
        return;
    }
    $rel = substr($class, strlen($prefix));
    $file = CC_API_ROOT . '/src/' . str_replace('\\', '/', $rel) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

/** @return array<string,mixed> */
function loadConfig(): array
{
    $defaults = [
        'db' => [
            'host' => '127.0.0.1',
            'port' => 3306,
            'name' => 'crisiscontrol',
            'user' => 'root',
            'pass' => '',
            'charset' => 'utf8mb4',
        ],
        'app' => [
            'debug' => false,
            'timezone' => 'UTC',
            'session_ttl_seconds' => 60 * 60 * 24 * 30,
            'default_map_lat' => 31.95,
            'default_map_lng' => 35.23,
        ],
    ];
    $local = CC_API_ROOT . '/config.local.php';
    $example = CC_API_ROOT . '/config.example.php';
    $path = is_file($local) ? $local : (is_file($example) ? $example : null);
    if ($path === null) {
        return $defaults;
    }
    /** @var array<string,mixed> $loaded */
    $loaded = require $path;
    return array_replace_recursive($defaults, $loaded);
}

/**
 * @param array<string,mixed> $config
 */
function initApp(array $config): void
{
    date_default_timezone_set((string) ($config['app']['timezone'] ?? 'UTC'));
}

/**
 * @param array<string,mixed> $config
 */
function createPdo(array $config): PDO
{
    $db = $config['db'];
    $host = (string) ($db['host'] ?? '127.0.0.1');
    $port = (int) ($db['port'] ?? 3306);
    $name = (string) ($db['name'] ?? '');
    $charset = (string) ($db['charset'] ?? 'utf8mb4');
    $user = (string) ($db['user'] ?? 'root');
    $pass = (string) ($db['pass'] ?? '');
    if (!in_array('mysql', PDO::getAvailableDrivers(), true)) {
        throw new \RuntimeException(
            'PDO MySQL driver is not installed or not enabled. Enable extension=pdo_mysql in php.ini, then restart Apache/PHP.'
        );
    }
    if ($name === '') {
        throw new \RuntimeException('Database name is missing in API configuration.');
    }

    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $host, $port, $name, $charset);
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}

/**
 * @param array<string,mixed> $config
 */
function handleFatal(Throwable $e, array $config): void
{
    $debug = !empty($config['app']['debug']);
    $msg = $debug ? $e->getMessage() : 'Internal server error';
    if ($e instanceof PDOException) {
        $msg = $debug ? $e->getMessage() : 'Database error';
    }
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
        'success' => false,
        'message' => $msg,
        'code' => 'SERVER_ERROR',
    ], JSON_UNESCAPED_UNICODE);
    exit;
}
