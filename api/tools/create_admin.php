<?php
/**
 * Secure CLI-only admin setup utility.
 *
 * Usage:
 *   php api/tools/create_admin.php admin@crisiscontrol.local StrongPass123
 *
 * Optional environment variables:
 *   ADMIN_EMAIL, ADMIN_PASSWORD
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    echo "Forbidden: this setup tool can only be executed from the command line.\n";
    exit(1);
}

require dirname(__DIR__) . '/bootstrap.php';

$config = CrisisControl\loadConfig();

try {
    $pdo = CrisisControl\createPdo($config);
} catch (Throwable $e) {
    fwrite(STDERR, "Database connection failed: {$e->getMessage()}\n");
    exit(1);
}

$email = strtolower(trim((string) ($argv[1] ?? getenv('ADMIN_EMAIL') ?: '')));
$password = (string) ($argv[2] ?? getenv('ADMIN_PASSWORD') ?: '');

if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fwrite(STDERR, "Usage: php api/tools/create_admin.php admin@example.com StrongPass123\n");
    fwrite(STDERR, "Error: a valid admin email is required.\n");
    exit(1);
}

if (strlen($password) < 8 || !preg_match('/[A-Z]/', $password) || !preg_match('/[a-z]/', $password) || !preg_match('/\d/', $password)) {
    fwrite(STDERR, "Error: password must be at least 8 characters and contain uppercase, lowercase, and a number.\n");
    exit(1);
}

$roleId = $pdo->query("SELECT id FROM roles WHERE code = 'admin' LIMIT 1")->fetchColumn();
if (!$roleId) {
    fwrite(STDERR, "Role 'admin' was not found. Import database/schema.sql first.\n");
    exit(1);
}

$hash = password_hash($password, PASSWORD_DEFAULT);
$existing = $pdo->prepare('SELECT id FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1');
$existing->execute([$email]);
$userId = $existing->fetchColumn();

if ($userId) {
    $update = $pdo->prepare(
        'UPDATE users
         SET role_id = ?, password_hash = ?, full_name_en = COALESCE(NULLIF(full_name_en, \'\'), \'System Administrator\'),
             full_name_ar = COALESCE(NULLIF(full_name_ar, \'\'), \'مدير النظام\'), is_active = 1, updated_at = NOW()
         WHERE id = ?'
    );
    $update->execute([(int) $roleId, $hash, (int) $userId]);
    echo "Admin account updated successfully: {$email}\n";
    exit(0);
}

$insert = $pdo->prepare(
    'INSERT INTO users (role_id, email, password_hash, full_name_en, full_name_ar, preferred_lang, preferred_theme, is_active)
     VALUES (?,?,?,?,?,?,?,1)'
);
$insert->execute([(int) $roleId, $email, $hash, 'System Administrator', 'مدير النظام', 'en', 'light']);

echo "Admin account created successfully: {$email}\n";
