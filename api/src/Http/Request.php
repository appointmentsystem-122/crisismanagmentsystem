<?php

declare(strict_types=1);

namespace CrisisControl\Http;

final class Request
{
    /** @var array<string,mixed>|null */
    private static ?array $jsonBody = null;
    private static bool $jsonParsed = false;

    public static function method(): string
    {
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    }

    /**
     * Path segment after api/index.php?path=
     */
    public static function path(): string
    {
        $path = $_GET['path'] ?? '';
        $path = is_string($path) ? trim($path) : '';
        $path = trim(preg_replace('#/+#', '/', str_replace('\\', '/', $path)), '/');
        return $path === '' ? 'health' : $path;
    }

    public static function bearerToken(): ?string
    {
        $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if (!is_string($auth) || $auth === '') {
            return null;
        }
        if (preg_match('/^Bearer\s+(.+)$/i', $auth, $m)) {
            return trim($m[1]);
        }
        return null;
    }

    /**
     * @return array<string,mixed>
     */
    public static function json(): array
    {
        if (self::$jsonParsed) {
            return self::$jsonBody ?? [];
        }
        self::$jsonParsed = true;
        $raw = file_get_contents('php://input');
        if ($raw === false || trim($raw) === '') {
            self::$jsonBody = [];
            return self::$jsonBody;
        }
        $decoded = json_decode($raw, true);
        if (!is_array($decoded) || json_last_error() !== JSON_ERROR_NONE) {
            Response::error('Malformed JSON body', 400, 'INVALID_JSON');
        }
        self::$jsonBody = $decoded;
        return self::$jsonBody;
    }

    public static function clientIp(): string
    {
        $remoteAddr = trim((string) ($_SERVER['REMOTE_ADDR'] ?? ''));
        if (self::isValidIp($remoteAddr) && !self::isTrustedProxy($remoteAddr)) {
            return $remoteAddr;
        }

        $forwarded = trim((string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''));
        if ($forwarded !== '') {
            foreach (explode(',', $forwarded) as $part) {
                $candidate = trim($part);
                if (self::isValidIp($candidate)) {
                    return $candidate;
                }
            }
        }

        $cfIp = trim((string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? ''));
        if (self::isValidIp($cfIp)) {
            return $cfIp;
        }

        if (self::isValidIp($remoteAddr)) {
            return $remoteAddr;
        }

        return '127.0.0.1';
    }

    public static function userAgent(): string
    {
        return substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 500);
    }

    private static function isValidIp(string $ip): bool
    {
        return filter_var($ip, FILTER_VALIDATE_IP) !== false;
    }

    private static function isTrustedProxy(string $ip): bool
    {
        if (!self::isValidIp($ip)) {
            return false;
        }

        if (str_starts_with($ip, '127.') || $ip === '::1') {
            return true;
        }
        if (str_starts_with($ip, '10.') || str_starts_with($ip, '192.168.')) {
            return true;
        }
        return preg_match('/^172\.(1[6-9]|2\d|3[0-1])\./', $ip) === 1;
    }
}
