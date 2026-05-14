<?php

declare(strict_types=1);

namespace CrisisControl\Services;

use CrisisControl\Http\Response;
use PDO;
use PDOException;

/**
 * Persistence for Emergency Team (medical role) portal: checklist, dispatch units,
 * activity log, and per-user console settings. Incident rows remain in incident_reports.
 */
final class MedicalTeamService
{
    private const CHECKLIST_PRIORITIES = ['low', 'medium', 'high'];
    private const UNIT_STATUSES = ['Available', 'On Route', 'Busy'];

    public function __construct(private readonly PDO $pdo)
    {
    }

    /**
     * @return array<string,mixed>
     */
    public function getPortalState(int $userId): array
    {
        return [
            'checklist' => $this->listChecklistItems(),
            'units' => $this->listDispatchUnits(),
            'activity' => $this->listActivity(80),
            'settings' => $this->mergeSettingsDefaults($this->getConsoleSettingsRow($userId) ?? []),
        ];
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listChecklistItems(): array
    {
        $sql = 'SELECT id, title, priority, is_completed, sort_order, created_at, updated_at
                FROM emergency_team_checklist_items
                WHERE deleted_at IS NULL
                ORDER BY sort_order ASC, id ASC';
        $st = $this->pdo->query($sql);
        if ($st === false) {
            return [];
        }

        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listDispatchUnits(): array
    {
        $sql = 'SELECT id, name, unit_kind, status, eta_minutes, assigned_report_id, sort_order, created_at, updated_at
                FROM emergency_team_dispatch_units
                ORDER BY sort_order ASC, id ASC';
        $st = $this->pdo->query($sql);
        if ($st === false) {
            return [];
        }

        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listActivity(int $limit): array
    {
        $limit = max(1, min(200, $limit));
        $sql = 'SELECT id, user_id, category, message, meta_json, created_at
                FROM emergency_team_activity_log
                ORDER BY id DESC
                LIMIT ' . (int) $limit;
        $st = $this->pdo->query($sql);
        if ($st === false) {
            return [];
        }

        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return array<string,mixed>|null
     */
    public function getConsoleSettingsRow(int $userId): ?array
    {
        $st = $this->pdo->prepare('SELECT settings_json FROM emergency_team_console_settings WHERE user_id = ? LIMIT 1');
        $st->bindValue(1, $userId, PDO::PARAM_INT);
        $st->execute();
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row || !isset($row['settings_json'])) {
            return null;
        }
        $decoded = json_decode((string) $row['settings_json'], true);
        if (!is_array($decoded)) {
            return null;
        }

        return $decoded;
    }

    /**
     * @param array<string,mixed> $body
     */
    public function putConsoleSettings(int $userId, array $body): array
    {
        $allowedKeys = [
            'autoResolveOnDispatch',
            'statusOnAssign',
            'defaultPriority',
            'darkMode',
            'siteName',
            'defaultLanguage',
            'mapCenterLat',
            'mapCenterLng',
            'autoVerifyReports',
            'maintenanceMode',
        ];
        $out = [];
        foreach ($allowedKeys as $k) {
            if (!array_key_exists($k, $body)) {
                continue;
            }
            $out[$k] = $body[$k];
        }
        if ($out === []) {
            Response::error('No valid settings fields', 422, 'VALIDATION');
        }
        $existing = $this->getConsoleSettingsRow($userId) ?? [];
        $merged = array_replace($existing, $out);
        $json = json_encode($merged, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        $sql = 'INSERT INTO emergency_team_console_settings (user_id, settings_json)
                VALUES (?, ?)
                ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json), updated_at = CURRENT_TIMESTAMP';
        $st = $this->pdo->prepare($sql);
        $st->bindValue(1, $userId, PDO::PARAM_INT);
        $st->bindValue(2, $json, PDO::PARAM_STR);
        $st->execute();

        return $this->mergeSettingsDefaults($merged);
    }

    /**
     * @return array<string,mixed>
     */
    public function getMergedConsoleSettings(int $userId): array
    {
        return $this->mergeSettingsDefaults($this->getConsoleSettingsRow($userId) ?? []);
    }

    /**
     * @param array<string,mixed>|null $stored
     * @return array<string,mixed>
     */
    private function mergeSettingsDefaults(?array $stored): array
    {
        $defaults = [
            'autoResolveOnDispatch' => false,
            'statusOnAssign' => 'assigned',
            'defaultPriority' => 'high',
            'darkMode' => false,
            'siteName' => 'CrisisControl',
            'defaultLanguage' => 'en',
            'mapCenterLat' => '31.95',
            'mapCenterLng' => '35.23',
            'autoVerifyReports' => false,
            'maintenanceMode' => false,
        ];

        return array_replace($defaults, $stored ?? []);
    }

    /**
     * Create an incident report from the Emergency Team console and persist it in
     * the same source of truth used by admin/user reports: incident_reports.
     *
     * @param array<string,mixed> $body
     * @return array<string,mixed>
     */
    public function createIncidentReport(int $actorId, array $body): array
    {
        $title = trim((string) ($body['title'] ?? $body['name'] ?? ''));
        $title = substr($title, 0, 255);
        if ($title === '') {
            Response::error('Title is required', 422, 'VALIDATION');
        }

        $description = trim((string) ($body['description'] ?? ''));
        $description = substr($description, 0, 4000);

        $location = trim((string) ($body['location'] ?? $body['location_text'] ?? ''));
        $location = substr($location, 0, 500);
        if ($location === '') {
            Response::error('Location is required', 422, 'VALIDATION');
        }

        $typeCode = $this->normalizeIncidentTypeCode((string) ($body['type'] ?? $body['type_code'] ?? 'other'));
        $typeId = $this->resolveIncidentTypeId($typeCode);

        $priority = strtolower(trim((string) ($body['priority'] ?? 'medium')));
        if (!in_array($priority, ['low', 'medium', 'high'], true)) {
            Response::error('Invalid priority', 422, 'VALIDATION');
        }

        $lat = $this->optionalCoordinate($body['lat'] ?? null, -90.0, 90.0, 'lat');
        $lng = $this->optionalCoordinate($body['lng'] ?? null, -180.0, 180.0, 'lng');
        if (($lat === null || $lng === null) && preg_match('/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/', $location, $m)) {
            $lat = $this->optionalCoordinate($m[1], -90.0, 90.0, 'lat');
            $lng = $this->optionalCoordinate($m[2], -180.0, 180.0, 'lng');
        }
        if (($lat === null) !== ($lng === null)) {
            Response::error('Both lat and lng must be provided together', 422, 'VALIDATION');
        }

        // Emergency-team-created rows should appear immediately as Active in the UI.
        // The UI maps DB status "pending" to Active.
        $status = 'pending';
        $reportId = 0;
        try {
            $this->pdo->beginTransaction();
            $ins = $this->pdo->prepare(
                'INSERT INTO incident_reports
                 (incident_type_id, title, description, location_text, lat, lng, status, priority, source, created_by_user_id)
                 VALUES (?,?,?,?,?,?,?,?,?,?)'
            );
            $ins->execute([
                $typeId,
                $title,
                $description !== '' ? $description : null,
                $location,
                $lat,
                $lng,
                $status,
                $priority,
                'staff',
                $actorId,
            ]);
            $reportId = (int) $this->pdo->lastInsertId();

            $upd = $this->pdo->prepare(
                'INSERT INTO incident_report_updates (report_id, user_id, note, status_old, status_new) VALUES (?,?,?,?,?)'
            );
            $upd->execute([$reportId, $actorId, 'Incident created by emergency team', null, $status]);

            $this->pdo->commit();
        } catch (PDOException $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            error_log('MedicalTeamService::createIncidentReport failed: ' . $e->getMessage());
            Response::error('Could not save incident report', 500, 'DB');
        }

        $this->appendIncidentCreateSideEffects($actorId, $reportId, $title, $typeCode, $priority);

        return $this->getIncidentReportById($reportId);
    }

    private function appendIncidentCreateSideEffects(int $actorId, int $reportId, string $title, string $typeCode, string $priority): void
    {
        try {
            $act = $this->pdo->prepare(
                'INSERT INTO emergency_team_activity_log (user_id, category, message, meta_json) VALUES (?, ?, ?, ?)'
            );
            $act->execute([
                $actorId,
                'incident',
                'New incident created: #' . $reportId . ' ' . $title . ' (' . $typeCode . ', ' . $priority . ').',
                json_encode(['incidentId' => $reportId], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            ]);
        } catch (PDOException $e) {
            error_log('MedicalTeamService::activity side effect failed: ' . $e->getMessage());
        }

        try {
            $this->notifyRole(
                'medical',
                'New incident created',
                'Incident #' . $reportId . ' (' . $title . ') was created by the emergency team with ' . $priority . ' priority.',
                $priority === 'high' ? 'warning' : 'info',
                'incident_report',
                $reportId
            );
            $this->notifyRole(
                'operator',
                'New incident created by medical team',
                'Incident #' . $reportId . ' (' . $title . ') was created by the emergency team.',
                $priority === 'high' ? 'warning' : 'info',
                'incident_report',
                $reportId
            );
        } catch (PDOException $e) {
            error_log('MedicalTeamService::notification side effect failed: ' . $e->getMessage());
        }

        try {
            $audit = $this->pdo->prepare(
                'INSERT INTO audit_log (user_id, action, entity_type, entity_id, ip_address, user_agent) VALUES (?, ?, ?, ?, ?, ?)'
            );
            $audit->execute([
                $actorId,
                'incident_report_create',
                'incident_report',
                $reportId,
                $_SERVER['REMOTE_ADDR'] ?? null,
                $_SERVER['HTTP_USER_AGENT'] ?? null,
            ]);
        } catch (PDOException $e) {
            error_log('MedicalTeamService::audit side effect failed: ' . $e->getMessage());
        }
    }

    /**
     * @return array<string,mixed>
     */
    private function getIncidentReportById(int $id): array
    {
        $st = $this->pdo->prepare(
            'SELECT ir.id, ir.title, ir.description, ir.location_text, ir.lat, ir.lng, ir.status, ir.priority, ir.source,
                    ir.created_at, it.code AS type_code, it.name_en AS type_name
             FROM incident_reports ir
             INNER JOIN incident_types it ON it.id = ir.incident_type_id
             WHERE ir.id = ? AND ir.deleted_at IS NULL
             LIMIT 1'
        );
        $st->bindValue(1, $id, PDO::PARAM_INT);
        $st->execute();
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!is_array($row)) {
            Response::error('Incident report not found after create', 500, 'DB');
        }

        return $row;
    }

    private function normalizeIncidentTypeCode(string $raw): string
    {
        $code = strtolower(trim($raw));
        $code = preg_replace('/[^a-z0-9]+/', '_', $code) ?? 'other';
        $code = trim($code, '_');
        $aliases = [
            'fire' => 'fire',
            'flood' => 'flood',
            'accident' => 'accident',
            'gas' => 'gas',
            'gas_leak' => 'gas',
            'other' => 'other',
        ];

        return $aliases[$code] ?? $code;
    }

    private function resolveIncidentTypeId(string $typeCode): int
    {
        $st = $this->pdo->prepare('SELECT id FROM incident_types WHERE code = ? AND is_active = 1 LIMIT 1');
        $st->execute([$typeCode]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            $fallback = $this->pdo->prepare('SELECT id FROM incident_types WHERE code = ? LIMIT 1');
            $fallback->execute(['other']);
            $row = $fallback->fetch(PDO::FETCH_ASSOC);
        }
        if (!$row) {
            Response::error('Incident type not found', 500, 'CONFIG');
        }

        return (int) $row['id'];
    }

    private function optionalCoordinate(mixed $raw, float $min, float $max, string $field): ?float
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        if (!is_numeric($raw)) {
            Response::error('Invalid ' . $field, 422, 'VALIDATION');
        }
        $value = (float) $raw;
        if ($value < $min || $value > $max) {
            Response::error('Invalid ' . $field . ' range', 422, 'VALIDATION');
        }

        return $value;
    }

    /**
     * @param array<string,mixed> $body
     * @return array<string,mixed>
     */
    public function createChecklistItem(int $actorId, array $body): array
    {
        $title = trim((string) ($body['title'] ?? ''));
        if ($title === '') {
            Response::error('title is required', 422, 'VALIDATION');
        }
        $priority = strtolower(trim((string) ($body['priority'] ?? 'medium')));
        if (!in_array($priority, self::CHECKLIST_PRIORITIES, true)) {
            Response::error('Invalid priority', 422, 'VALIDATION');
        }
        $st = $this->pdo->prepare(
            'INSERT INTO emergency_team_checklist_items (title, priority, is_completed, sort_order, created_by)
             VALUES (?, ?, 0, 0, ?)'
        );
        $st->execute([$title, $priority, $actorId]);
        $id = (int) $this->pdo->lastInsertId();
        $row = $this->getChecklistItemById($id);
        if ($row === null) {
            Response::error('Failed to create checklist item', 500, 'SERVER');
        }

        return $row;
    }

    /**
     * @param array<string,mixed> $body
     * @return array<string,mixed>
     */
    public function updateChecklistItem(int $id, array $body): array
    {
        $row = $this->getChecklistItemById($id);
        if ($row === null) {
            Response::error('Checklist item not found', 404, 'NOT_FOUND');
        }
        $title = array_key_exists('title', $body) ? trim((string) $body['title']) : null;
        if ($title !== null && $title === '') {
            Response::error('title cannot be empty', 422, 'VALIDATION');
        }
        $priority = null;
        if (array_key_exists('priority', $body)) {
            $priority = strtolower(trim((string) $body['priority']));
            if (!in_array($priority, self::CHECKLIST_PRIORITIES, true)) {
                Response::error('Invalid priority', 422, 'VALIDATION');
            }
        }
        $isCompleted = null;
        if (array_key_exists('is_completed', $body)) {
            $isCompleted = (bool) $body['is_completed'];
        }
        if ($title === null && $priority === null && $isCompleted === null) {
            Response::error('Nothing to update', 422, 'VALIDATION');
        }
        $fields = [];
        $params = [];
        if ($title !== null) {
            $fields[] = 'title = ?';
            $params[] = $title;
        }
        if ($priority !== null) {
            $fields[] = 'priority = ?';
            $params[] = $priority;
        }
        if ($isCompleted !== null) {
            $fields[] = 'is_completed = ?';
            $params[] = $isCompleted ? 1 : 0;
        }
        $params[] = $id;
        $sql = 'UPDATE emergency_team_checklist_items SET ' . implode(', ', $fields) . ', updated_at = CURRENT_TIMESTAMP
                WHERE id = ? AND deleted_at IS NULL';
        $st = $this->pdo->prepare($sql);
        $st->execute($params);
        $out = $this->getChecklistItemById($id);
        if ($out === null) {
            Response::error('Checklist item not found', 404, 'NOT_FOUND');
        }

        return $out;
    }

    public function deleteChecklistItem(int $id): void
    {
        $st = $this->pdo->prepare(
            'DELETE FROM emergency_team_checklist_items WHERE id = ?'
        );
        $st->bindValue(1, $id, PDO::PARAM_INT);
        $st->execute();
        if ($st->rowCount() === 0) {
            Response::error('Checklist item not found', 404, 'NOT_FOUND');
        }
    }

    public function markAllChecklistComplete(): void
    {
        $this->pdo->exec(
            'UPDATE emergency_team_checklist_items SET is_completed = 1, updated_at = CURRENT_TIMESTAMP WHERE deleted_at IS NULL'
        );
    }

    /**
     * @return array<string,mixed>|null
     */
    private function getChecklistItemById(int $id): ?array
    {
        $st = $this->pdo->prepare(
            'SELECT id, title, priority, is_completed, sort_order, created_at, updated_at
             FROM emergency_team_checklist_items
             WHERE id = ? AND deleted_at IS NULL'
        );
        $st->bindValue(1, $id, PDO::PARAM_INT);
        $st->execute();
        $row = $st->fetch(PDO::FETCH_ASSOC);

        return $row ?: null;
    }

    /**
     * @param array<string,mixed> $body
     * @return array<string,mixed>
     */
    public function updateDispatchUnit(int $unitId, array $body): array
    {
        $u = $this->getDispatchUnitById($unitId);
        if ($u === null) {
            Response::error('Unit not found', 404, 'NOT_FOUND');
        }
        $fields = [];
        $params = [];
        if (array_key_exists('status', $body)) {
            $status = trim((string) $body['status']);
            if (!in_array($status, self::UNIT_STATUSES, true)) {
                Response::error('Invalid unit status', 422, 'VALIDATION');
            }
            $fields[] = 'status = ?';
            $params[] = $status;
        }
        if (array_key_exists('eta_minutes', $body)) {
            $rawEta = $body['eta_minutes'];
            if ($rawEta === null || $rawEta === '') {
                $fields[] = 'eta_minutes = ?';
                $params[] = null;
            } else {
                $eta = (int) $rawEta;
                if ($eta < 0) {
                    Response::error('Invalid eta_minutes', 422, 'VALIDATION');
                }
                $fields[] = 'eta_minutes = ?';
                $params[] = $eta;
            }
        }
        if (array_key_exists('assigned_report_id', $body)) {
            $reportId = $body['assigned_report_id'];
            if ($reportId !== null) {
                $this->assertReportExists((int) $reportId);
            }
            $fields[] = 'assigned_report_id = ?';
            $params[] = $reportId === null ? null : (int) $reportId;
        }
        if ($fields === []) {
            Response::error('Nothing to update', 422, 'VALIDATION');
        }
        $params[] = $unitId;
        $sql = 'UPDATE emergency_team_dispatch_units SET ' . implode(', ', $fields) . ', updated_at = CURRENT_TIMESTAMP WHERE id = ?';
        $st = $this->pdo->prepare($sql);
        $st->execute($params);

        $updated = $this->getDispatchUnitById($unitId) ?? [];
        $assignedBefore = isset($u['assigned_report_id']) ? (int) $u['assigned_report_id'] : 0;
        $assignedAfter = isset($updated['assigned_report_id']) ? (int) $updated['assigned_report_id'] : 0;
        $statusBefore = (string) ($u['status'] ?? '');
        $statusAfter = (string) ($updated['status'] ?? '');
        if ($assignedAfter > 0 && $assignedAfter !== $assignedBefore) {
            $this->notifyRole(
                'medical',
                'Dispatch unit assigned',
                (string) ($updated['name'] ?? 'Dispatch unit') . ' assigned to incident #' . $assignedAfter . '.',
                'info',
                'incident_dispatch',
                $assignedAfter
            );
        } elseif ($statusAfter !== '' && $statusAfter !== $statusBefore) {
            $this->notifyRole(
                'medical',
                'Dispatch unit status changed',
                (string) ($updated['name'] ?? 'Dispatch unit') . ' status changed from ' . $statusBefore . ' to ' . $statusAfter . '.',
                'info',
                'dispatch_unit',
                $unitId
            );
        }

        return $updated;
    }

    /**
     * @return array<string,mixed>|null
     */
    private function getDispatchUnitById(int $id): ?array
    {
        $st = $this->pdo->prepare(
            'SELECT id, name, unit_kind, status, eta_minutes, assigned_report_id, sort_order, created_at, updated_at
             FROM emergency_team_dispatch_units WHERE id = ?'
        );
        $st->bindValue(1, $id, PDO::PARAM_INT);
        $st->execute();
        $row = $st->fetch(PDO::FETCH_ASSOC);

        return $row ?: null;
    }

    private function assertReportExists(int $reportId): void
    {
        $st = $this->pdo->prepare('SELECT id FROM incident_reports WHERE id = ? AND deleted_at IS NULL LIMIT 1');
        $st->bindValue(1, $reportId, PDO::PARAM_INT);
        $st->execute();
        if (!$st->fetchColumn()) {
            Response::error('Incident report not found', 404, 'NOT_FOUND');
        }
    }

    /**
     * @param array<string,mixed>|null $meta
     * @return array<string,mixed>
     */
    public function appendActivity(int $userId, string $category, string $message, ?array $meta): array
    {
        $category = trim($category);
        if ($category === '' || strlen($category) > 40) {
            Response::error('Invalid category', 422, 'VALIDATION');
        }
        $message = trim($message);
        if ($message === '' || strlen($message) > 500) {
            Response::error('Invalid message', 422, 'VALIDATION');
        }
        $metaJson = null;
        if ($meta !== null) {
            $metaJson = json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        }
        $st = $this->pdo->prepare(
            'INSERT INTO emergency_team_activity_log (user_id, category, message, meta_json) VALUES (?, ?, ?, ?)'
        );
        $st->execute([$userId, $category, $message, $metaJson]);
        $id = (int) $this->pdo->lastInsertId();
        $st2 = $this->pdo->prepare(
            'SELECT id, user_id, category, message, meta_json, created_at FROM emergency_team_activity_log WHERE id = ?'
        );
        $st2->bindValue(1, $id, PDO::PARAM_INT);
        $st2->execute();
        $row = $st2->fetch(PDO::FETCH_ASSOC);

        return is_array($row) ? $row : [];
    }
    private function notifyRole(
        string $roleCode,
        string $title,
        ?string $body,
        string $severity,
        string $entityType,
        int $entityId
    ): void {
        $sev = strtolower(trim($severity));
        if (!in_array($sev, ['info', 'warning', 'critical'], true)) {
            $sev = 'info';
        }
        $st = $this->pdo->prepare(
            'INSERT INTO system_notifications (recipient_role, title, body, severity, entity_type, entity_id)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $st->execute([$roleCode, $title, $body, $sev, $entityType, $entityId]);
    }

}
