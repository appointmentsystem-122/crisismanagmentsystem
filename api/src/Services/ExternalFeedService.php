<?php

declare(strict_types=1);

namespace CrisisControl\Services;

use PDO;

final class ExternalFeedService
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    /**
     * @return array<string,mixed>
     */
    public function liveOverview(float $lat, float $lng): array
    {
        $weather = $this->loadCached(
            'weather_' . round($lat, 2) . '_' . round($lng, 2),
            600,
            fn() => $this->fetchWeather($lat, $lng)
        );

        return [
            'weather' => $weather,
            'fetched_at' => gmdate('c'),
        ];
    }

    /**
     * @return array<string,mixed>
     */
    private function fetchWeather(float $lat, float $lng): array
    {
        $url = 'https://api.open-meteo.com/v1/forecast?latitude=' . urlencode((string) $lat)
            . '&longitude=' . urlencode((string) $lng)
            . '&current=temperature_2m,wind_speed_10m,weather_code&timezone=auto';

        $json = @file_get_contents($url);
        if (!is_string($json) || $json === '') {
            return $this->weatherFallback();
        }
        $decoded = json_decode($json, true);
        if (!is_array($decoded) || !isset($decoded['current']) || !is_array($decoded['current'])) {
            return $this->weatherFallback();
        }

        $cur = $decoded['current'];
        return [
            'source' => 'open-meteo',
            'fresh' => true,
            'temperature_c' => (float) ($cur['temperature_2m'] ?? 0),
            'wind_kmh' => (float) ($cur['wind_speed_10m'] ?? 0),
            'weather_code' => (int) ($cur['weather_code'] ?? -1),
            'observed_at' => (string) ($cur['time'] ?? gmdate('c')),
        ];
    }

    /**
     * @return array<string,mixed>
     */
    private function weatherFallback(): array
    {
        return [
            'source' => 'fallback',
            'fresh' => false,
            'temperature_c' => null,
            'wind_kmh' => null,
            'weather_code' => null,
            'observed_at' => gmdate('c'),
        ];
    }

    /**
     * @param callable():array<string,mixed> $producer
     * @return array<string,mixed>
     */
    private function loadCached(string $key, int $ttlSeconds, callable $producer): array
    {
        try {
            $st = $this->pdo->prepare('SELECT payload_json, expires_at FROM external_feed_cache WHERE feed_key = ? LIMIT 1');
            $st->execute([$key]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
            if ($row && strtotime((string) $row['expires_at']) > time()) {
                $cached = json_decode((string) $row['payload_json'], true);
                if (is_array($cached)) {
                    return $cached;
                }
            }
            $payload = $producer();
            $json = json_encode($payload, JSON_UNESCAPED_UNICODE);
            if (!is_string($json) || $json === '') {
                return $payload;
            }
            $exp = gmdate('Y-m-d H:i:s', time() + $ttlSeconds);
            $up = $this->pdo->prepare(
                'INSERT INTO external_feed_cache (feed_key, payload_json, expires_at) VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE payload_json = VALUES(payload_json), expires_at = VALUES(expires_at), fetched_at = CURRENT_TIMESTAMP'
            );
            $up->execute([$key, $json, $exp]);
            return $payload;
        } catch (\Throwable) {
            return $producer();
        }
    }
}
