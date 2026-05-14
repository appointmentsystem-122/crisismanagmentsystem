<?php

declare(strict_types=1);

namespace CrisisControl\Services;

use CrisisControl\Http\Request;
use CrisisControl\Http\Response;
use PDO;
use PDOException;

final class AuthService
{
    public function __construct(
        private readonly PDO $pdo,
        private readonly int $sessionTtlSeconds
    ) {
    }

    /**
     * @return array<string,mixed>|null user row + role_code
     */
    public function authenticateBearer(?string $token): ?array
    {
        if ($token === null || $token === '') {
            return null;
        }
        $hash = hash('sha256', $token);
        $sql = 'SELECT u.*, r.code AS role_code
                FROM user_sessions s
                INNER JOIN users u ON u.id = s.user_id AND u.deleted_at IS NULL AND u.is_active = 1
                INNER JOIN roles r ON r.id = u.role_id
                WHERE s.token_hash = ? AND s.expires_at > NOW()
                LIMIT 1';
        $st = $this->pdo->prepare($sql);
        $st->execute([$hash]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        return $row ?: null;
    }

    /**
     * @return array<string,mixed>
     */
    public function requireAuth(): array
    {
        $user = $this->authenticateBearer(Request::bearerToken());
        if ($user === null) {
            Response::error('Unauthorized', 401, 'UNAUTHORIZED');
        }
        return $user;
    }

    /**
     * @return array<string,mixed>
     */
    public function requireRoles(array $allowedCodes): array
    {
        $user = $this->requireAuth();
        $code = (string) ($user['role_code'] ?? '');
        if (!in_array($code, $allowedCodes, true)) {
            Response::error('Forbidden', 403, 'FORBIDDEN');
        }
        return $user;
    }

    /**
     * @return array<string,mixed>
     */
    public function login(string $email, string $password): array
    {
        $email = trim(strtolower($email));
        if ($email === '' || $password === '') {
            Response::error('Email and password are required', 422, 'VALIDATION');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Invalid credentials', 401, 'AUTH_FAILED');
        }
        $sql = 'SELECT u.*, r.code AS role_code FROM users u
                INNER JOIN roles r ON r.id = u.role_id
                WHERE u.email = ? AND u.deleted_at IS NULL AND u.is_active = 1 LIMIT 1';
        $st = $this->pdo->prepare($sql);
        $st->execute([$email]);
        $user = $st->fetch(PDO::FETCH_ASSOC);
        if (!$user || empty($user['password_hash'])) {
            Response::error('Invalid credentials', 401, 'AUTH_FAILED');
        }
        if (!password_verify($password, (string) $user['password_hash'])) {
            Response::error('Invalid credentials', 401, 'AUTH_FAILED');
        }

        // Do not change a user's role during login. Roles are controlled by the database/admin tools,
        // not by email keywords. This prevents privilege escalation and incorrect dashboard redirects.

        $token = bin2hex(random_bytes(32));
        $hash = hash('sha256', $token);
        $expires = time() + $this->sessionTtlSeconds;
        $expiresSql = date('Y-m-d H:i:s', $expires);
        $ins = $this->pdo->prepare(
            'INSERT INTO user_sessions (user_id, token_hash, ip_address, user_agent, expires_at) VALUES (?,?,?,?,?)'
        );
        $ins->execute([
            (int) $user['id'],
            $hash,
            Request::clientIp(),
            Request::userAgent(),
            $expiresSql,
        ]);
        $upd = $this->pdo->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?');
        $upd->execute([(int) $user['id']]);
        $this->audit((int) $user['id'], 'login', 'user', (int) $user['id'], null, null);
        return [
            'token' => $token,
            'user' => $this->publicUser($user),
        ];
    }

    /**
     * @param array<string,mixed> $user
     * @return array<string,mixed>
     */
    public function publicUser(array $user): array
    {
        return [
            'id' => (int) $user['id'],
            'email' => $user['email'],
            'full_name' => $user['full_name_en'] ?? '',
            'full_name_en' => $user['full_name_en'] ?? '',
            'full_name_ar' => $user['full_name_ar'] ?? null,
            'phone' => $user['phone'] ?? null,
            'preferred_lang' => $user['preferred_lang'] ?? 'en',
            'preferred_theme' => $user['preferred_theme'] ?? 'light',
            'role' => $user['role_code'] ?? 'citizen',
        ];
    }

    /**
     * @param array<string,mixed> $body
     * @return array<string,mixed>
     */
    public function updateMe(int $userId, array $body): array
    {
        $fullName = isset($body['full_name']) ? trim((string) $body['full_name']) : null;
        $email = isset($body['email']) ? trim(strtolower((string) $body['email'])) : null;
        $phone = array_key_exists('phone', $body) ? trim((string) ($body['phone'] ?? '')) : null;
        $preferredLang = isset($body['preferred_lang']) ? strtolower(trim((string) $body['preferred_lang'])) : null;
        $preferredTheme = isset($body['preferred_theme']) ? strtolower(trim((string) $body['preferred_theme'])) : null;

        $sets = [];
        $params = [];

        if ($fullName !== null) {
            $fullName = substr($fullName, 0, 120);
            if ($fullName === '') {
                Response::error('full_name is required', 422, 'VALIDATION');
            }
            $sets[] = 'full_name_en = ?';
            $params[] = $fullName;
            $sets[] = 'full_name_ar = ?';
            $params[] = $fullName;
        }

        if ($email !== null) {
            if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                Response::error('Invalid email', 422, 'VALIDATION');
            }
            $sets[] = 'email = ?';
            $params[] = $email;
        }

        if ($phone !== null) {
            $phone = substr($phone, 0, 30);
            $sets[] = 'phone = ?';
            $params[] = ($phone === '' ? null : $phone);
        }

        if ($preferredLang !== null) {
            if (!in_array($preferredLang, ['en', 'ar'], true)) {
                Response::error('Invalid preferred_lang', 422, 'VALIDATION');
            }
            $sets[] = 'preferred_lang = ?';
            $params[] = $preferredLang;
        }

        if ($preferredTheme !== null) {
            if (!in_array($preferredTheme, ['light', 'dark'], true)) {
                Response::error('Invalid preferred_theme', 422, 'VALIDATION');
            }
            $sets[] = 'preferred_theme = ?';
            $params[] = $preferredTheme;
        }

        if ($sets === []) {
            return ['ok' => true];
        }

        $params[] = $userId;
        $sql = 'UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = ? AND deleted_at IS NULL';
        $st = $this->pdo->prepare($sql);
        try {
            $st->execute($params);
        } catch (PDOException $e) {
            if ((int) $e->getCode() === 23000) {
                Response::error('Email already registered', 409, 'DUPLICATE');
            }
            throw $e;
        }
        $this->audit($userId, 'user_profile_update', 'user', $userId, null, [
            'full_name' => $fullName,
            'email' => $email,
            'phone' => $phone,
            'preferred_lang' => $preferredLang,
            'preferred_theme' => $preferredTheme,
        ]);

        // Return fresh public user payload
        $u = $this->authenticateBearer(Request::bearerToken());
        if ($u) {
            return $this->publicUser($u);
        }
        return ['ok' => true];
    }

    /**
     * @return array<string,mixed>
     */
    public function register(string $fullName, string $email, string $password): array
    {
        $email = trim(strtolower($email));
        $fullName = trim($fullName);
        if ($fullName === '' || $email === '' || $password === '') {
            Response::error('Name, email and password are required', 422, 'VALIDATION');
        }
        $this->assertStrongPassword($password);
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Invalid email', 422, 'VALIDATION');
        }

        // Public registration always creates a citizen account. Admin/medical accounts must be
        // created by an administrator or the CLI setup tool, not inferred from email text.
        $roleCode = 'citizen';
        $roleId = $this->ensureRoleExists($roleCode);
        if ($roleId === null) {
            Response::error('System role not configured', 500, 'CONFIG');
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        try {
            $ins = $this->pdo->prepare(
                'INSERT INTO users (role_id, email, password_hash, full_name_en, full_name_ar, preferred_lang, preferred_theme, is_active)
                 VALUES (?,?,?,?,?,?,?,1)'
            );
            $ins->execute([
                $roleId,
                $email,
                $hash,
                $fullName,
                $fullName,
                'en',
                'light',
            ]);
            $uid = (int) $this->pdo->lastInsertId();
            $this->audit($uid, 'register', 'user', $uid, null, ['email' => $email, 'role' => $roleCode]);
        } catch (PDOException $e) {
            if ((int) $e->getCode() === 23000) {
                Response::error('Email already registered', 409, 'DUPLICATE');
            }
            throw $e;
        }
        return ['message' => 'Account created'];
    }

    private function ensureRoleExists(string $code): ?int
    {
        $code = strtolower(trim($code));
        if ($code === '') {
            return null;
        }

        $existing = $this->roleIdByCode($code);
        if ($existing !== null) {
            return $existing;
        }

        $nameEn = $code === 'medical' ? 'Medical Team' : ($code === 'admin' ? 'Administrator' : 'Citizen');
        $nameAr = $code === 'medical' ? 'فريق طبي' : ($code === 'admin' ? 'مدير النظام' : 'مواطن');
        $isSystem = ($code === 'admin' || $code === 'medical' || $code === 'citizen') ? 1 : 0;
        $desc = $code === 'medical' ? 'Medical response team' : null;

        try {
            $st = $this->pdo->prepare('INSERT INTO roles (code, name_en, name_ar, description, is_system) VALUES (?,?,?,?,?)');
            $st->execute([$code, $nameEn, $nameAr, $desc, $isSystem]);
        } catch (PDOException $e) {
            if ((int) $e->getCode() === 23000) {
                return $this->roleIdByCode($code);
            }
            throw $e;
        }

        return $this->roleIdByCode($code);
    }

    public function logout(?string $token): void
    {
        if ($token === null || $token === '') {
            Response::success(['ok' => true]);
        }
        $hash = hash('sha256', $token);
        $sql = 'DELETE FROM user_sessions WHERE token_hash = ?';
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([$hash]);
        Response::success(['ok' => true]);
    }

    /**
     * Accept reset request and return generic response to avoid account enumeration.
     *
     * @return array<string,mixed>
     */
    public function requestPasswordReset(string $email): array
    {
        $email = trim(strtolower($email));
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Valid email is required', 422, 'VALIDATION');
        }

        $this->assertPasswordResetsTableAvailable();
        $this->enforceResetRateLimit($email, Request::clientIp());
        $this->cleanupExpiredResetTokens();

        $st = $this->pdo->prepare(
            'SELECT id, email, is_active FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1'
        );
        $st->execute([$email]);
        $user = $st->fetch(PDO::FETCH_ASSOC);

        // Always return the same outward response.
        if (!$user || (int) ($user['is_active'] ?? 0) !== 1) {
            return ['message' => 'If this email exists, reset instructions were sent'];
        }

        $userId = (int) $user['id'];
        $token = strtoupper(bin2hex(random_bytes(16))); // 32 hex chars
        $tokenHash = hash('sha256', $token);
        $expiresAt = date('Y-m-d H:i:s', time() + 900); // 15 minutes

        // Revoke previously active tokens for this user.
        $revoke = $this->pdo->prepare(
            'UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL'
        );
        $revoke->execute([$userId]);

        $ins = $this->pdo->prepare(
            'INSERT INTO password_resets (user_id, email, token_hash, ip_address, user_agent, expires_at)
             VALUES (?,?,?,?,?,?)'
        );
        $ins->execute([
            $userId,
            $email,
            $tokenHash,
            Request::clientIp(),
            Request::userAgent(),
            $expiresAt,
        ]);

        $this->audit($userId, 'password_reset_requested', 'user', $userId, null, null);

        $out = [
            'message' => 'If this email exists, reset instructions were sent',
        ];
        // Keep local development practical without exposing secrets in hosted environments.
        $host = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
        if ($host === 'localhost' || str_starts_with($host, 'localhost:') || str_starts_with($host, '127.0.0.1')) {
            $out['debug_reset_token'] = $token;
            $out['expires_at'] = $expiresAt;
        }
        return $out;
    }

    /**
     * @return array<string,mixed>
     */
    public function resetPassword(string $token, string $newPassword): array
    {
        $token = strtoupper(trim($token));
        $newPassword = trim($newPassword);
        if ($token === '') {
            Response::error('Reset token is required', 422, 'VALIDATION');
        }
        $this->assertStrongPassword($newPassword);

        $this->assertPasswordResetsTableAvailable();

        $tokenHash = hash('sha256', $token);
        $st = $this->pdo->prepare(
            'SELECT pr.id, pr.user_id, pr.expires_at, u.is_active
             FROM password_resets pr
             INNER JOIN users u ON u.id = pr.user_id AND u.deleted_at IS NULL
             WHERE pr.token_hash = ? AND pr.used_at IS NULL
             LIMIT 1'
        );
        $st->execute([$tokenHash]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            Response::error('Invalid or expired reset token', 400, 'TOKEN_INVALID');
        }

        if (strtotime((string) $row['expires_at']) <= time()) {
            Response::error('Invalid or expired reset token', 400, 'TOKEN_EXPIRED');
        }
        if ((int) ($row['is_active'] ?? 0) !== 1) {
            Response::error('User is inactive', 403, 'FORBIDDEN');
        }

        $userId = (int) $row['user_id'];
        $hash = password_hash($newPassword, PASSWORD_DEFAULT);

        $this->pdo->beginTransaction();
        try {
            $updUser = $this->pdo->prepare('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?');
            $updUser->execute([$hash, $userId]);

            $updReset = $this->pdo->prepare('UPDATE password_resets SET used_at = NOW() WHERE id = ?');
            $updReset->execute([(int) $row['id']]);

            // Invalidate all existing sessions to enforce fresh login.
            $delSessions = $this->pdo->prepare('DELETE FROM user_sessions WHERE user_id = ?');
            $delSessions->execute([$userId]);

            $this->pdo->commit();
        } catch (PDOException $e) {
            $this->pdo->rollBack();
            throw $e;
        }

        $this->audit($userId, 'password_reset_completed', 'user', $userId, null, null);
        return ['message' => 'Password updated successfully'];
    }

    /**
     * @return array<string,mixed>
     */
    public function changePassword(int $userId, string $currentPassword, string $newPassword): array
    {
        if (trim($currentPassword) === '') {
            Response::error('Current password is required', 422, 'VALIDATION');
        }
        $this->assertStrongPassword($newPassword);

        $st = $this->pdo->prepare('SELECT password_hash FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1');
        $st->execute([$userId]);
        $row = $st->fetch(PDO::FETCH_ASSOC);
        if (!$row || empty($row['password_hash'])) {
            Response::error('Unauthorized', 401, 'UNAUTHORIZED');
        }
        if (!password_verify($currentPassword, (string) $row['password_hash'])) {
            Response::error('Current password is invalid', 401, 'AUTH_FAILED');
        }

        $hash = password_hash($newPassword, PASSWORD_DEFAULT);
        $this->pdo->beginTransaction();
        try {
            $this->pdo->prepare('UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?')->execute([$hash, $userId]);
            $this->pdo->prepare('DELETE FROM user_sessions WHERE user_id = ?')->execute([$userId]);
            $this->pdo->commit();
        } catch (PDOException $e) {
            $this->pdo->rollBack();
            throw $e;
        }
        $this->audit($userId, 'password_changed', 'user', $userId, null, null);
        return ['message' => 'Password changed. Please login again.'];
    }

    /**
     * @return list<array<string,mixed>>
     */
    public function listSessions(int $userId): array
    {
        $st = $this->pdo->prepare(
            'SELECT id, ip_address, user_agent, created_at, expires_at
             FROM user_sessions
             WHERE user_id = ? AND expires_at > NOW()
             ORDER BY created_at DESC
             LIMIT 20'
        );
        $st->execute([$userId]);
        $rows = $st->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$row) {
            $row['id'] = (int) ($row['id'] ?? 0);
            $row['is_current'] = false;
        }
        unset($row);
        return $rows;
    }

    /**
     * @return array<string,mixed>
     */
    public function revokeSession(int $userId, int $sessionId): array
    {
        $st = $this->pdo->prepare('DELETE FROM user_sessions WHERE id = ? AND user_id = ?');
        $st->execute([$sessionId, $userId]);
        return ['ok' => $st->rowCount() > 0];
    }

    private function assertPasswordResetsTableAvailable(): void
    {
        try {
            $this->pdo->query('SELECT 1 FROM password_resets LIMIT 1');
        } catch (PDOException) {
            Response::error('password_resets table is missing. Please import latest schema.', 500, 'CONFIG');
        }
    }

    private function cleanupExpiredResetTokens(): void
    {
        $del = $this->pdo->prepare('DELETE FROM password_resets WHERE expires_at < NOW() OR used_at IS NOT NULL');
        $del->execute();
    }

    private function enforceResetRateLimit(string $email, string $ip): void
    {
        $maxPerEmail = 3;
        $maxPerIp = 10;

        $stEmail = $this->pdo->prepare(
            'SELECT COUNT(*) FROM password_resets WHERE email = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 15 MINUTE)'
        );
        $stEmail->execute([$email]);
        $emailCount = (int) $stEmail->fetchColumn();

        $stIp = $this->pdo->prepare(
            'SELECT COUNT(*) FROM password_resets WHERE ip_address = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 15 MINUTE)'
        );
        $stIp->execute([$ip]);
        $ipCount = (int) $stIp->fetchColumn();

        if ($emailCount >= $maxPerEmail || $ipCount >= $maxPerIp) {
            Response::error('Too many reset attempts. Please try again later.', 429, 'RATE_LIMITED');
        }
    }

    private function assertStrongPassword(string $password): void
    {
        if (strlen($password) < 8) {
            Response::error('Password must be at least 8 characters', 422, 'VALIDATION');
        }
        if (!preg_match('/[A-Z]/', $password) || !preg_match('/[a-z]/', $password) || !preg_match('/\d/', $password)) {
            Response::error('Password must contain uppercase, lowercase, and a number', 422, 'VALIDATION');
        }
    }

    private function roleIdByCode(string $code): ?int
    {
        $st = $this->pdo->prepare('SELECT id FROM roles WHERE code = ? LIMIT 1');
        $st->execute([$code]);
        $r = $st->fetch(PDO::FETCH_ASSOC);
        return $r ? (int) $r['id'] : null;
    }

    /**
     * @param array<string,mixed>|null $old
     * @param array<string,mixed>|null $new
     */
    private function audit(?int $userId, string $action, string $entityType, ?int $entityId, ?array $old, ?array $new): void
    {
        try {
            $ins = $this->pdo->prepare(
                'INSERT INTO audit_log (user_id, action, entity_type, entity_id, old_value, new_value, ip_address, user_agent)
                 VALUES (?,?,?,?,?,?,?,?)'
            );
            $ins->execute([
                $userId,
                $action,
                $entityType,
                $entityId,
                $old !== null ? json_encode($old, JSON_UNESCAPED_UNICODE) : null,
                $new !== null ? json_encode($new, JSON_UNESCAPED_UNICODE) : null,
                Request::clientIp(),
                Request::userAgent(),
            ]);
        } catch (PDOException $e) {
            error_log('AuthService::audit failed: ' . $e->getMessage());
        }
    }
}
