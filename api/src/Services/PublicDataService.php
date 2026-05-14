<?php

declare(strict_types=1);

namespace CrisisControl\Services;

use CrisisControl\Util\Geo;
use PDO;

final class PublicDataService
{
    private function lang(): string
    {
        $lang = strtolower((string) ($_GET['lang'] ?? 'en'));
        return $lang === 'ar' ? 'ar' : 'en';
    }

    private function pickLocalized(?string $en, ?string $ar): string
    {
        if ($this->lang() === 'ar') {
            return trim((string) ($ar !== null && $ar !== '' ? $ar : $en));
        }
        return trim((string) ($en !== null && $en !== '' ? $en : $ar));
    }

    public function __construct(
        private readonly PDO $pdo,
        private readonly float $defaultLat,
        private readonly float $defaultLng
    ) {
    }

    /**
     * @return array{hospitals: list<array<string,mixed>>, shelters: list<array<string,mixed>>, incidents: list<array<string,mixed>>}
     */
    public function mapBundle(): array
    {
        return [
            'hospitals' => $this->hospitalsForMap(),
            'shelters' => $this->sheltersForMap(),
            'incidents' => $this->incidentsForMap(),
        ];
    }

    /**
     * @return list<array<string,mixed>>
     */
    private function hospitalsForMap(): array
    {
        $sql = 'SELECT h.name_en, h.name_ar, h.lat, h.lng AS lon FROM hospitals h WHERE h.is_active = 1';
        $rows = $this->pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
        $out = [];
        foreach ($rows as $r) {
            $out[] = [
                'name' => $this->pickLocalized((string) ($r['name_en'] ?? ''), (string) ($r['name_ar'] ?? '')),
                'lat' => (float) $r['lat'],
                'lon' => (float) $r['lon'],
            ];
        }
        return $out;
    }

    /**
     * @return list<array<string,mixed>>
     */
    private function sheltersForMap(): array
    {
        $sql = 'SELECT name_en, name_ar, lat, lng FROM shelters WHERE is_active = 1';
        $rows = $this->pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
        $out = [];
        foreach ($rows as $r) {
            $out[] = [
                'name' => $this->pickLocalized((string) ($r['name_en'] ?? ''), (string) ($r['name_ar'] ?? '')),
                'lat' => (float) $r['lat'],
                'lon' => (float) $r['lng'],
            ];
        }
        return $out;
    }

    /**
     * @return list<array<string,mixed>>
     */
    private function incidentsForMap(): array
    {
        $sql = 'SELECT id, name, lat, lng AS lon FROM map_incidents WHERE is_active = 1';
        $rows = $this->pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
        if (count($rows) > 0) {
            $out = [];
            foreach ($rows as $r) {
                $out[] = [
                    'id' => (int) $r['id'],
                    'name' => $r['name'],
                    'lat' => (float) $r['lat'],
                    'lon' => (float) $r['lon'],
                ];
            }
            return $out;
        }
        // Fallback: active incident reports with coordinates
        $sql2 = 'SELECT id, title AS name, lat, lng FROM incident_reports
                 WHERE deleted_at IS NULL AND lat IS NOT NULL AND lng IS NOT NULL
                 AND status IN (\'pending\',\'verified\',\'in_progress\')
                 ORDER BY created_at DESC LIMIT 50';
        $rows2 = $this->pdo->query($sql2)->fetchAll(PDO::FETCH_ASSOC);
        $out = [];
        foreach ($rows2 as $r) {
            $out[] = [
                'id' => (int) $r['id'],
                'name' => $r['name'],
                'lat' => (float) $r['lat'],
                'lon' => (float) $r['lon'],
            ];
        }
        return $out;
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function hospitalsList(): array
    {
        $params = [];
        $where = ['h.is_active = 1'];
        if (!empty($_GET['city_id']) && ctype_digit((string) $_GET['city_id'])) {
            $where[] = 'h.city_id = ?';
            $params[] = (int) $_GET['city_id'];
        }
        $sql = 'SELECT h.id, h.name_en AS hospital_name_en, h.name_ar AS hospital_name_ar, h.phone, h.lat, h.lng, h.status,
                       c.id AS city_id, c.name_en AS city_name_en, c.name_ar AS city_name_ar
                FROM hospitals h
                INNER JOIN cities c ON c.id = h.city_id
                WHERE ' . implode(' AND ', $where) . '
                ORDER BY c.name_en, h.name_en';
        $st = $this->pdo->prepare($sql);
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        $out = [];
        foreach ($rows as $r) {
            $out[] = [
                'id' => (int) ($r['id'] ?? 0),
                'name' => $this->pickLocalized((string) ($r['hospital_name_en'] ?? ''), (string) ($r['hospital_name_ar'] ?? '')),
                'phone' => $r['phone'],
                'lat' => (float) $r['lat'],
                'lng' => (float) $r['lng'],
                'status' => $r['status'],
                'city_id' => (int) ($r['city_id'] ?? 0),
                'city' => $this->pickLocalized((string) ($r['city_name_en'] ?? ''), (string) ($r['city_name_ar'] ?? '')),
            ];
        }
        return $out;
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function sheltersList(): array
    {
        $params = [];
        $where = ['is_active = 1'];
        if (isset($_GET['medical_only']) && (string) $_GET['medical_only'] === '1') {
            $where[] = 'medical_available = 1';
        }
        $sql = 'SELECT id, name_en, name_ar, lat, lng, status, medical_available, capacity, current_occupancy
                FROM shelters WHERE ' . implode(' AND ', $where) . ' ORDER BY name_en';
        $st = $this->pdo->prepare($sql);
        $st->execute($params);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        $out = [];
        foreach ($rows as $r) {
            $lat = (float) $r['lat'];
            $lng = (float) $r['lng'];
            $dist = Geo::haversineKm($this->defaultLat, $this->defaultLng, $lat, $lng);
            $out[] = [
                'id' => (int) $r['id'],
                'name' => $this->pickLocalized((string) ($r['name_en'] ?? ''), (string) ($r['name_ar'] ?? '')),
                'name_en' => (string) ($r['name_en'] ?? ''),
                'name_ar' => (string) ($r['name_ar'] ?? ''),
                'lat' => $lat,
                'lon' => $lng,
                'lng' => $lng,
                'status' => $r['status'],
                'medical' => (bool) $r['medical_available'],
                'capacity' => (int) ($r['capacity'] ?? 0),
                'current_occupancy' => (int) ($r['current_occupancy'] ?? 0),
                'distance' => $dist,
            ];
        }
        return $out;
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function emergencyServices(): array
    {
        $sql = 'SELECT esc.code AS category_code, esc.name_en AS category_en, esc.name_ar AS category_ar,
                       es.name_en, es.name_ar, es.phone_number, es.description, es.sort_order
                FROM emergency_services es
                INNER JOIN emergency_service_categories esc ON esc.id = es.category_id
                WHERE es.is_active = 1
                ORDER BY esc.sort_order, es.sort_order';
        return $this->pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function evacuationPlans(): array
    {
        $types = $this->pdo->query(
            'SELECT id, code, name_en, name_ar, default_duration_seconds, icon FROM evacuation_plan_types WHERE is_active = 1 ORDER BY sort_order'
        )->fetchAll(PDO::FETCH_ASSOC);
        $out = [];
        foreach ($types as $t) {
            $tid = (int) $t['id'];
            $st = $this->pdo->prepare(
                'SELECT step_order, title_en, title_ar, description_en, description_ar, duration_seconds
                 FROM evacuation_plan_steps WHERE plan_type_id = ? ORDER BY step_order'
            );
            $st->execute([$tid]);
            $steps = $st->fetchAll(PDO::FETCH_ASSOC);
            $out[] = array_merge($t, ['steps' => $steps]);
        }
        return $out;
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function crisisAlerts(): array
    {
        $sql = 'SELECT id, title_en, title_ar, body_en, body_ar, severity, starts_at, ends_at
                FROM crisis_alerts
                WHERE starts_at <= NOW() AND (ends_at IS NULL OR ends_at >= NOW())
                ORDER BY starts_at DESC LIMIT 50';
        return $this->pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return array<string,string>
     */
    public function appSettingsPublic(): array
    {
        $keys = ['default_language', 'default_theme', 'maintenance_mode', 'map_center_lat', 'map_center_lng', 'incident_auto_verify'];
        $in = implode(',', array_fill(0, count($keys), '?'));
        $st = $this->pdo->prepare("SELECT setting_key, value_text FROM app_settings WHERE setting_key IN ($in)");
        $st->execute($keys);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        $map = [];
        foreach ($rows as $r) {
            $map[(string) $r['setting_key']] = (string) $r['value_text'];
        }
        return $map;
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function newsList(int $limit = 20): array
    {
        $limit = max(1, min(100, $limit));
        $st = $this->pdo->prepare(
            'SELECT ni.id, ni.title, ni.link, ni.description, ni.published_at, ns.name AS source_name
             FROM news_items ni
             INNER JOIN news_sources ns ON ns.id = ni.source_id
             ORDER BY COALESCE(ni.published_at, ni.fetched_at) DESC
             LIMIT ?'
        );
        $st->bindValue(1, $limit, PDO::PARAM_INT);
        $st->execute();
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function search(string $query, int $limit = 20): array
    {
        $query = trim($query);
        if ($query === '') {
            return [];
        }
        $limit = max(1, min(50, $limit));
        $like = '%' . $query . '%';
        $st = $this->pdo->prepare(
            'SELECT id, title_en, title_ar, url, category, icon
             FROM search_index
             WHERE is_active = 1
               AND (title_en LIKE ? OR title_ar LIKE ? OR keywords_en LIKE ? OR keywords_ar LIKE ?)
             ORDER BY sort_order ASC, title_en ASC
             LIMIT ?'
        );
        $st->bindValue(1, $like, PDO::PARAM_STR);
        $st->bindValue(2, $like, PDO::PARAM_STR);
        $st->bindValue(3, $like, PDO::PARAM_STR);
        $st->bindValue(4, $like, PDO::PARAM_STR);
        $st->bindValue(5, $limit, PDO::PARAM_INT);
        $st->execute();
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }
}
