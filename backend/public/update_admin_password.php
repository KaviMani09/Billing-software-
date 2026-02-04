<?php
/**
 * Update Admin Password Script
 *
 * Usage: php update_admin_password.php <username> <new_password>
 *
 * This script updates the password for an existing admin account.
 */

require_once __DIR__ . '/db.php';

if (php_sapi_name() !== 'cli') {
    fwrite(STDERR, "This script must be run from the command line.\n");
    exit(1);
}

$username = $argv[1] ?? null;
$newPassword = $argv[2] ?? null;

if (!$username || !$newPassword) {
    fwrite(STDERR, "Usage: php update_admin_password.php <username> <new_password>\n");
    exit(1);
}

if (strlen($newPassword) < 8) {
    fwrite(STDERR, "Password must be at least 8 characters long.\n");
    exit(1);
}

try {
    $pdo = getPDO();
    ensureAdminTableExists($pdo);

    $stmt = $pdo->prepare('SELECT id FROM admin WHERE username = :username LIMIT 1');
    $stmt->execute(['username' => strtolower($username)]);
    $admin = $stmt->fetch();

    if (!$admin) {
        fwrite(STDERR, "Admin account '{$username}' not found.\n");
        exit(1);
    }

    $hashedPassword = password_hash($newPassword, PASSWORD_DEFAULT);
    $update = $pdo->prepare('UPDATE admin SET password_hash = :password WHERE id = :id');
    $update->execute([
        'password' => $hashedPassword,
        'id' => $admin['id'],
    ]);

    fwrite(STDOUT, "Password updated successfully for admin '{$username}'.\n");
} catch (Exception $e) {
    fwrite(STDERR, "Error updating password: " . $e->getMessage() . "\n");
    exit(1);
}

