<?php

declare(strict_types=1);

namespace CrisisControl\Services;

use CrisisControl\Http\Request;
use CrisisControl\Http\Response;
use PDO;
use PDOException;

final class ReportService
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    /**
     * @param array<string,mixed> $body
     * @param int|null $userId
     */
    public function createCitizenReport(array $body, ?int $userId): array
    {
        $title = isset($body['title']) ? trim((string) $body['title']) : '';
        $typeCode = isset($body['type']) ? strtolower(trim((string) $body['type'])) : 'other';
        $description = isset($body['description']) ? trim((string) $body['description']) : '';
        $location = isset($body['location']) ? trim((string) $body['location']) : '';
        $title = substr($title, 0, 255);
        $description = substr($description, 0, 4000);
        $location = substr($location, 0, 500);
        if ($title === '') {
            Response::error('Title is required', 422, 'VALIDATION');
        }
        $st = $this->pdo->prepare('SELECT id FROM incident_types WHERE code = ? AND is_active = 1 LIMIT 1');
        $st->execute([$typeCode]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            $st2 = $this->pdo->prepare('SELECT id FROM incident_types WHERE code = ? LIMIT 1');
            $st2->execute(['other']);
            $row = $st2->fetch(PDO::FETCH_ASSOC);
        }
        if (!$row) {
            Response::error('Incident type not found', 500, 'CONFIG');
        }
        $typeId = (int) $row['id'];
        $lat = null;
        $lng = null;
        if ($location !== '') {
            if (preg_match('/^\s*(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)\s*$/', $location, $m)) {
                $lat = (float) $m[1];
                $lng = (float) $m[2];
                if ($lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
                    Response::error('Invalid coordinates range', 422, 'VALIDATION');
                }
            }
        }
        $auto = $this->getSetting('incident_auto_verify');
        $status = ($auto === '1') ? 'verified' : 'pending';
        $verifiedBy = null;
        $verifiedAt = null;
        if ($status === 'verified') {
            $verifiedAt = date('Y-m-d H:i:s');
        }
        try {
            $this->pdo->beginTransaction();
            $ins = $this->pdo->prepare(
                'INSERT INTO incident_reports (incident_type_id, title, description, location_text, lat, lng, status, priority, source, created_by_user_id, verified_at, verified_by_user_id)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            $ins->execute([
                $typeId,
                $title,
                $description ?: null,
                $location ?: null,
                $lat,
                $lng,
                $status,
                'medium',
                'citizen',
                $userId,
                $verifiedAt,
                $verifiedBy,
            ]);
            $reportId = (int) $this->pdo->lastInsertId();
            $upd = $this->pdo->prepare(
                'INSERT INTO incident_report_updates (report_id, user_id, note, status_old, status_new) VALUES (?,?,?,?,?)'
            );
            $upd->execute([$reportId, $userId, 'Report submitted', null, $status]);
            $this->pdo->commit();
        } catch (PDOException $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            Response::error('Could not save report', 500, 'DB');
        }
        $this->audit($userId, 'incident_report_create', 'incident_report', $reportId);
        $this->notifyRole(
            'admin',
            'New incident report submitted',
            $title . ' (' . $status . ')',
            'high',
            'incident_report',
            $reportId
        );
        $this->notifyRole(
            'operator',
            'New incident report submitted',
            $title . ' (' . $status . ')',
            'high',
            'incident_report',
            $reportId
        );
        $this->notifyRole(
            'medical',
            'New incident report submitted',
            $title . ' (' . $status . ')',
            'high',
            'incident_report',
            $reportId
        );
        return ['id' => $reportId, 'status' => $status];
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listReportsByUser(int $userId, int $limit = 100, int $offset = 0): array
    {
        $limit = max(1, min(500, $limit));
        $offset = max(0, $offset);
        $sql = 'SELECT ir.id, ir.title, ir.description, ir.location_text, ir.status, ir.priority, ir.created_at,
                       it.code AS type_code, it.name_en AS type_name
                FROM incident_reports ir
                INNER JOIN incident_types it ON it.id = ir.incident_type_id
                WHERE ir.deleted_at IS NULL AND ir.created_by_user_id = ?
                ORDER BY ir.created_at DESC
                LIMIT ? OFFSET ?';
        $st = $this->pdo->prepare($sql);
        $st->bindValue(1, $userId, PDO::PARAM_INT);
        $st->bindValue(2, $limit, PDO::PARAM_INT);
        $st->bindValue(3, $offset, PDO::PARAM_INT);
        $st->execute();
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Staff-created report (admin / operator dashboard).
     *
     * @param array<string,mixed> $body
     */
    public function createStaffReport(array $body, int $userId): array
    {
        $title = isset($body['title']) ? trim((string) $body['title']) : '';
        $rawType = isset($body['type']) ? trim((string) $body['type']) : 'other';
        $typeCode = strtolower($rawType);
        $description = isset($body['description']) ? trim((string) $body['description']) : '';
        $location = isset($body['location']) ? trim((string) $body['location']) : '';
        $title = substr($title, 0, 255);
        $description = substr($description, 0, 4000);
        $location = substr($location, 0, 500);
        if ($title === '') {
            Response::error('Title is required', 422, 'VALIDATION');
        }
        $st = $this->pdo->prepare('SELECT id FROM incident_types WHERE code = ? AND is_active = 1 LIMIT 1');
        $st->execute([$typeCode]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            $st2 = $this->pdo->prepare('SELECT id FROM incident_types WHERE code = ? LIMIT 1');
            $st2->execute(['other']);
            $row = $st2->fetch(PDO::FETCH_ASSOC);
        }
        if (!$row) {
            Response::error('Incident type not found', 500, 'CONFIG');
        }
        $typeId = (int) $row['id'];
        $lat = null;
        $lng = null;
        if ($location !== '') {
            if (preg_match('/^\s*(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)\s*$/', $location, $m)) {
                $lat = (float) $m[1];
                $lng = (float) $m[2];
                if ($lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
                    Response::error('Invalid coordinates range', 422, 'VALIDATION');
                }
            }
        }
        $auto = $this->getSetting('incident_auto_verify');
        $status = ($auto === '1') ? 'verified' : 'pending';
        $verifiedAt = $status === 'verified' ? date('Y-m-d H:i:s') : null;
        try {
            $this->pdo->beginTransaction();
            $ins = $this->pdo->prepare(
                'INSERT INTO incident_reports (incident_type_id, title, description, location_text, lat, lng, status, priority, source, created_by_user_id, verified_at, verified_by_user_id)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            $ins->execute([
                $typeId,
                $title,
                $description ?: null,
                $location ?: null,
                $lat,
                $lng,
                $status,
                'medium',
                'operator',
                $userId,
                $verifiedAt,
                $status === 'verified' ? $userId : null,
            ]);
            $reportId = (int) $this->pdo->lastInsertId();
            $upd = $this->pdo->prepare(
                'INSERT INTO incident_report_updates (report_id, user_id, note, status_old, status_new) VALUES (?,?,?,?,?)'
            );
            $upd->execute([$reportId, $userId, 'Report created by staff', null, $status]);
            $this->pdo->commit();
        } catch (PDOException $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            Response::error('Could not save report', 500, 'DB');
        }
        $this->audit($userId, 'incident_report_create', 'incident_report', $reportId);
        return ['id' => $reportId, 'status' => $status];
    }

    /**
     * @return array<string,mixed>
     */
    public function getReportById(int $reportId): array
    {
        $st = $this->pdo->prepare(
            'SELECT ir.id, ir.title, ir.description, ir.location_text, ir.lat, ir.lng, ir.status, ir.priority, ir.source, ir.created_at, ir.updated_at,
                    it.code AS type_code, it.name_en AS type_name, u.email AS created_by_email
             FROM incident_reports ir
             INNER JOIN incident_types it ON it.id = ir.incident_type_id
             LEFT JOIN users u ON u.id = ir.created_by_user_id
             WHERE ir.id = ? AND ir.deleted_at IS NULL
             LIMIT 1'
        );
        $st->execute([$reportId]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            Response::error('Report not found', 404, 'NOT_FOUND');
        }
        return $row;
    }

    /**
     * Citizen-safe: allow actor to read own report. Staff roles can read any report.
     *
     * @return array<string,mixed>
     */
    public function getReportForActor(int $reportId, int $actorId, string $roleCode): array
    {
        $role = strtolower(trim($roleCode));
        if (in_array($role, ['admin', 'operator', 'medical'], true)) {
            return $this->getReportById($reportId);
        }
        $st = $this->pdo->prepare(
            'SELECT ir.id, ir.title, ir.description, ir.location_text, ir.lat, ir.lng, ir.status, ir.priority, ir.source, ir.created_at, ir.updated_at,
                    it.code AS type_code, it.name_en AS type_name
             FROM incident_reports ir
             INNER JOIN incident_types it ON it.id = ir.incident_type_id
             WHERE ir.id = ? AND ir.deleted_at IS NULL AND ir.created_by_user_id = ?
             LIMIT 1'
        );
        $st->execute([$reportId, $actorId]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            Response::error('Report not found', 404, 'NOT_FOUND');
        }
        return $row;
    }

    /**
     * Citizen-safe delete: allow citizens to permanently delete their own report.
     * Staff roles can permanently delete any report. Related report timeline rows and
     * attachments are removed by ON DELETE CASCADE; linked map/team rows are detached
     * by ON DELETE SET NULL. System notifications that reference the report are also
     * removed so the deleted report does not leave stale notification records.
     *
     * @return array{ok: bool}
     */
    public function deleteReportForActor(int $reportId, int $actorId, string $roleCode): array
    {
        $role = strtolower(trim($roleCode));
        $isStaff = in_array($role, ['admin', 'operator', 'medical'], true);

        $selectSql = 'SELECT id FROM incident_reports WHERE id = ?';
        $params = [$reportId];
        if (!$isStaff) {
            $selectSql .= ' AND created_by_user_id = ?';
            $params[] = $actorId;
        }
        $selectSql .= ' LIMIT 1';

        $check = $this->pdo->prepare($selectSql);
        $check->execute($params);
        if (!$check->fetchColumn()) {
            Response::error('Report not found', 404, 'NOT_FOUND');
        }

        try {
            $this->pdo->beginTransaction();

            $notifIds = $this->pdo->prepare(
                "SELECT id FROM system_notifications WHERE entity_type = 'incident_report' AND entity_id = ?"
            );
            $notifIds->execute([$reportId]);
            $ids = array_map('intval', $notifIds->fetchAll(PDO::FETCH_COLUMN));
            if ($ids !== []) {
                $placeholders = implode(',', array_fill(0, count($ids), '?'));
                $this->pdo->prepare('DELETE FROM notification_reads WHERE notification_id IN (' . $placeholders . ')')->execute($ids);
                $this->pdo->prepare('DELETE FROM system_notifications WHERE id IN (' . $placeholders . ')')->execute($ids);
            }

            $delete = $this->pdo->prepare('DELETE FROM incident_reports WHERE id = ?');
            $delete->execute([$reportId]);

            if ($delete->rowCount() <= 0) {
                $this->pdo->rollBack();
                Response::error('Report not found', 404, 'NOT_FOUND');
            }

            $this->audit($actorId, 'incident_report_delete_permanent', 'incident_report', $reportId);
            $this->pdo->commit();
        } catch (PDOException $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            Response::error('Could not delete report', 500, 'DB');
        }

        return ['ok' => true];
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function getReportTimeline(int $reportId): array
    {
        $st = $this->pdo->prepare(
            'SELECT iru.id, iru.note, iru.status_old, iru.status_new, iru.created_at, u.email AS actor_email
             FROM incident_report_updates iru
             LEFT JOIN users u ON u.id = iru.user_id
             WHERE iru.report_id = ?
             ORDER BY iru.created_at ASC'
        );
        $st->execute([$reportId]);
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    private function getSetting(string $key): ?string
    {
        $st = $this->pdo->prepare('SELECT value_text FROM app_settings WHERE setting_key = ? LIMIT 1');
        $st->execute([$key]);
        $r = $st->fetch(PDO::FETCH_ASSOC);
        return $r ? (string) $r['value_text'] : null;
    }

    private function audit(?int $userId, string $action, string $entityType, int $entityId): void
    {
        try {
            $ins = $this->pdo->prepare(
                'INSERT INTO audit_log (user_id, action, entity_type, entity_id, ip_address, user_agent) VALUES (?,?,?,?,?,?)'
            );
            $ins->execute([$userId, $action, $entityType, $entityId, Request::clientIp(), Request::userAgent()]);
        } catch (PDOException $e) {
            error_log('ReportService::audit failed: ' . $e->getMessage());
        }
    }

    private function notifyRole(
        string $roleCode,
        string $title,
        ?string $body,
        string $severity,
        string $entityType,
        int $entityId
    ): void {
        try {
            $ins = $this->pdo->prepare(
                'INSERT INTO system_notifications (recipient_role, title, body, severity, entity_type, entity_id)
                 VALUES (?,?,?,?,?,?)'
            );
            $ins->execute([$roleCode, $title, $body, $severity, $entityType, $entityId]);
        } catch (PDOException $e) {
            error_log('ReportService::notifyRole failed: ' . $e->getMessage());
        }
    }
}
