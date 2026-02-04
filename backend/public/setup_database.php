<?php
/**
 * Complete Database Setup Script
 * 
 * This script creates all required tables for the billing software:
 * - users (unified table for regular users and staff)
 * - password_resets (for password reset functionality)
 * - admin (for admin accounts)
 * 
 * Usage: php setup_database.php
 */

require_once __DIR__ . '/db.php';

try {
    echo "=== Setting up database tables\n\n";
    
    $pdo = getPDO();
    
    // Create users table (unified for users and staff)
    echo "Creating users table...\n";
    $sql = "
    CREATE TABLE IF NOT EXISTS `users` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
        `name` VARCHAR(120) NOT NULL,
        `username` VARCHAR(50) NOT NULL UNIQUE,
        `password_hash` VARCHAR(255) NOT NULL,
        `role` VARCHAR(50) NOT NULL DEFAULT 'User',
        `email` VARCHAR(100) NULL,
        `phone` VARCHAR(20) NULL,
        `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`),
        INDEX `idx_username` (`username`),
        INDEX `idx_email` (`email`),
        INDEX `idx_status` (`status`),
        INDEX `idx_role` (`role`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ";
    $pdo->exec($sql);
    echo "✓ Users table created (unified for users and staff).\n\n";
    
    // Create password_resets table
    echo "Creating password_resets table...\n";
    $sql = "
    CREATE TABLE IF NOT EXISTS `password_resets` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
        `username` VARCHAR(50) NOT NULL,
        `account_type` ENUM('user','admin') NOT NULL DEFAULT 'user',
        `otp` VARCHAR(6) DEFAULT NULL,
        `otp_hash` VARCHAR(255) NOT NULL,
        `expires_at` TIMESTAMP NOT NULL,
        `verified` TINYINT(1) NOT NULL DEFAULT 0,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`),
        INDEX `idx_username_otp` (`username`, `otp`),
        INDEX `idx_expires_at` (`expires_at`),
        INDEX `idx_username_verified` (`username`, `verified`),
        INDEX `idx_account_type_username` (`account_type`, `username`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ";
    $pdo->exec($sql);
    echo "✓ Password_resets table created.\n\n";
    
    // Create admin table
    echo "Creating admin table...\n";
    $sql = "
    CREATE TABLE IF NOT EXISTS `admin` (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
        `username` VARCHAR(50) NOT NULL UNIQUE,
        `password_hash` VARCHAR(255) NOT NULL,
        `name` VARCHAR(120) NOT NULL DEFAULT 'Administrator',
        `email` VARCHAR(100) NULL,
        `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (`id`),
        INDEX `idx_username` (`username`),
        INDEX `idx_email` (`email`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    ";
    $pdo->exec($sql);
    echo "✓ Admin table created.\n\n";
    
    // Create customers table (using ensureCustomersTableExists for compatibility)
    echo "Creating customers table...\n";
    ensureCustomersTableExists($pdo);
    echo "✓ Customers table created/verified.\n\n";

    // Note: Staff functionality is now part of the unified users table
    echo "ℹ️  Staff management uses the unified users table.\n\n";
    
    // Verify all tables exist
    echo "Verifying tables...\n";
    $stmt = $pdo->prepare('SHOW TABLES');
    $stmt->execute();
    $tables = $stmt->fetchAll(PDO::FETCH_COLUMN);
    $requiredTables = ['users', 'password_resets', 'admin', 'customers'];
    $missingTables = array_diff($requiredTables, $tables);
    
    if (empty($missingTables)) {
        echo "✅ SUCCESS: All required tables are present!\n\n";
        echo "Tables in database:\n";
        foreach ($tables as $table) {
            echo "  - {$table}\n";
        }
    } else {
        echo "⚠️  WARNING: Some tables are missing:\n";
        foreach ($missingTables as $table) {
            echo "  - {$table}\n";
        }
    }
    
    echo "\n";
    echo "Database setup complete!\n";
    echo "You can now create an admin account using create_admin_account.php\n";
    echo "Then start using the application\n";
    
} catch (PDOException $e) {
    echo "❌ ERROR: Database operation failed\n";
    echo "Error: " . $e->getMessage() . "\n";
    exit(1);
} catch (Exception $e) {
    echo "❌ ERROR: " . $e->getMessage() . "\n";
    exit(1);
}

