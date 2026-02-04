-- =====================================================
-- Complete Database Schema for Billing Software
-- =====================================================
-- This file contains the complete database structure
-- Database Name: login_db
-- Character Set: utf8mb4
-- Collation: utf8mb4_unicode_ci
-- =====================================================

-- Create Database
CREATE DATABASE IF NOT EXISTS `login_db` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `login_db`;

-- =====================================================
-- Table: users
-- Description: Unified table for regular users and staff
-- =====================================================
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

-- =====================================================
-- Table: password_resets
-- Description: OTP-based password reset functionality
-- 
-- SECURITY NOTE: The `otp` field stores plain OTP for lookup purposes.
-- In production, consider removing this field and using only `otp_hash`
-- with password_verify() for lookups (requires fetching all records).
-- =====================================================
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

-- =====================================================
-- Cleanup Procedure: Remove expired OTP records
-- Description: This procedure can be called periodically to clean up
-- expired password reset records (older than 24 hours)
-- =====================================================
DELIMITER //
CREATE PROCEDURE IF NOT EXISTS `cleanup_expired_otps`()
BEGIN
    DELETE FROM `password_resets` 
    WHERE `expires_at` < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR);
END //
DELIMITER ;

-- =====================================================
-- Table: admin
-- Description: Admin accounts (separate from regular users)
-- =====================================================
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

-- =====================================================
-- Table: customers
-- Description: Customer CRM records with authentication fields
-- =====================================================
CREATE TABLE IF NOT EXISTS `customers` (
    `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(150) NOT NULL,
    `username` VARCHAR(50) NULL UNIQUE,
    `password_hash` VARCHAR(255) NULL,
    `address` VARCHAR(150) NULL,
    `country` VARCHAR(120) NULL,
    `email` VARCHAR(150) NULL,
    `phone` VARCHAR(40) NULL,
    `status` ENUM('active','prospect','archived') NOT NULL DEFAULT 'active',
    `notes` TEXT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    INDEX `idx_status` (`status`),
    INDEX `idx_email` (`email`),
    INDEX `idx_username` (`username`),
    INDEX `idx_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================
-- Table: vendors
-- Description: Vendor accounts with contact + business info
-- =====================================================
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

-- =====================================================
-- Sample Data (Optional)
-- =====================================================

-- Insert default admin account (password: admin123)
-- Password hash: $2y$10$S8cUqa87wLCwDtiqaMPiP.3fKLyAelVpFsC/YaFB/B/OBtQGyXL9u
-- Note: This will only insert if the admin table is empty
INSERT INTO `admin` (`username`, `password_hash`, `name`, `email`)
SELECT 'admin', '$2y$10$S8cUqa87wLCwDtiqaMPiP.3fKLyAelVpFsC/YaFB/B/OBtQGyXL9u', 'System Administrator', 'admin@example.com'
WHERE NOT EXISTS (SELECT 1 FROM `admin` WHERE `username` = 'admin');

-- =====================================================
-- Database Setup Complete
-- =====================================================
-- Tables Created:
--   1. users - Regular users and staff members
--   2. password_resets - Password reset OTP management
--   3. admin - Administrator accounts
--   4. customers - Customer CRM records with auth support
--   5. vendors - Vendor accounts with business + contact details
-- =====================================================

