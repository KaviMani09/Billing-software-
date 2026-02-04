<?php

function loadConfig(): array
{
    $configPath = __DIR__ . '/config.php';
    if (!file_exists($configPath)) {
        $configPath = __DIR__ . '/config.example.php';
        if (!file_exists($configPath)) {
            throw new RuntimeException('Missing config.php. Copy config.example.php and update your credentials.');
        }
    }

    $config = require $configPath;
    $requiredKeys = ['host', 'port', 'database', 'username', 'password', 'charset', 'allowed_origins'];

    foreach ($requiredKeys as $key) {
        if (!array_key_exists($key, $config)) {
            throw new RuntimeException("Missing '{$key}' in config.php.");
        }
    }

    return $config;
}

function getPDO(): PDO
{
    $config = loadConfig();

    $dsn = sprintf(
        'mysql:host=%s;port=%d;charset=%s',
        $config['host'],
        $config['port'],
        $config['charset']
    );

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    try {
        // First connect without database to check if database exists
        $pdo = new PDO($dsn, $config['username'], $config['password'], $options);
        
        // Check if database exists, if not, create it
        $dbName = $config['database'];
        // Validate database name to prevent injection (alphanumeric, underscore, dash only)
        if (!preg_match('/^[a-zA-Z0-9_-]+$/', $dbName)) {
            throw new RuntimeException("Invalid database name. Only alphanumeric characters, underscores, and dashes are allowed.");
        }
        // Use prepared statement for database existence check
        $stmt = $pdo->prepare("SELECT SCHEMA_NAME FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME = :dbname");
        $stmt->execute(['dbname' => $dbName]);
        if ($stmt->rowCount() === 0) {
            // Database doesn't exist, create it
            // Use backticks and validated name for safety
            $pdo->exec("CREATE DATABASE IF NOT EXISTS `" . str_replace('`', '``', $dbName) . "` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
        }
        
        // Now connect with database
        $dsnWithDb = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=%s',
            $config['host'],
            $config['port'],
            $config['database'],
            $config['charset']
        );
        
        $pdo = new PDO($dsnWithDb, $config['username'], $config['password'], $options);
        
        // Ensure we're using the correct database
        $pdo->exec("USE `" . str_replace('`', '``', $config['database']) . "`");
        
        return $pdo;
    } catch (PDOException $e) {
        throw new RuntimeException("Database connection failed: " . $e->getMessage() . ". Please check your database configuration in config.php", 0, $e);
    }
}

function getAllowedOrigin(array $config): string
{
    if (isset($_SERVER['HTTP_ORIGIN']) && in_array($_SERVER['HTTP_ORIGIN'], $config['allowed_origins'], true)) {
        return $_SERVER['HTTP_ORIGIN'];
    }

    // Fallback to the first allowed origin (prevents sending wildcard)
    return $config['allowed_origins'][0] ?? '';
}

/**
 * Ensure the admin table exists in the database
 * Creates it if it doesn't exist
 */
function ensureAdminTableExists(PDO $pdo): void
{
    try {
        // Check if table exists
        $stmt = $pdo->query("SHOW TABLES LIKE 'admin'");
        $tableExists = $stmt->rowCount() > 0;
        
        if (!$tableExists) {
            // Table doesn't exist, create it with email column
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
        } else {
            // Table exists, check if email column exists and add it if missing
            try {
                $checkColumn = $pdo->query("SHOW COLUMNS FROM `admin` LIKE 'email'");
                if ($checkColumn->rowCount() === 0) {
                    // Email column doesn't exist, add it
                    $pdo->exec("ALTER TABLE `admin` ADD COLUMN `email` VARCHAR(100) NULL AFTER `name`");
                    
                    // Check if index exists before adding
                    try {
                        $checkIndex = $pdo->query("SHOW INDEX FROM `admin` WHERE Key_name = 'idx_email'");
                        if ($checkIndex->rowCount() === 0) {
                            $pdo->exec("ALTER TABLE `admin` ADD INDEX `idx_email` (`email`)");
                        }
                    } catch (PDOException $e) {
                        // Index might already exist, ignore
                        error_log("Note: Email index might already exist: " . $e->getMessage());
                    }
                }
            } catch (PDOException $e) {
                // Error checking/adding column, log but don't fail
                error_log("Warning: Could not check/add email column: " . $e->getMessage());
            }
        }
    } catch (PDOException $e) {
        // If there's an error, log it but don't throw - let the calling code handle it
        error_log("Failed to ensure admin table exists: " . $e->getMessage());
        throw new RuntimeException("Failed to create admin table: " . $e->getMessage(), 0, $e);
    }
}

/**
 * Ensure the users table exists in the database
 * Creates it if it doesn't exist
 */
function ensureUsersTableExists(PDO $pdo): void
{
    try {
        // Check if table exists
        $stmt = $pdo->query("SHOW TABLES LIKE 'users'");
        if ($stmt->rowCount() > 0) {
            return; // Table exists, nothing to do
        }
        
        // Table doesn't exist, create it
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
    } catch (PDOException $e) {
        error_log("Failed to ensure users table exists: " . $e->getMessage());
        throw new RuntimeException("Failed to create users table: " . $e->getMessage(), 0, $e);
    }
}

/**
 * Ensure the password_resets table exists in the database
 * Creates it if it doesn't exist
 */
function ensurePasswordResetsTableExists(PDO $pdo): void
{
    try {
        // Check if table exists
        $stmt = $pdo->query("SHOW TABLES LIKE 'password_resets'");
        $tableExists = $stmt->rowCount() > 0;
        
        if (!$tableExists) {
            // Table doesn't exist, create it with account_type column
            $sql = "
            CREATE TABLE IF NOT EXISTS `password_resets` (
                `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
                `username` VARCHAR(50) NOT NULL,
                `account_type` ENUM('user','admin','customer') NOT NULL DEFAULT 'user',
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
            return;
        }
        
        // Table exists. Ensure account_type column exists (for backward compatibility)
        $columnStmt = $pdo->query("SHOW COLUMNS FROM `password_resets` LIKE 'account_type'");
        if ($columnStmt->rowCount() === 0) {
            $pdo->exec("ALTER TABLE `password_resets` ADD COLUMN `account_type` ENUM('user','admin','customer') NOT NULL DEFAULT 'user' AFTER `username`");
            $pdo->exec("UPDATE `password_resets` SET `account_type` = 'user' WHERE `account_type` IS NULL");
            
            // Add index for account_type and username if it doesn't exist
            $indexStmt = $pdo->query("SHOW INDEX FROM `password_resets` WHERE Key_name = 'idx_account_type_username'");
            if ($indexStmt->rowCount() === 0) {
                $pdo->exec("ALTER TABLE `password_resets` ADD INDEX `idx_account_type_username` (`account_type`, `username`)");
            }
        } else {
            $column = $columnStmt->fetch(PDO::FETCH_ASSOC);
            $typeDefinition = $column['Type'] ?? '';
            if (strpos($typeDefinition, 'customer') === false) {
                $pdo->exec("ALTER TABLE `password_resets` MODIFY `account_type` ENUM('user','admin','customer') NOT NULL DEFAULT 'user'");
            }
        }

        // Ensure otp column no longer requires storing plaintext values
        $otpColumnStmt = $pdo->query("SHOW COLUMNS FROM `password_resets` LIKE 'otp'");
        if ($otpColumnStmt->rowCount() > 0) {
            $otpColumn = $otpColumnStmt->fetch(PDO::FETCH_ASSOC);
            if (isset($otpColumn['Null']) && strtoupper((string) $otpColumn['Null']) === 'NO') {
                $pdo->exec("ALTER TABLE `password_resets` MODIFY `otp` VARCHAR(6) DEFAULT NULL");
            }
        }
    } catch (PDOException $e) {
        error_log("Failed to ensure password_resets table exists: " . $e->getMessage());
        throw new RuntimeException("Failed to create password_resets table: " . $e->getMessage(), 0, $e);
    }
}

/**
 * Ensure the customers table exists in the database
 */
function ensureCustomersTableExists(PDO $pdo): void
{
    try {
        $stmt = $pdo->query("SHOW TABLES LIKE 'customers'");
        $tableExists = $stmt->rowCount() > 0;
        
        if (!$tableExists) {
            // Table doesn't exist, create it with authentication fields
            $sql = "
            CREATE TABLE IF NOT EXISTS `customers` (
                `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
                `name` VARCHAR(150) NOT NULL,
                `username` VARCHAR(50) NULL UNIQUE,
                `password_hash` VARCHAR(255) NULL,
                `address` VARCHAR(150) NULL,
                `country` VARCHAR(120) NULL,
                `email` VARCHAR(150) NULL,
                `phone` VARCHAR(40) NULL,
                `whatsapp_number` VARCHAR(40) NULL,
                `status` ENUM('active','prospect','archived') NOT NULL DEFAULT 'active',
                `notes` TEXT NULL,
                `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (`id`),
                INDEX `idx_status` (`status`),
                INDEX `idx_email` (`email`),
                INDEX `idx_username` (`username`),
                INDEX `idx_created_at` (`created_at`),
                INDEX `idx_whatsapp_number` (`whatsapp_number`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ";

            $pdo->exec($sql);
        } else {
            // Table exists, check if authentication columns exist and add them if missing
            $columns = $pdo->query("SHOW COLUMNS FROM `customers`")->fetchAll(PDO::FETCH_COLUMN);
            $hasUsernameColumn = in_array('username', $columns, true);
            $hasPasswordHashColumn = in_array('password_hash', $columns, true);
            $hasAddressColumn = in_array('address', $columns, true);
            $hasAddressColumnWithSpace = in_array('address ', $columns, true);
            $hasCountryColumn = in_array('country', $columns, true);
            $hasWhatsappColumn = in_array('whatsapp_number', $columns, true);
            
            if (!$hasUsernameColumn) {
                $pdo->exec("ALTER TABLE `customers` ADD COLUMN `username` VARCHAR(50) NULL UNIQUE AFTER `name`");
                $pdo->exec("ALTER TABLE `customers` ADD INDEX `idx_username` (`username`)");
                $hasUsernameColumn = true;
            }
            
            if (!$hasPasswordHashColumn) {
                $pdo->exec("ALTER TABLE `customers` ADD COLUMN `password_hash` VARCHAR(255) NULL AFTER `username`");
                $hasPasswordHashColumn = true;
            }

            if (!$hasAddressColumn) {
                if ($hasAddressColumnWithSpace) {
                    $pdo->exec("ALTER TABLE `customers` CHANGE `address ` `address` VARCHAR(150) NULL");
                } else {
                    // Place address column after password_hash if it exists, otherwise after username/name fallback
                    $afterColumn = $hasPasswordHashColumn ? 'password_hash' : ($hasUsernameColumn ? 'username' : 'name');
                    $pdo->exec("ALTER TABLE `customers` ADD COLUMN `address` VARCHAR(150) NULL AFTER `{$afterColumn}`");
                }
                $hasAddressColumn = true;
            }

            if (!$hasCountryColumn) {
                $afterColumn = $hasAddressColumn ? 'address' : ($hasPasswordHashColumn ? 'password_hash' : 'name');
                $pdo->exec("ALTER TABLE `customers` ADD COLUMN `country` VARCHAR(120) NULL AFTER `{$afterColumn}`");
                $hasCountryColumn = true;
            }

            if (!$hasWhatsappColumn) {
                $pdo->exec("ALTER TABLE `customers` ADD COLUMN `whatsapp_number` VARCHAR(40) NULL AFTER `phone`");
            }

            try {
                $indexStmt = $pdo->query("SHOW INDEX FROM `customers` WHERE Key_name = 'idx_whatsapp_number'");
                if ($indexStmt->rowCount() === 0) {
                    $pdo->exec("ALTER TABLE `customers` ADD INDEX `idx_whatsapp_number` (`whatsapp_number`)");
                }
            } catch (PDOException $e) {
                error_log("Could not ensure idx_whatsapp_number exists: " . $e->getMessage());
            }
        }
    } catch (PDOException $e) {
        error_log("Failed to ensure customers table exists: " . $e->getMessage());
        throw new RuntimeException("Failed to create customers table: " . $e->getMessage(), 0, $e);
    }
}

/**
 * Ensure the vendors table exists in the database
 */
function ensureVendorsTableExists(PDO $pdo): void
{
    try {
        $stmt = $pdo->query("SHOW TABLES LIKE 'vendors'");
        $tableExists = $stmt->rowCount() > 0;

        if (!$tableExists) {
            // Vendors table does not exist; create with full auth + business info
            $sql = "
            CREATE TABLE IF NOT EXISTS `vendors` (
                `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
                `name` VARCHAR(150) NOT NULL COMMENT 'Primary contact name',
                `username` VARCHAR(50) NOT NULL COMMENT 'Login username (lowercased)',
                `password_hash` VARCHAR(255) NOT NULL COMMENT 'bcrypt hash',
                `email` VARCHAR(150) NOT NULL,
                `phone` VARCHAR(40) NULL,
                `company` VARCHAR(150) NULL COMMENT 'Business/legal name',
                `registration_number` VARCHAR(100) NULL,
                `address` VARCHAR(255) NULL,
                `country` VARCHAR(120) NULL,
                `website` VARCHAR(255) NULL,
                `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
                `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (`id`),
                UNIQUE KEY `uq_vendor_username` (`username`),
                UNIQUE KEY `uq_vendor_email` (`email`),
                INDEX `idx_vendor_status` (`status`),
                INDEX `idx_vendor_company` (`company`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ";
            $pdo->exec($sql);
            return;
        }

        // Table exists. Ensure required columns and constraints are present.
        $columns = $pdo->query("SHOW COLUMNS FROM `vendors`")->fetchAll(PDO::FETCH_COLUMN);
        $indices = $pdo->query("SHOW INDEX FROM `vendors`")->fetchAll(PDO::FETCH_ASSOC);
        $indexNames = array_map(static fn(array $idx) => $idx['Key_name'], $indices);

        $addColumnIfMissing = static function (PDO $pdo, string $column, string $definition): void {
            $pdo->exec("ALTER TABLE `vendors` ADD COLUMN {$column} {$definition}");
        };

        if (!in_array('email', $columns, true)) {
            $addColumnIfMissing($pdo, '`email`', 'VARCHAR(150) NOT NULL AFTER `password_hash`');
        }

        if (!in_array('phone', $columns, true)) {
            $addColumnIfMissing($pdo, '`phone`', 'VARCHAR(40) NULL AFTER `email`');
        }

        if (!in_array('company', $columns, true)) {
            $addColumnIfMissing($pdo, '`company`', 'VARCHAR(150) NULL AFTER `phone`');
        }

        if (!in_array('registration_number', $columns, true)) {
            $addColumnIfMissing($pdo, '`registration_number`', 'VARCHAR(100) NULL AFTER `company`');
        }

        if (!in_array('address', $columns, true)) {
            $addColumnIfMissing($pdo, '`address`', 'VARCHAR(255) NULL AFTER `registration_number`');
        }

        if (!in_array('country', $columns, true)) {
            $addColumnIfMissing($pdo, '`country`', 'VARCHAR(120) NULL AFTER `address`');
        }

        if (!in_array('website', $columns, true)) {
            $addColumnIfMissing($pdo, '`website`', 'VARCHAR(255) NULL AFTER `country`');
        }

        // Ensure unique constraints on username/email and indexes for lookups
        if (!in_array('uq_vendor_username', $indexNames, true)) {
            $pdo->exec("ALTER TABLE `vendors` ADD UNIQUE INDEX `uq_vendor_username` (`username`)");
        }

        if (!in_array('uq_vendor_email', $indexNames, true)) {
            $pdo->exec("ALTER TABLE `vendors` ADD UNIQUE INDEX `uq_vendor_email` (`email`)");
        }

        if (!in_array('idx_vendor_status', $indexNames, true)) {
            $pdo->exec("ALTER TABLE `vendors` ADD INDEX `idx_vendor_status` (`status`)");
        }

        if (!in_array('idx_vendor_company', $indexNames, true)) {
            $pdo->exec("ALTER TABLE `vendors` ADD INDEX `idx_vendor_company` (`company`)");
        }
    } catch (PDOException $e) {
        error_log("Failed to ensure vendors table exists: " . $e->getMessage());
        throw new RuntimeException("Failed to create vendors table: " . $e->getMessage(), 0, $e);
    }
}

/**
 * Ensure the invoices and invoice_items tables exist in the database.
 *
 * This keeps the schema in sync even if database_complete.sql was never imported.
 */
function ensureInvoicesTablesExist(PDO $pdo): void
{
    try {
        // Create invoices table if missing
        $stmt = $pdo->query("SHOW TABLES LIKE 'invoices'");
        $invoicesTableExists = $stmt->rowCount() > 0;

        if (!$invoicesTableExists) {
            $sql = "
            CREATE TABLE IF NOT EXISTS `invoices` (
                `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
                `client_id` INT UNSIGNED NOT NULL,
                `invoice_number` VARCHAR(50) NOT NULL UNIQUE,
                `issue_date` DATETIME NOT NULL,
                `due_date` DATETIME NOT NULL,
                `status` ENUM('draft','pending','paid','overdue') NOT NULL DEFAULT 'draft',
                `company_name` VARCHAR(150) NULL,
                `company_logo` MEDIUMTEXT NULL,
                `company_address` TEXT NULL,
                `company_phone` VARCHAR(50) NULL,
                `company_business_number` VARCHAR(100) NULL,
                `company_website` VARCHAR(255) NULL,
                `company_owner` VARCHAR(150) NULL,
                `signature_image` MEDIUMTEXT NULL,
                `discount_type` ENUM('percent','fixed') NOT NULL DEFAULT 'percent',
                `discount_value` DECIMAL(10,2) NOT NULL DEFAULT 0,
                `tax_type` ENUM('percent','fixed') NOT NULL DEFAULT 'percent',
                `tax_value` DECIMAL(10,2) NOT NULL DEFAULT 0,
                `notes` TEXT NULL,
                `payment_link` TEXT NULL,
                `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (`id`),
                INDEX `idx_client_id` (`client_id`),
                INDEX `idx_status` (`status`),
                INDEX `idx_issue_date` (`issue_date`),
                INDEX `idx_due_date` (`due_date`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ";
            $pdo->exec($sql);
        } else {
            // Add missing columns if they don't exist
            $columnsToAdd = [
                'company_address' => 'TEXT NULL',
                'company_phone' => 'VARCHAR(50) NULL',
                'company_business_number' => 'VARCHAR(100) NULL',
                'company_website' => 'VARCHAR(255) NULL',
                'company_owner' => 'VARCHAR(150) NULL',
                'signature_image' => 'MEDIUMTEXT NULL',
            ];
            
            foreach ($columnsToAdd as $column => $definition) {
                try {
                    $checkColumn = $pdo->query("SHOW COLUMNS FROM `invoices` LIKE '{$column}'");
                    if ($checkColumn->rowCount() === 0) {
                        $pdo->exec("ALTER TABLE `invoices` ADD COLUMN `{$column}` {$definition}");
                    }
                } catch (PDOException $e) {
                    // Column might already exist or error occurred, continue
                    error_log("Could not add column {$column}: " . $e->getMessage());
                }
            }
        }

        // Create invoice_items table if missing
        $stmt = $pdo->query("SHOW TABLES LIKE 'invoice_items'");
        $itemsTableExists = $stmt->rowCount() > 0;

        if (!$itemsTableExists) {
            $sql = "
            CREATE TABLE IF NOT EXISTS `invoice_items` (
                `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
                `invoice_id` INT UNSIGNED NOT NULL,
                `position` INT UNSIGNED NOT NULL DEFAULT 1,
                `description` VARCHAR(255) NOT NULL,
                `quantity` DECIMAL(10,2) NOT NULL DEFAULT 0,
                `unit_price` DECIMAL(10,2) NOT NULL DEFAULT 0,
                `discount_type` ENUM('percent','fixed') NOT NULL DEFAULT 'percent',
                `discount_value` DECIMAL(10,2) NOT NULL DEFAULT 0,
                `tax_type` ENUM('percent','fixed') NOT NULL DEFAULT 'percent',
                `tax_value` DECIMAL(10,2) NOT NULL DEFAULT 0,
                PRIMARY KEY (`id`),
                INDEX `idx_invoice_id` (`invoice_id`),
                INDEX `idx_position` (`position`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ";
            $pdo->exec($sql);
        }

        // Create invoice_send_history table if missing
        $stmt = $pdo->query("SHOW TABLES LIKE 'invoice_send_history'");
        $sendHistoryTableExists = $stmt->rowCount() > 0;

        if (!$sendHistoryTableExists) {
            $sql = "
            CREATE TABLE IF NOT EXISTS `invoice_send_history` (
                `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
                `invoice_id` INT UNSIGNED NOT NULL,
                `channel` ENUM('email','sms','whatsapp') NOT NULL,
                `recipient` VARCHAR(255) NOT NULL,
                `message_template` TEXT NULL,
                `sent_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (`id`),
                INDEX `idx_invoice_id` (`invoice_id`),
                INDEX `idx_channel` (`channel`),
                INDEX `idx_sent_at` (`sent_at`),
                FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
            ";
            $pdo->exec($sql);
        }
    } catch (PDOException $e) {
        error_log("Failed to ensure invoices tables exist: " . $e->getMessage());
        throw new RuntimeException("Failed to create invoices tables: " . $e->getMessage(), 0, $e);
    }
}

