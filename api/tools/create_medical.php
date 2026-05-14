<?php
/**
 * Secure CLI-only medical-team setup utility.
 *
 * Usage:
 *   php api/tools/create_medical.php medical@crisiscontrol.local Medical123 "Medical Team"
 *
 * Optional environment variables:
 *   MEDICAL_EMAIL, MEDICAL_PASSWORD, MEDICAL_NAME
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

$email = strtolower(trim((string) ($argv[1] ?? getenv('MEDICAL_EMAIL') ?: '')));
$password = (string) ($argv[2] ?? getenv('MEDICAL_PASSWORD') ?: '');
$name = trim((string) ($argv[3] ?? getenv('MEDICAL_NAME') ?: 'Medical Team'));

if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fwrite(STDERR, "Usage: php api/tools/create_medical.php medical@example.com Medical123 \"Medical Team\"\n");
    fwrite(STDERR, "Error: a valid medical-team email is required.\n");
    exit(1);
}

if (strlen($password) < 8 || !preg_match('/[A-Z]/', $password) || !preg_match('/[a-z]/', $password) || !preg_match('/\d/', $password)) {
    fwrite(STDERR, "Error: password must be at least 8 characters and contain uppercase, lowercase, and a number.\n");
    exit(1);
}

$roleId = $pdo->query("SELECT id FROM roles WHERE code = 'medical' LIMIT 1")->fetchColumn();
if (!$roleId) {
    fwrite(STDERR, "Role 'medical' was not found. Import database/schema.sql first.\n");
    exit(1);
}

$hash = password_hash($password, PASSWORD_DEFAULT);
$existing = $pdo->prepare('SELECT id FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1');
$existing->execute([$email]);
$userId = $existing->fetchColumn();

if ($userId) {
    $update = $pdo->prepare(
        'UPDATE users
         SET role_id = ?, password_hash = ?, full_name_en = ?, full_name_ar = ?, is_active = 1, updated_at = NOW()
         WHERE id = ?'
    );
    $update->execute([(int) $roleId, $hash, $name, 'فريق طبي', (int) $userId]);
    echo "Medical team account updated successfully: {$email}\n";
    exit(0);
}

$insert = $pdo->prepare(
    'INSERT INTO users (role_id, email, password_hash, full_name_en, full_name_ar, preferred_lang, preferred_theme, is_active)
     VALUES (?,?,?,?,?,?,?,1)'
);
$insert->execute([(int) $roleId, $email, $hash, $name, 'فريق طبي', 'en', 'light']);

echo "Medical team account created successfully: {$email}\n";
