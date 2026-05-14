<?php
/**
 * CrisisControl API – copy this file to config.local.php and set your credentials.
 * Never commit config.local.php to version control.
 */
declare(strict_types=1);

return [
    'db' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'crisiscontrol',
        'user' => 'root',
        'pass' => '',
        'charset' => 'utf8mb4',
    ],
    'app' => [
        'debug' => true,
        'timezone' => 'Asia/Jerusalem',
        'session_ttl_seconds' => 60 * 60 * 24 * 30,
        'default_map_lat' => 31.95,
        'default_map_lng' => 35.23,
    ],
];
