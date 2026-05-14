<?php

declare(strict_types=1);

namespace CrisisControl\Util;

final class RateLimiter
{
    public static function allow(string $bucket, int $limit, int $windowSeconds): bool
    {
        $dir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'crisis_rate_limits';
        if (!is_dir($dir)) {
            @mkdir($dir, 0777, true);
        }
        $key = preg_replace('/[^a-zA-Z0-9_\-:.]/', '_', $bucket);
        $path = $dir . DIRECTORY_SEPARATOR . $key . '.json';
        $now = time();
        $state = ['count' => 0, 'start' => $now];
        if (is_file($path)) {
            $raw = @file_get_contents($path);
            $decoded = is_string($raw) ? json_decode($raw, true) : null;
            if (is_array($decoded) && isset($decoded['count'], $decoded['start'])) {
                $state = ['count' => (int) $decoded['count'], 'start' => (int) $decoded['start']];
            }
        }
        if (($now - $state['start']) >= $windowSeconds) {
            $state = ['count' => 0, 'start' => $now];
        }
        $state['count']++;
        @file_put_contents($path, json_encode($state));
        return $state['count'] <= $limit;
    }
}
