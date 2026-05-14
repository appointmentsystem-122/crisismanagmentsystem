<?php

declare(strict_types=1);

namespace CrisisControl\Services;

use CrisisControl\Http\Request;
use CrisisControl\Http\Response;
use PDO;
use PDOException;
use Throwable;

/**
 * Admin / operator APIs (REST-style for dashboards).
 */
final class AdminService
{
    private const HOSPITAL_STATUSES = ['available', 'busy', 'offline'];
    private const SHELTER_STATUSES = ['open', 'limited', 'closed', 'full'];

    public function __construct(private readonly PDO $pdo)
    {
    }

    private function assertStrongPassword(string $password): void
    {
        // Align password rules with AuthService to avoid inconsistent validation.
        if (strlen($password) < 8) {
            Response::error('Password must be at least 8 characters', 422, 'VALIDATION');
        }
        if (!preg_match('/[A-Z]/', $password) || !preg_match('/[a-z]/', $password) || !preg_match('/\\d/', $password)) {
            Response::error('Password must contain uppercase, lowercase, and a number', 422, 'VALIDATION');
        }
    }

    private function sanitizeCsvValue(mixed $value): string
    {
        $text = (string) ($value ?? '');
        if ($text !== '' && in_array($text[0], ['=', '+', '-', '@'], true)) {
            return "'" . $text;
        }
        return $text;
    }

    private function assertValidReportTransition(string $oldStatus, string $newStatus): void
    {
        $allowedTransitions = [
            'pending' => ['pending', 'verified', 'in_progress', 'resolved', 'rejected'],
            'verified' => ['verified', 'in_progress', 'resolved', 'rejected'],
            'in_progress' => ['in_progress', 'resolved', 'rejected'],
            'resolved' => ['resolved'],
            'rejected' => ['rejected'],
        ];
        $old = strtolower(trim($oldStatus));
        $new = strtolower(trim($newStatus));
        if (!isset($allowedTransitions[$old]) || !in_array($new, $allowedTransitions[$old], true)) {
            Response::error('Invalid report status transition', 422, 'VALIDATION');
        }
    }

    /**
     * @return array<string,mixed>
     */
    public function dashboardStats(): array
    {
        $this->generateSlaNotifications();
        $counts = [
            'users' => (int) $this->pdo->query('SELECT COUNT(*) FROM users WHERE deleted_at IS NULL')->fetchColumn(),
            'reports_total' => (int) $this->pdo->query('SELECT COUNT(*) FROM incident_reports WHERE deleted_at IS NULL')->fetchColumn(),
            'reports_pending' => (int) $this->pdo->query('SELECT COUNT(*) FROM incident_reports WHERE deleted_at IS NULL AND status = \'pending\'')->fetchColumn(),
            'reports_open' => (int) $this->pdo->query('SELECT COUNT(*) FROM incident_reports WHERE deleted_at IS NULL AND status IN (\'pending\',\'verified\',\'in_progress\')')->fetchColumn(),
            'hospitals' => (int) $this->pdo->query('SELECT COUNT(*) FROM hospitals WHERE is_active = 1')->fetchColumn(),
            'shelters' => (int) $this->pdo->query('SELECT COUNT(*) FROM shelters WHERE is_active = 1')->fetchColumn(),
            'alerts_active' => (int) $this->pdo->query('SELECT COUNT(*) FROM crisis_alerts WHERE starts_at <= NOW() AND (ends_at IS NULL OR ends_at >= NOW())')->fetchColumn(),
        ];
        return $counts;
    }

    /**
     * Lightweight operational snapshot for admin observability.
     *
     * @return array<string,mixed>
     */
    public function opsHealthSnapshot(): array
    {
        return [
            'db_time' => (string) $this->pdo->query('SELECT NOW()')->fetchColumn(),
            'totals' => $this->dashboardStats(),
            'unread' => [
                'admin' => $this->unreadNotificationCount('admin', null),
                'operator' => $this->unreadNotificationCount('operator', null),
                'medical' => $this->unreadNotificationCount('medical', null),
            ],
        ];
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listUsers(int $limit = 100, int $offset = 0): array
    {
        $limit = max(1, min(500, $limit));
        $offset = max(0, $offset);
        $sql = 'SELECT u.id, u.email, u.full_name_en, u.full_name_ar, u.phone, u.is_active, u.last_login_at, u.created_at,
                       r.code AS role_code, r.name_en AS role_name
                FROM users u
                INNER JOIN roles r ON r.id = u.role_id
                WHERE u.deleted_at IS NULL
                ORDER BY u.id DESC
                LIMIT ? OFFSET ?';
        $st = $this->pdo->prepare($sql);
        $st->bindValue(1, $limit, PDO::PARAM_INT);
        $st->bindValue(2, $offset, PDO::PARAM_INT);
        $st->execute();
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @param array<string,mixed> $data
     */
    public function createUser(array $data, int $adminId): array
    {
        $email = isset($data['email']) ? trim(strtolower((string) $data['email'])) : '';
        $name = isset($data['full_name']) ? trim((string) $data['full_name']) : '';
        $password = isset($data['password']) ? (string) $data['password'] : '';
        $roleCode = isset($data['role']) ? strtolower(trim((string) $data['role'])) : 'citizen';
        if ($email === '' || $name === '' || $password === '') {
            Response::error('email, full_name and password are required', 422, 'VALIDATION');
        }
        $this->assertStrongPassword($password);
        $rid = $this->roleIdByCode($roleCode);
        if ($rid === null) {
            Response::error('Invalid role', 422, 'VALIDATION');
        }
        $hash = password_hash($password, PASSWORD_DEFAULT);
        try {
            $ins = $this->pdo->prepare(
                'INSERT INTO users (role_id, email, password_hash, full_name_en, full_name_ar, preferred_lang, preferred_theme, is_active)
                 VALUES (?,?,?,?,?,?,?,1)'
            );
            $ins->execute([$rid, $email, $hash, $name, $name, 'en', 'light']);
            $id = (int) $this->pdo->lastInsertId();
            $this->audit($adminId, 'admin_user_create', 'user', $id);
            return ['id' => $id];
        } catch (PDOException $e) {
            if ((int) $e->getCode() === 23000) {
                Response::error('Email already exists', 409, 'DUPLICATE');
            }
            throw $e;
        }
    }

    /**
     * @param array<string,mixed> $data
     */
    public function updateUser(int $id, array $data, int $adminId): array
    {
        $fields = [];
        $params = [];
        if (isset($data['full_name'])) {
            $fields[] = 'full_name_en = ?';
            $params[] = trim((string) $data['full_name']);
            $fields[] = 'full_name_ar = ?';
            $params[] = trim((string) $data['full_name']);
        }
        if (isset($data['is_active'])) {
            $fields[] = 'is_active = ?';
            $params[] = (bool) $data['is_active'] ? 1 : 0;
        }
        if (isset($data['role'])) {
            $rid = $this->roleIdByCode(strtolower(trim((string) $data['role'])));
            if ($rid === null) {
                Response::error('Invalid role', 422, 'VALIDATION');
            }
            $fields[] = 'role_id = ?';
            $params[] = $rid;
        }
        if (isset($data['password']) && (string) $data['password'] !== '') {
            $this->assertStrongPassword((string) $data['password']);
            $fields[] = 'password_hash = ?';
            $params[] = password_hash((string) $data['password'], PASSWORD_DEFAULT);
        }
        if ($fields === []) {
            return ['ok' => true];
        }
        $params[] = $id;
        $sql = 'UPDATE users SET ' . implode(', ', $fields) . ' WHERE id = ? AND deleted_at IS NULL';
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);
        $this->audit($adminId, 'admin_user_update', 'user', $id);
        return ['ok' => true];
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listIncidentReports(int $limit = 100, int $offset = 0): array
    {
        $this->generateSlaNotifications();
        $limit = max(1, min(500, $limit));
        $offset = max(0, $offset);
        $sql = 'SELECT ir.id, ir.title, ir.description, ir.location_text, ir.lat, ir.lng, ir.status, ir.priority, ir.source,
                       ir.created_at, it.code AS type_code, it.name_en AS type_name,
                       u.email AS created_by_email
                FROM incident_reports ir
                INNER JOIN incident_types it ON it.id = ir.incident_type_id
                LEFT JOIN users u ON u.id = ir.created_by_user_id
                WHERE ir.deleted_at IS NULL
                ORDER BY ir.created_at DESC
                LIMIT ? OFFSET ?';
        $st = $this->pdo->prepare($sql);
        $st->bindValue(1, $limit, PDO::PARAM_INT);
        $st->bindValue(2, $offset, PDO::PARAM_INT);
        $st->execute();
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listAuditLog(int $limit = 200, int $offset = 0, ?string $action = null, ?string $actor = null, ?string $dateFrom = null, ?string $dateTo = null): array
    {
        $limit = max(1, min(500, $limit));
        $offset = max(0, $offset);
        $where = [];
        $params = [];
        if ($action !== null && $action !== '') {
            $where[] = 'a.action = ?';
            $params[] = $action;
        }
        if ($actor !== null && $actor !== '') {
            $where[] = 'u.email LIKE ?';
            $params[] = '%' . $actor . '%';
        }
        if ($dateFrom !== null && $dateFrom !== '') {
            $where[] = 'a.created_at >= ?';
            $params[] = $dateFrom . ' 00:00:00';
        }
        if ($dateTo !== null && $dateTo !== '') {
            $where[] = 'a.created_at <= ?';
            $params[] = $dateTo . ' 23:59:59';
        }
        $sql = 'SELECT a.id, a.action, a.entity_type, a.entity_id, a.ip_address, a.created_at,
                       u.email AS actor_email
                FROM audit_log a
                LEFT JOIN users u ON u.id = a.user_id';
        if ($where !== []) {
            $sql .= ' WHERE ' . implode(' AND ', $where);
        }
        $sql .= ' ORDER BY a.created_at DESC LIMIT ? OFFSET ?';
        $st = $this->pdo->prepare($sql);
        $i = 1;
        foreach ($params as $p) {
            $st->bindValue($i++, $p, PDO::PARAM_STR);
        }
        $st->bindValue($i++, $limit, PDO::PARAM_INT);
        $st->bindValue($i, $offset, PDO::PARAM_INT);
        $st->execute();
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    public function exportAuditCsv(?string $action = null, ?string $actor = null, ?string $dateFrom = null, ?string $dateTo = null): string
    {
        $rows = $this->listAuditLog(5000, 0, $action, $actor, $dateFrom, $dateTo);
        $fh = fopen('php://temp', 'r+');
        if ($fh === false) {
            return "id,action,entity_type,entity_id,actor_email,ip_address,created_at\n";
        }
        fputcsv($fh, ['id', 'action', 'entity_type', 'entity_id', 'actor_email', 'ip_address', 'created_at']);
        foreach ($rows as $r) {
            fputcsv($fh, [
                $this->sanitizeCsvValue($r['id'] ?? ''),
                $this->sanitizeCsvValue($r['action'] ?? ''),
                $this->sanitizeCsvValue($r['entity_type'] ?? ''),
                $this->sanitizeCsvValue($r['entity_id'] ?? ''),
                $this->sanitizeCsvValue($r['actor_email'] ?? ''),
                $this->sanitizeCsvValue($r['ip_address'] ?? ''),
                $this->sanitizeCsvValue($r['created_at'] ?? ''),
            ]);
        }
        rewind($fh);
        $csv = stream_get_contents($fh);
        fclose($fh);
        return is_string($csv) ? $csv : '';
    }

    /**
     * @return array<string,list<string>>
     */
    public function rolePermissionMatrix(): array
    {
        $sql = 'SELECT r.code AS role_code, p.code AS perm_code
                FROM role_permissions rp
                INNER JOIN roles r ON r.id = rp.role_id
                INNER JOIN permissions p ON p.id = rp.permission_id
                ORDER BY r.code, p.code';
        $rows = $this->pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
        $out = [];
        foreach ($rows as $r) {
            $role = (string) ($r['role_code'] ?? '');
            $perm = (string) ($r['perm_code'] ?? '');
            if ($role === '' || $perm === '') {
                continue;
            }
            if (!isset($out[$role])) {
                $out[$role] = [];
            }
            $out[$role][] = $perm;
        }
        return $out;
    }

    public function updateReportStatus(int $reportId, string $newStatus, int $operatorId): array
    {
        $allowed = ['pending', 'verified', 'in_progress', 'resolved', 'rejected'];
        if (!in_array($newStatus, $allowed, true)) {
            Response::error('Invalid status', 422, 'VALIDATION');
        }
        $st = $this->pdo->prepare('SELECT id, status, verified_at, resolved_at, verified_by_user_id, created_by_user_id, title FROM incident_reports WHERE id = ? AND deleted_at IS NULL');
        $st->execute([$reportId]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            Response::error('Report not found', 404, 'NOT_FOUND');
        }
        $old = (string) $row['status'];
        $this->assertValidReportTransition($old, $newStatus);
        $now = date('Y-m-d H:i:s');
        $verifiedAt = $row['verified_at'];
        $resolvedAt = $row['resolved_at'];
        $verifyStatuses = ['verified', 'in_progress', 'resolved'];

        $wantsVerified = in_array($newStatus, $verifyStatuses, true);
        $wantsResolved = $newStatus === 'resolved';

        $verifiedBy = $row['verified_by_user_id'];
        if ($wantsVerified) {
            $verifiedAt = $verifiedAt ?? $now;
            if ($verifiedBy === null || (int) $verifiedBy === 0) {
                $verifiedBy = $operatorId;
            }
        } else {
            $verifiedAt = null;
            $verifiedBy = null;
        }

        if ($wantsResolved) {
            $resolvedAt = $resolvedAt ?? $now;
        } else {
            $resolvedAt = null;
        }
        $this->pdo->beginTransaction();
        try {
            $upd = $this->pdo->prepare(
                'UPDATE incident_reports SET status = ?, verified_by_user_id = ?, verified_at = ?, resolved_at = ? WHERE id = ?'
            );
            $upd->execute([$newStatus, $verifiedBy, $verifiedAt, $resolvedAt, $reportId]);
            $note = $this->pdo->prepare(
                'INSERT INTO incident_report_updates (report_id, user_id, note, status_old, status_new) VALUES (?,?,?,?,?)'
            );
            $note->execute([$reportId, $operatorId, 'Status changed', $old, $newStatus]);
            $creatorId = isset($row['created_by_user_id']) ? (int) $row['created_by_user_id'] : 0;
            if ($creatorId > 0) {
                $this->notifyUser(
                    $creatorId,
                    'Your incident report was updated',
                    ((string) ($row['title'] ?? 'Incident')) . ': ' . $old . ' -> ' . $newStatus,
                    'info',
                    'incident_report',
                    $reportId
                );
            }
            if ($old !== $newStatus) {
                $statusTitle = 'Incident status changed';
                $statusBody = 'Incident #' . $reportId . ' (' . (string) ($row['title'] ?? 'Incident') . ') changed from ' . $old . ' to ' . $newStatus . '.';
                $this->notifyRoleOnce('medical', $statusTitle, $statusBody, 'info', 'incident_report_status_' . $newStatus, $reportId);
                $this->notifyRoleOnce('operator', $statusTitle, $statusBody, 'info', 'incident_report_status_' . $newStatus, $reportId);
            }
            $this->audit($operatorId, 'incident_report_status', 'incident_report', $reportId);
            $this->pdo->commit();
        } catch (PDOException $e) {
            $this->pdo->rollBack();
            throw $e;
        }
        return ['ok' => true];
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listNotificationsForRole(string $roleCode, int $limit = 30): array
    {
        // Backward-compatible role listing. Prefer listNotificationsForActor()
        // whenever a concrete authenticated user is available, because role-wide
        // read state must be tracked per user.
        $limit = max(1, min(200, $limit));
        $st = $this->pdo->prepare(
            'SELECT id, title, body, severity, entity_type, entity_id, is_read, created_at
             FROM system_notifications
             WHERE recipient_role = ?
             ORDER BY created_at DESC
             LIMIT ?'
        );
        $st->bindValue(1, $roleCode, PDO::PARAM_STR);
        $st->bindValue(2, $limit, PDO::PARAM_INT);
        $st->execute();
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listNotificationsForUser(int $userId, int $limit = 30): array
    {
        $limit = max(1, min(200, $limit));
        $st = $this->pdo->prepare(
            'SELECT sn.id, sn.title, sn.body, sn.severity, sn.entity_type, sn.entity_id,
                    CASE WHEN nr.notification_id IS NOT NULL OR sn.is_read = 1 THEN 1 ELSE 0 END AS is_read,
                    sn.created_at, nr.read_at
             FROM system_notifications sn
             LEFT JOIN notification_reads nr ON nr.notification_id = sn.id AND nr.user_id = ?
             WHERE sn.recipient_user_id = ?
             ORDER BY sn.created_at DESC
             LIMIT ?'
        );
        $st->bindValue(1, $userId, PDO::PARAM_INT);
        $st->bindValue(2, $userId, PDO::PARAM_INT);
        $st->bindValue(3, $limit, PDO::PARAM_INT);
        $st->execute();
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Notifications visible to an authenticated user.
     * Includes:
     * - user-targeted notifications (recipient_user_id = actor)
     * - role-targeted notifications (recipient_role = actor role_code)
     *
     * Read state is calculated per authenticated user through notification_reads.
     * This keeps role-wide notifications independent for each medical/admin/operator user.
     *
     * @return list<array<string,mixed>>
     */
    public function listNotificationsForActor(int $userId, string $roleCode, int $limit = 30): array
    {
        $limit = max(1, min(200, $limit));
        $st = $this->pdo->prepare(
            'SELECT sn.id, sn.title, sn.body, sn.severity, sn.entity_type, sn.entity_id,
                    CASE
                        WHEN nr.notification_id IS NOT NULL THEN 1
                        WHEN sn.recipient_user_id = ? AND sn.is_read = 1 THEN 1
                        ELSE 0
                    END AS is_read,
                    sn.created_at, nr.read_at
             FROM system_notifications sn
             LEFT JOIN notification_reads nr ON nr.notification_id = sn.id AND nr.user_id = ?
             WHERE (sn.recipient_user_id = ? OR sn.recipient_role = ?)
             ORDER BY sn.created_at DESC
             LIMIT ?'
        );
        $st->bindValue(1, $userId, PDO::PARAM_INT);
        $st->bindValue(2, $userId, PDO::PARAM_INT);
        $st->bindValue(3, $userId, PDO::PARAM_INT);
        $st->bindValue(4, $roleCode, PDO::PARAM_STR);
        $st->bindValue(5, $limit, PDO::PARAM_INT);
        $st->execute();
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    public function markNotificationRead(int $id, ?string $roleCode, ?int $userId): array
    {
        if ($id <= 0 || ($roleCode === null && $userId === null)) {
            Response::error('Forbidden', 403, 'FORBIDDEN');
        }

        if ($userId !== null) {
            $roleCode = $roleCode ?? '';
            $st = $this->pdo->prepare(
                'SELECT id, recipient_user_id
                 FROM system_notifications
                 WHERE id = ? AND (recipient_user_id = ? OR recipient_role = ?)
                 LIMIT 1'
            );
            $st->execute([$id, $userId, $roleCode]);
            $row = $st->fetch(PDO::FETCH_ASSOC);
            if (!$row) {
                Response::error('Notification not found', 404, 'NOT_FOUND');
            }

            $ins = $this->pdo->prepare(
                'INSERT INTO notification_reads (notification_id, user_id, read_at)
                 VALUES (?, ?, NOW())
                 ON DUPLICATE KEY UPDATE read_at = VALUES(read_at)'
            );
            $ins->execute([$id, $userId]);

            if (isset($row['recipient_user_id']) && (int) $row['recipient_user_id'] === (int) $userId) {
                $upd = $this->pdo->prepare('UPDATE system_notifications SET is_read = 1, read_at = NOW() WHERE id = ? AND recipient_user_id = ?');
                $upd->execute([$id, $userId]);
            }

            return ['ok' => true];
        }

        // Legacy fallback for code paths without a concrete actor.
        $st = $this->pdo->prepare(
            'UPDATE system_notifications SET is_read = 1, read_at = NOW()
             WHERE id = ? AND recipient_role = ?'
        );
        $st->execute([$id, $roleCode]);
        return ['ok' => true];
    }

    public function markAllNotificationsReadForActor(string $roleCode, int $userId): array
    {
        $ins = $this->pdo->prepare(
            'INSERT INTO notification_reads (notification_id, user_id, read_at)
             SELECT sn.id, ?, NOW()
             FROM system_notifications sn
             LEFT JOIN notification_reads nr ON nr.notification_id = sn.id AND nr.user_id = ?
             WHERE (sn.recipient_user_id = ? OR sn.recipient_role = ?)
               AND nr.notification_id IS NULL
             ON DUPLICATE KEY UPDATE read_at = VALUES(read_at)'
        );
        $ins->execute([(int) $userId, (int) $userId, (int) $userId, $roleCode]);

        $upd = $this->pdo->prepare(
            'UPDATE system_notifications
             SET is_read = 1, read_at = NOW()
             WHERE recipient_user_id = ? AND is_read = 0'
        );
        $upd->execute([(int) $userId]);

        return ['ok' => true];
    }

    public function markAllNotificationsRead(?string $roleCode, ?int $userId): array
    {
        if ($roleCode === null && $userId === null) {
            Response::error('Forbidden', 403, 'FORBIDDEN');
        }
        if ($userId !== null) {
            return $this->markAllNotificationsReadForActor((string) ($roleCode ?? ''), (int) $userId);
        }

        // Legacy fallback for non-actor flows only.
        $st = $this->pdo->prepare(
            'UPDATE system_notifications SET is_read = 1, read_at = NOW()
             WHERE recipient_role = ? AND is_read = 0'
        );
        $st->execute([$roleCode]);
        return ['ok' => true];
    }

    public function unreadNotificationCount(?string $roleCode, ?int $userId): int
    {
        if ($roleCode === null && $userId === null) {
            return 0;
        }
        if ($userId !== null) {
            return $this->unreadNotificationCountForActor((string) ($roleCode ?? ''), (int) $userId);
        }
        $st = $this->pdo->prepare(
            'SELECT COUNT(*) FROM system_notifications WHERE recipient_role = ? AND is_read = 0'
        );
        $st->execute([$roleCode]);
        return (int) $st->fetchColumn();
    }

    public function unreadNotificationCountForActor(string $roleCode, int $userId): int
    {
        $st = $this->pdo->prepare(
            'SELECT COUNT(*)
             FROM system_notifications sn
             LEFT JOIN notification_reads nr ON nr.notification_id = sn.id AND nr.user_id = ?
             WHERE (sn.recipient_user_id = ? OR sn.recipient_role = ?)
               AND nr.notification_id IS NULL
               AND NOT (sn.recipient_user_id = ? AND sn.is_read = 1)'
        );
        $st->execute([(int) $userId, (int) $userId, $roleCode, (int) $userId]);
        return (int) $st->fetchColumn();
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listHospitalsForAdmin(): array
    {
        $sql = 'SELECT h.id, h.name_en, c.name_en AS city_name, h.phone, h.lat, h.lng, h.status
                FROM hospitals h
                INNER JOIN cities c ON c.id = h.city_id
                WHERE h.is_active = 1
                ORDER BY c.name_en, h.name_en';
        return $this->pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listSheltersForAdmin(): array
    {
        $sql = 'SELECT id, name_en, lat, lng, status, medical_available, capacity, current_occupancy
                FROM shelters WHERE is_active = 1 ORDER BY name_en';
        return $this->pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listCrisisAlertsForAdmin(): array
    {
        $sql = 'SELECT id, title_en, title_ar, body_en, severity, starts_at, ends_at
                FROM crisis_alerts ORDER BY starts_at DESC LIMIT 100';
        return $this->pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
    }

    public function createHospital(array $data, int $adminId): array
    {
        $name = isset($data['name_en']) ? trim((string) $data['name_en']) : (isset($data['name']) ? trim((string) $data['name']) : '');
        $cityId = isset($data['city_id']) ? (int) $data['city_id'] : 0;
        if ($cityId === 0 && !empty($data['city'])) {
            $cityId = $this->cityIdByNameEn(trim((string) $data['city']));
        }
        $phone = isset($data['phone']) ? trim((string) $data['phone']) : '';
        $lat = isset($data['lat']) ? (float) $data['lat'] : 0.0;
        $lng = isset($data['lng']) ? (float) $data['lng'] : 0.0;
        $status = isset($data['status']) ? trim((string) $data['status']) : 'available';
        if ($lat === 0.0 || $lng === 0.0) {
            if ($cityId > 0) {
                $coords = $this->cityCoords($cityId);
                if ($coords !== null) {
                    $lat = $coords['lat'];
                    $lng = $coords['lng'];
                }
            }
            if ($lat === 0.0 || $lng === 0.0) {
                $lat = 31.95;
                $lng = 35.23;
            }
        }
        if ($name === '' || $cityId === 0 || $phone === '') {
            Response::error('name, city (or city_id), and phone are required', 422, 'VALIDATION');
        }
        if (!in_array($status, self::HOSPITAL_STATUSES, true)) {
            Response::error('Invalid hospital status', 422, 'VALIDATION');
        }
        $ins = $this->pdo->prepare(
            'INSERT INTO hospitals (city_id, name_en, phone, lat, lng, status, is_active) VALUES (?,?,?,?,?,?,1)'
        );
        $ins->execute([$cityId, $name, $phone, $lat, $lng, $status]);
        $id = (int) $this->pdo->lastInsertId();
        $this->audit($adminId, 'hospital_create', 'hospital', $id);
        return ['id' => $id];
    }

    /**
     * @param array<string,mixed> $data
     */
    public function updateHospital(int $id, array $data, int $adminId): array
    {
        $currentStmt = $this->pdo->prepare('SELECT id, status FROM hospitals WHERE id = ? LIMIT 1');
        $currentStmt->execute([$id]);
        $current = $currentStmt->fetch(PDO::FETCH_ASSOC);
        if (!$current) {
            Response::error('Hospital not found', 404, 'NOT_FOUND');
        }

        if (array_key_exists('lat', $data) && ((float) $data['lat'] < -90.0 || (float) $data['lat'] > 90.0)) {
            Response::error('Invalid latitude', 422, 'VALIDATION');
        }
        if (array_key_exists('lng', $data) && ((float) $data['lng'] < -180.0 || (float) $data['lng'] > 180.0)) {
            Response::error('Invalid longitude', 422, 'VALIDATION');
        }
        if (array_key_exists('status', $data)) {
            $data['status'] = strtolower(trim((string) $data['status']));
            if (!in_array((string) $data['status'], self::HOSPITAL_STATUSES, true)) {
                Response::error('Invalid hospital status', 422, 'VALIDATION');
            }
        }
        if (array_key_exists('city', $data) && !array_key_exists('city_id', $data)) {
            $cityId = $this->cityIdByNameEn(trim((string) $data['city']));
            if ($cityId === 0) {
                Response::error('Invalid hospital city', 422, 'VALIDATION');
            }
            $data['city_id'] = $cityId;
        }
        if (array_key_exists('city_id', $data) && (int) $data['city_id'] <= 0) {
            Response::error('Invalid hospital city', 422, 'VALIDATION');
        }

        $sets = [];
        $params = [];
        foreach (['city_id', 'name_en', 'name_ar', 'phone', 'lat', 'lng', 'status', 'capacity_beds'] as $k) {
            if (array_key_exists($k, $data)) {
                $sets[] = $k . ' = ?';
                $params[] = $data[$k];
            }
        }
        if ($sets === []) {
            return ['ok' => true];
        }

        $this->pdo->beginTransaction();
        try {
            $params[] = $id;
            $sql = 'UPDATE hospitals SET ' . implode(', ', $sets) . ' WHERE id = ?';
            $this->pdo->prepare($sql)->execute($params);

            if (array_key_exists('status', $data) && (string) $current['status'] !== (string) $data['status']) {
                $log = $this->pdo->prepare(
                    'INSERT INTO hospital_status_log (hospital_id, status_old, status_new, changed_by) VALUES (?,?,?,?)'
                );
                $log->execute([$id, (string) $current['status'], (string) $data['status'], $adminId]);
            }

            $this->audit($adminId, 'hospital_update', 'hospital', $id);
            $this->pdo->commit();
        } catch (Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }

        return ['ok' => true];
    }

    public function archiveHospital(int $id, int $adminId): array
    {
        $currentStmt = $this->pdo->prepare('SELECT id FROM hospitals WHERE id = ? LIMIT 1');
        $currentStmt->execute([$id]);
        if (!$currentStmt->fetchColumn()) {
            Response::error('Hospital not found', 404, 'NOT_FOUND');
        }

        $st = $this->pdo->prepare('DELETE FROM hospitals WHERE id = ?');
        $st->execute([$id]);
        $this->audit($adminId, 'hospital_delete', 'hospital', $id);
        return ['ok' => $st->rowCount() > 0];
    }

    /**
     * @param array<string,mixed> $data
     */
    public function createShelter(array $data, int $adminId): array
    {
        $name = isset($data['name_en']) ? trim((string) $data['name_en']) : (isset($data['name']) ? trim((string) $data['name']) : '');
        $lat = isset($data['lat']) ? (float) $data['lat'] : 0;
        $lng = isset($data['lng']) ? (float) $data['lng'] : 0;
        $status = isset($data['status']) ? trim((string) $data['status']) : 'open';
        $medical = !empty($data['medical_available']) || !empty($data['medical']);
        $cap = isset($data['capacity']) ? (int) $data['capacity'] : null;
        $occ = isset($data['current_occupancy']) ? (int) $data['current_occupancy'] : 0;
        if (!in_array($status, self::SHELTER_STATUSES, true)) {
            Response::error('Invalid shelter status', 422, 'VALIDATION');
        }
        if ($name === '') {
            Response::error('name is required', 422, 'VALIDATION');
        }
        if ($lat < -90.0 || $lat > 90.0) {
            Response::error('Invalid latitude', 422, 'VALIDATION');
        }
        if ($lng < -180.0 || $lng > 180.0) {
            Response::error('Invalid longitude', 422, 'VALIDATION');
        }
        if ($cap !== null && $cap < 0) {
            Response::error('capacity must be >= 0', 422, 'VALIDATION');
        }
        if ($occ < 0) {
            Response::error('current_occupancy must be >= 0', 422, 'VALIDATION');
        }
        if ($cap !== null && $occ > $cap) {
            Response::error('current_occupancy cannot exceed capacity', 422, 'VALIDATION');
        }
        if ($lat === 0.0 && $lng === 0.0) {
            $lat = 31.95;
            $lng = 35.23;
        }
        $ins = $this->pdo->prepare(
            'INSERT INTO shelters (name_en, lat, lng, status, medical_available, capacity, current_occupancy, is_active)
             VALUES (?,?,?,?,?,?,?,1)'
        );
        $ins->execute([$name, $lat, $lng, $status, $medical ? 1 : 0, $cap, $occ]);
        $id = (int) $this->pdo->lastInsertId();
        $this->audit($adminId, 'shelter_create', 'shelter', $id);
        return ['id' => $id];
    }

    /**
     * @param array<string,mixed> $data
     */
    public function updateShelter(int $id, array $data, int $adminId): array
    {
        if (array_key_exists('lat', $data) && ((float) $data['lat'] < -90.0 || (float) $data['lat'] > 90.0)) {
            Response::error('Invalid latitude', 422, 'VALIDATION');
        }
        if (array_key_exists('lng', $data) && ((float) $data['lng'] < -180.0 || (float) $data['lng'] > 180.0)) {
            Response::error('Invalid longitude', 422, 'VALIDATION');
        }
        if (array_key_exists('status', $data) && !in_array((string) $data['status'], self::SHELTER_STATUSES, true)) {
            Response::error('Invalid shelter status', 422, 'VALIDATION');
        }
        if (array_key_exists('capacity', $data) && (int) $data['capacity'] < 0) {
            Response::error('capacity must be >= 0', 422, 'VALIDATION');
        }
        if (array_key_exists('current_occupancy', $data) && (int) $data['current_occupancy'] < 0) {
            Response::error('current_occupancy must be >= 0', 422, 'VALIDATION');
        }
        if (array_key_exists('capacity', $data) || array_key_exists('current_occupancy', $data)) {
            $st = $this->pdo->prepare('SELECT capacity, current_occupancy FROM shelters WHERE id = ? LIMIT 1');
            $st->execute([$id]);
            $current = $st->fetch(PDO::FETCH_ASSOC);
            if (!$current) {
                Response::error('Shelter not found', 404, 'NOT_FOUND');
            }
            $rawCap = array_key_exists('capacity', $data) ? $data['capacity'] : ($current['capacity'] ?? null);
            $newCap = ($rawCap === null || $rawCap === '') ? null : (int) $rawCap;
            $newOcc = array_key_exists('current_occupancy', $data)
                ? (int) $data['current_occupancy']
                : (int) ($current['current_occupancy'] ?? 0);
            if ($newCap !== null && $newOcc > $newCap) {
                Response::error('current_occupancy cannot exceed capacity', 422, 'VALIDATION');
            }
        }
        $map = [
            'name_en' => 'name_en',
            'lat' => 'lat',
            'lng' => 'lng',
            'status' => 'status',
            'medical_available' => 'medical_available',
            'capacity' => 'capacity',
            'current_occupancy' => 'current_occupancy',
        ];
        $sets = [];
        $params = [];
        foreach ($map as $k => $col) {
            if (array_key_exists($k, $data)) {
                $sets[] = $col . ' = ?';
                $params[] = $data[$k];
            }
        }
        if ($sets === []) {
            return ['ok' => true];
        }
        $params[] = $id;
        $sql = 'UPDATE shelters SET ' . implode(', ', $sets) . ' WHERE id = ?';
        $this->pdo->prepare($sql)->execute($params);
        $this->audit($adminId, 'shelter_update', 'shelter', $id);
        return ['ok' => true];
    }

    public function archiveShelter(int $id, int $adminId): array
    {
        $currentStmt = $this->pdo->prepare('SELECT id FROM shelters WHERE id = ? LIMIT 1');
        $currentStmt->execute([$id]);
        if (!$currentStmt->fetchColumn()) {
            Response::error('Shelter not found', 404, 'NOT_FOUND');
        }

        $st = $this->pdo->prepare('DELETE FROM shelters WHERE id = ?');
        $st->execute([$id]);
        $this->audit($adminId, 'shelter_delete', 'shelter', $id);
        return ['ok' => $st->rowCount() > 0];
    }

    /**
     * @param array<string,mixed> $data
     */
    public function createCrisisAlert(array $data, int $adminId): array
    {
        $titleEn = isset($data['title_en']) ? trim((string) $data['title_en']) : '';
        $sev = isset($data['severity']) ? trim((string) $data['severity']) : 'info';
        if ($titleEn === '') {
            Response::error('title_en required', 422, 'VALIDATION');
        }
        if (!in_array($sev, ['info', 'warning', 'critical'], true)) {
            Response::error('Invalid severity', 422, 'VALIDATION');
        }
        $startsAt = isset($data['starts_at']) ? (string) $data['starts_at'] : date('Y-m-d H:i:s');
        $endsAt = isset($data['ends_at']) ? (string) $data['ends_at'] : null;
        if ($endsAt !== null && strtotime($endsAt) <= strtotime($startsAt)) {
            Response::error('ends_at must be after starts_at', 422, 'VALIDATION');
        }
        $ins = $this->pdo->prepare(
            'INSERT INTO crisis_alerts (title_en, title_ar, body_en, body_ar, severity, starts_at, ends_at, created_by)
             VALUES (?,?,?,?,?,?,?,?)'
        );
        $ins->execute([
            $titleEn,
            $data['title_ar'] ?? null,
            $data['body_en'] ?? null,
            $data['body_ar'] ?? null,
            $sev,
            $startsAt,
            $endsAt,
            $adminId,
        ]);
        $id = (int) $this->pdo->lastInsertId();
        $this->audit($adminId, 'crisis_alert_create', 'crisis_alert', $id);
        $this->dispatchCrisisAlertNotifications(
            $id,
            $titleEn,
            (string) ($data['body_en'] ?? ''),
            $sev,
            $startsAt,
            $endsAt
        );
        return ['id' => $id];
    }

    public function updateCrisisAlert(int $id, array $data, int $adminId): array
    {
        $sets = [];
        $params = [];
        foreach (['title_en', 'title_ar', 'body_en', 'body_ar', 'starts_at', 'ends_at'] as $k) {
            if (array_key_exists($k, $data)) {
                $sets[] = $k . ' = ?';
                $params[] = $data[$k];
            }
        }
        if (array_key_exists('severity', $data)) {
            $severity = (string) $data['severity'];
            if (!in_array($severity, ['info', 'warning', 'critical'], true)) {
                Response::error('Invalid severity', 422, 'VALIDATION');
            }
            $sets[] = 'severity = ?';
            $params[] = $severity;
        }
        if ($sets === []) {
            return ['ok' => true];
        }
        $params[] = $id;
        $this->pdo->prepare('UPDATE crisis_alerts SET ' . implode(', ', $sets) . ' WHERE id = ?')->execute($params);
        $this->audit($adminId, 'crisis_alert_update', 'crisis_alert', $id);
        $st = $this->pdo->prepare('SELECT title_en, body_en, severity, starts_at, ends_at FROM crisis_alerts WHERE id = ? LIMIT 1');
        $st->execute([$id]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            $this->dispatchCrisisAlertNotifications(
                $id,
                (string) ($row['title_en'] ?? 'Crisis alert'),
                (string) ($row['body_en'] ?? ''),
                (string) ($row['severity'] ?? 'info'),
                (string) ($row['starts_at'] ?? date('Y-m-d H:i:s')),
                isset($row['ends_at']) ? (string) $row['ends_at'] : null,
                'crisis_alert_update',
                'Crisis alert updated: '
            );
        }
        return ['ok' => true];
    }

    public function deleteCrisisAlert(int $id, int $adminId): array
    {
        $st = $this->pdo->prepare('DELETE FROM crisis_alerts WHERE id = ?');
        $st->execute([$id]);
        $this->audit($adminId, 'crisis_alert_delete', 'crisis_alert', $id);
        return ['ok' => $st->rowCount() > 0];
    }

    /**
     * @param array<string,string> $settings key => value_text
     */
    public function updateAppSettings(array $settings, int $adminId): array
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO app_settings (setting_key, value_text) VALUES (?,?)
             ON DUPLICATE KEY UPDATE value_text = VALUES(value_text), updated_at = NOW()'
        );
        foreach ($settings as $k => $v) {
            $stmt->execute([$k, (string) $v]);
        }
        $this->audit($adminId, 'app_settings_update', 'app_settings', null);
        return ['ok' => true];
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listCities(): array
    {
        return $this->pdo->query(
            'SELECT c.id, c.code, c.name_en, c.name_ar, r.code AS region_code FROM cities c INNER JOIN regions r ON r.id = c.region_id WHERE c.is_active = 1 ORDER BY c.name_en'
        )->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listContactSubmissions(int $limit = 100, int $offset = 0): array
    {
        $limit = max(1, min(500, $limit));
        $offset = max(0, $offset);
        $st = $this->pdo->prepare(
            'SELECT id, name, email, subject, message, status, replied_at, created_at
             FROM contact_submissions
             ORDER BY created_at DESC
             LIMIT ? OFFSET ?'
        );
        $st->bindValue(1, $limit, PDO::PARAM_INT);
        $st->bindValue(2, $offset, PDO::PARAM_INT);
        $st->execute();
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listNewsletterSubscribers(int $limit = 100, int $offset = 0): array
    {
        $limit = max(1, min(500, $limit));
        $offset = max(0, $offset);
        $st = $this->pdo->prepare(
            'SELECT id, email, subscribed_at, unsubscribed_at, is_active
             FROM newsletter_subscribers
             ORDER BY subscribed_at DESC
             LIMIT ? OFFSET ?'
        );
        $st->bindValue(1, $limit, PDO::PARAM_INT);
        $st->bindValue(2, $offset, PDO::PARAM_INT);
        $st->execute();
        return $st->fetchAll(PDO::FETCH_ASSOC);
    }

    public function exportUsersCsv(): string
    {
        // Avoid export truncation due to listUsers() caps.
        $rows = $this->pdo->query(
            'SELECT u.id, u.email, u.full_name_en, u.is_active, u.last_login_at, r.code AS role_code
             FROM users u
             INNER JOIN roles r ON r.id = u.role_id
             WHERE u.deleted_at IS NULL
             ORDER BY u.id DESC'
        )->fetchAll(PDO::FETCH_ASSOC);
        $fh = fopen('php://temp', 'r+');
        if ($fh === false) {
            return "id,name,email,role,status,last_login\n";
        }
        fputcsv($fh, ['id', 'name', 'email', 'role', 'status', 'last_login']);
        foreach ($rows as $u) {
            fputcsv($fh, [
                $this->sanitizeCsvValue($u['id'] ?? ''),
                $this->sanitizeCsvValue($u['full_name_en'] ?? ''),
                $this->sanitizeCsvValue($u['email'] ?? ''),
                $this->sanitizeCsvValue($u['role_code'] ?? ''),
                $this->sanitizeCsvValue(!empty($u['is_active']) ? 'active' : 'inactive'),
                $this->sanitizeCsvValue($u['last_login_at'] ?? ''),
            ]);
        }
        rewind($fh);
        $csv = stream_get_contents($fh);
        fclose($fh);
        return is_string($csv) ? $csv : '';
    }

    public function exportReportsCsv(): string
    {
        // Avoid export truncation due to listIncidentReports() caps.
        $rows = $this->pdo->query(
            'SELECT ir.id, ir.title, ir.location_text, ir.status, ir.priority, ir.source, ir.created_at,
                     it.code AS type_code
             FROM incident_reports ir
             INNER JOIN incident_types it ON it.id = ir.incident_type_id
             WHERE ir.deleted_at IS NULL
             ORDER BY ir.created_at DESC'
        )->fetchAll(PDO::FETCH_ASSOC);
        $fh = fopen('php://temp', 'r+');
        if ($fh === false) {
            return "id,title,type,status,location,created_at,source\n";
        }
        fputcsv($fh, ['id', 'title', 'type', 'status', 'location', 'created_at', 'source']);
        foreach ($rows as $r) {
            fputcsv($fh, [
                $this->sanitizeCsvValue($r['id'] ?? ''),
                $this->sanitizeCsvValue($r['title'] ?? ''),
                $this->sanitizeCsvValue($r['type_code'] ?? ''),
                $this->sanitizeCsvValue($r['status'] ?? ''),
                $this->sanitizeCsvValue($r['location_text'] ?? ''),
                $this->sanitizeCsvValue($r['created_at'] ?? ''),
                $this->sanitizeCsvValue($r['source'] ?? ''),
            ]);
        }
        rewind($fh);
        $csv = stream_get_contents($fh);
        fclose($fh);
        return is_string($csv) ? $csv : '';
    }

    public function exportHospitalsCsv(): string
    {
        $rows = $this->pdo->query(
            'SELECT h.id, h.name_en, c.name_en AS city_name, h.phone, h.status, h.capacity_beds, h.lat, h.lng
             FROM hospitals h
             INNER JOIN cities c ON c.id = h.city_id
             WHERE h.is_active = 1
             ORDER BY c.name_en, h.name_en'
        )->fetchAll(PDO::FETCH_ASSOC);
        $fh = fopen('php://temp', 'r+');
        if ($fh === false) {
            return "id,name,city,phone,status,capacity_beds,lat,lng\n";
        }
        fputcsv($fh, ['id', 'name', 'city', 'phone', 'status', 'capacity_beds', 'lat', 'lng']);
        foreach ($rows as $h) {
            fputcsv($fh, [
                $this->sanitizeCsvValue($h['id'] ?? ''),
                $this->sanitizeCsvValue($h['name_en'] ?? ''),
                $this->sanitizeCsvValue($h['city_name'] ?? ''),
                $this->sanitizeCsvValue($h['phone'] ?? ''),
                $this->sanitizeCsvValue($h['status'] ?? ''),
                $this->sanitizeCsvValue($h['capacity_beds'] ?? ''),
                $this->sanitizeCsvValue($h['lat'] ?? ''),
                $this->sanitizeCsvValue($h['lng'] ?? ''),
            ]);
        }
        rewind($fh);
        $csv = stream_get_contents($fh);
        fclose($fh);
        return is_string($csv) ? $csv : '';
    }

    public function exportSheltersCsv(): string
    {
        $rows = $this->pdo->query(
            'SELECT id, name_en, status, medical_available, capacity, current_occupancy, lat, lng
             FROM shelters
             WHERE is_active = 1
             ORDER BY name_en'
        )->fetchAll(PDO::FETCH_ASSOC);
        $fh = fopen('php://temp', 'r+');
        if ($fh === false) {
            return "id,name,status,medical_available,capacity,current_occupancy,lat,lng\n";
        }
        fputcsv($fh, ['id', 'name', 'status', 'medical_available', 'capacity', 'current_occupancy', 'lat', 'lng']);
        foreach ($rows as $s) {
            fputcsv($fh, [
                $this->sanitizeCsvValue($s['id'] ?? ''),
                $this->sanitizeCsvValue($s['name_en'] ?? ''),
                $this->sanitizeCsvValue($s['status'] ?? ''),
                $this->sanitizeCsvValue(!empty($s['medical_available']) ? 'yes' : 'no'),
                $this->sanitizeCsvValue($s['capacity'] ?? ''),
                $this->sanitizeCsvValue($s['current_occupancy'] ?? ''),
                $this->sanitizeCsvValue($s['lat'] ?? ''),
                $this->sanitizeCsvValue($s['lng'] ?? ''),
            ]);
        }
        rewind($fh);
        $csv = stream_get_contents($fh);
        fclose($fh);
        return is_string($csv) ? $csv : '';
    }

    private function cityIdByNameEn(string $name): int
    {
        $st = $this->pdo->prepare('SELECT id FROM cities WHERE name_en = ? AND is_active = 1 LIMIT 1');
        $st->execute([$name]);
        $r = $st->fetch(PDO::FETCH_ASSOC);
        return $r ? (int) $r['id'] : 0;
    }

    /**
     * @return array{lat: float, lng: float}|null
     */
    private function cityCoords(int $cityId): ?array
    {
        $st = $this->pdo->prepare('SELECT lat, lng FROM cities WHERE id = ? LIMIT 1');
        $st->execute([$cityId]);
        $r = $st->fetch(PDO::FETCH_ASSOC);
        if (!$r || $r['lat'] === null || $r['lng'] === null) {
            return null;
        }
        return ['lat' => (float) $r['lat'], 'lng' => (float) $r['lng']];
    }

    private function roleIdByCode(string $code): ?int
    {
        $st = $this->pdo->prepare('SELECT id FROM roles WHERE code = ? LIMIT 1');
        $st->execute([$code]);
        $r = $st->fetch(PDO::FETCH_ASSOC);
        return $r ? (int) $r['id'] : null;
    }

    private function audit(int $userId, string $action, string $entityType, ?int $entityId): void
    {
        try {
            $ins = $this->pdo->prepare(
                'INSERT INTO audit_log (user_id, action, entity_type, entity_id, ip_address, user_agent) VALUES (?,?,?,?,?,?)'
            );
            $ins->execute([$userId, $action, $entityType, $entityId, Request::clientIp(), Request::userAgent()]);
        } catch (PDOException $e) {
            error_log('AdminService::audit failed: ' . $e->getMessage());
        }
    }

    private function notifyUser(
        int $userId,
        string $title,
        ?string $body,
        string $severity,
        string $entityType,
        int $entityId
    ): void {
        try {
            $ins = $this->pdo->prepare(
                'INSERT INTO system_notifications (recipient_user_id, title, body, severity, entity_type, entity_id)
                 VALUES (?,?,?,?,?,?)'
            );
            $ins->execute([$userId, $title, $body, $severity, $entityType, $entityId]);
        } catch (PDOException $e) {
            error_log('AdminService::notifyUser failed: ' . $e->getMessage());
        }
    }

    private function generateSlaNotifications(): void
    {
        $st = $this->pdo->prepare(
            'SELECT id, title
             FROM incident_reports
             WHERE deleted_at IS NULL
               AND status IN (\'pending\',\'verified\',\'in_progress\')
               AND created_at <= DATE_SUB(NOW(), INTERVAL 2 HOUR)
             ORDER BY created_at ASC
             LIMIT 50'
        );
        $st->execute();
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as $r) {
            $reportId = (int) ($r['id'] ?? 0);
            if ($reportId <= 0) {
                continue;
            }
            $title = 'SLA Warning: Delayed incident report';
            $body = 'Report #' . $reportId . ' (' . (string) ($r['title'] ?? 'Incident') . ') is still open after 2 hours.';
            $this->notifyRoleOnce('admin', $title, $body, 'warning', 'incident_report_sla', $reportId);
            $this->notifyRoleOnce('operator', $title, $body, 'warning', 'incident_report_sla', $reportId);
            $this->notifyRoleOnce('medical', $title, $body, 'warning', 'incident_report_sla', $reportId);
        }
    }

    private function notifyRoleOnce(
        string $roleCode,
        string $title,
        string $body,
        string $severity,
        string $entityType,
        int $entityId
    ): void {
        try {
            $check = $this->pdo->prepare(
                'SELECT id FROM system_notifications
                 WHERE recipient_role = ? AND entity_type = ? AND entity_id = ?
                 LIMIT 1'
            );
            $check->execute([$roleCode, $entityType, $entityId]);
            if ($check->fetch(PDO::FETCH_ASSOC)) {
                return;
            }
            $ins = $this->pdo->prepare(
                'INSERT INTO system_notifications (recipient_role, title, body, severity, entity_type, entity_id)
                 VALUES (?,?,?,?,?,?)'
            );
            $ins->execute([$roleCode, $title, $body, $severity, $entityType, $entityId]);
        } catch (PDOException $e) {
            error_log('AdminService::notifyRoleOnce failed: ' . $e->getMessage());
        }
    }

    private function dispatchCrisisAlertNotifications(
        int $alertId,
        string $title,
        string $body,
        string $severity,
        string $startsAt,
        ?string $endsAt,
        string $entityType = 'crisis_alert',
        string $titlePrefix = 'Crisis alert: '
    ): void {
        $sev = strtolower(trim($severity));
        if (!in_array($sev, ['info', 'warning', 'critical'], true)) {
            $sev = 'info';
        }

        // Only notify when alert is currently active, to avoid noisy future alerts.
        $nowTs = time();
        $startTs = strtotime($startsAt);
        if ($startTs === false || $startTs > $nowTs) {
            return;
        }
        if ($endsAt !== null && $endsAt !== '') {
            $endTs = strtotime($endsAt);
            if ($endTs !== false && $endTs < $nowTs) {
                return;
            }
        }

        $notifTitle = $titlePrefix . ($title !== '' ? $title : 'Important update');
        $notifBody = trim($body);
        if ($notifBody === '') {
            $notifBody = 'A new important alert has been published by administrators.';
        }

        // Enterprise-style role fanout:
        // - citizen: all end-users
        // - medical/operator: emergency response teams
        // - admin: operational visibility for control room
        $recipientRoles = ['citizen', 'medical', 'operator', 'admin'];
        foreach ($recipientRoles as $roleCode) {
            $this->notifyRoleOnce(
                $roleCode,
                $notifTitle,
                $notifBody,
                $sev,
                $entityType,
                $alertId
            );
        }
    }
}
