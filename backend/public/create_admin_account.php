<?php
/**
 * Create Admin Account Script
 * 
 * This script creates a default admin account in the database.
 * 
 * Usage: php create_admin_account.php [username] [password] [name]
 * 
 * If no arguments provided, creates default account:
 * - Username: admin
 * - Password: admin123
 * - Name: System Administrator
 * 
 * SECURITY WARNING: Change the default password immediately after first login!
 */

require_once __DIR__ . '/db.php';

try {
    // Get command line arguments or use defaults
    $username = $argv[1] ?? 'admin';
    $password = $argv[2] ?? 'admin123';
    $name = $argv[3] ?? 'System Administrator';
    $email = $argv[4] ?? 'admin@example.com';
    
    
    echo "=== Creating Admin Account\n\n";
    
    // Validate inputs
    if (strlen($username) < 3 || strlen($username) > 32) {
        throw new InvalidArgumentException('Username must be 3-32 characters.');
    }
    
    if (!preg_match('/^[A-Za-z0-9._@+-]+$/', $username)) {
        throw new InvalidArgumentException('Username contains invalid characters.');
    }
    
    if (strlen($password) < 8) {
        throw new InvalidArgumentException('Password must be at least 8 characters.');
    }
    
    if (strlen($name) > 120) {
        throw new InvalidArgumentException('Name must be 120 characters or fewer.');
    }
    
    // Validate email if provided
    if ($email !== '' && mb_strlen($email) > 100) {
        throw new InvalidArgumentException('Email must be 100 characters or fewer.');
    } elseif ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new InvalidArgumentException('Invalid email format.');
    }
    
    $pdo = getPDO();
    
    // Ensure admin table exists (creates it if it doesn't)
    ensureAdminTableExists($pdo);
    
    // Check if admin account already exists
    $stmt = $pdo->prepare('SELECT id, username FROM admin WHERE username = :username LIMIT 1');
    $stmt->execute(['username' => strtolower($username)]);
    $existing = $stmt->fetch();
    
    if ($existing) {
        echo "⚠️  WARNING: Admin account with username '{$username}' already exists!\n";
        echo "   ID: {$existing['id']}\n";
        echo "   Username: {$existing['username']}\n\n";
        echo "To update the password, you can:\n";
        echo "  1. Delete the existing account and run this script again\n";
        echo "  2. Manually update the password_hash in the database\n";
        echo "  3. Use the admin interface to change the password\n\n";
        exit(1);
    }
    
    // Check if email already exists (only if email is provided)
    if ($email !== '') {
        $emailStmt = $pdo->prepare('SELECT id, username FROM admin WHERE email = :email LIMIT 1');
        $emailStmt->execute(['email' => strtolower($email)]);
        $existingEmail = $emailStmt->fetch();
        
        if ($existingEmail) {
            echo "⚠️  WARNING: Admin account with email '{$email}' already exists!\n";
            echo "   ID: {$existingEmail['id']}\n";
            echo "   Username: {$existingEmail['username']}\n\n";
            exit(1);
        }
    }
    
    // Hash the password
    $hashedPassword = password_hash($password, PASSWORD_DEFAULT);
    
    // Insert admin account
    $insert = $pdo->prepare(
        'INSERT INTO admin (username, password_hash, name, email) VALUES (:username, :password_hash, :name, :email)'
    );
    $insert->execute([
        'username' => strtolower($username),
        'password_hash' => $hashedPassword,
        'name' => $name,
        'email' => $email !== '' ? strtolower($email) : null,
    ]);
    
    $adminId = $pdo->lastInsertId();
    
    echo "✅ SUCCESS: Admin account created!\n\n";
    echo "Account Details:\n";
    echo "  ID: {$adminId}\n";
    echo "  Username: {$username}\n";
    echo "  Name: {$name}\n";
    if ($email !== '') {
        echo "  Email: {$email}\n";
    }
    echo "  Password: {$password}\n\n";
    echo "⚠️  SECURITY WARNING:\n";
    echo "  - Change this password immediately after first login!\n";
    echo "  - Use a strong, unique password\n";
    echo "  - Never share admin credentials\n\n";
    echo "You can now log in at: http://localhost:5173/admin/login\n";
    
} catch (InvalidArgumentException $e) {
    echo "❌ ERROR: Invalid input\n";
    echo "Error: " . $e->getMessage() . "\n";
    exit(1);
} catch (RuntimeException $e) {
    echo "❌ ERROR: " . $e->getMessage() . "\n";
    exit(1);
} catch (Exception $e) {
    echo "❌ ERROR: " . $e->getMessage() . "\n";
    exit(1);
}

