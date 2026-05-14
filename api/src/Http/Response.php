<?php

declare(strict_types=1);

namespace CrisisControl\Http;

final class Response
{
    private static ?string $cachedRequestId = null;

    private static function requestId(): string
    {
        if (self::$cachedRequestId !== null) {
            return self::$cachedRequestId;
        }
        $rid = $_SERVER['HTTP_X_REQUEST_ID'] ?? '';
        if (is_string($rid) && $rid !== '') {
            self::$cachedRequestId = substr($rid, 0, 64);
            return self::$cachedRequestId;
        }
        self::$cachedRequestId = bin2hex(random_bytes(8));
        return self::$cachedRequestId;
    }

    /**
     * @param array<string,mixed> $payload
     */
    public static function json(array $payload, int $code = 200): void
    {
        http_response_code($code);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Request-Id: ' . self::requestId());
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('Referrer-Policy: no-referrer');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        if (!array_key_exists('meta', $payload)) {
            $payload['meta'] = ['timestamp' => gmdate('c')];
        }
        $out = json_encode($payload, JSON_UNESCAPED_UNICODE);
        if ($out === false) {
            $out = '{"success":false,"message":"JSON encode failed"}';
        }
        echo $out;
        exit;
    }

    public static function success(mixed $data = null, int $code = 200): void
    {
        self::json(['success' => true, 'data' => $data], $code);
    }

    /**
     * @param array<string,mixed> $extra
     */
    public static function error(string $message, int $code = 400, string $codeKey = 'ERROR', array $extra = []): void
    {
        self::json(array_merge([
            'success' => false,
            'message' => $message,
            'code' => $codeKey,
        ], $extra), $code);
    }

    public static function cors(): void
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        if (is_string($origin) && $origin !== '' && self::isOriginAllowed($origin)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
        }
        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, Accept, X-Request-Id');
        header('Access-Control-Max-Age: 86400');
    }

    public static function handleOptions(): void
    {
        self::cors();
        http_response_code(204);
        exit;
    }

    public static function csv(string $filename, string $content, int $code = 200): void
    {
        http_response_code($code);
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . str_replace('"', '', $filename) . '"');
        header('X-Request-Id: ' . self::requestId());
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
        echo $content;
        exit;
    }

    private static function isOriginAllowed(string $origin): bool
    {
        $allowed = getenv('CC_ALLOWED_ORIGINS');
        if (!is_string($allowed) || trim($allowed) === '') {
            $allowed = 'http://localhost,http://127.0.0.1';
        }
        $items = array_filter(array_map('trim', explode(',', $allowed)));
        foreach ($items as $item) {
            if ($item === '*') {
                return true;
            }
            if (str_ends_with($item, ':*')) {
                $prefix = substr($item, 0, -2);
                if (str_starts_with($origin, $prefix . ':')) {
                    return true;
                }
                continue;
            }
            if (strcasecmp($origin, $item) === 0) {
                return true;
            }
        }
        return false;
    }
}
