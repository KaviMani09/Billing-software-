<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/email.php';
require_once __DIR__ . '/http.php';

header('Content-Type: application/json');

try {
    $config = loadConfig();
    applyCorsHeaders($config);
    handlePreflight(['POST'], ['Content-Type']);
    assertRequestMethod('POST');

    $input = getJsonPayload();

    $email = trim($input['email'] ?? '');
    $accountType = strtolower(trim($input['accountType'] ?? 'user'));

    $errors = [];

    if ($email === '') {
        $errors['email'] = 'Email is required.';
    } elseif (mb_strlen($email) > 100) {
        $errors['email'] = 'Email must be 100 characters or fewer.';
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors['email'] = 'Please enter a valid email address.';
    }

    if (!in_array($accountType, ['user', 'admin', 'customer'], true)) {
        $errors['accountType'] = 'Invalid account type.';
    }

    if (!empty($errors)) {
        jsonResponse(['success' => false, 'errors' => $errors], 422);
    }

    $pdo = getPDO();

    // Ensure required tables exist
    ensurePasswordResetsTableExists($pdo);
    
    if ($accountType === 'admin') {
        ensureAdminTableExists($pdo);
    } elseif ($accountType === 'customer') {
        ensureCustomersTableExists($pdo);
    } else {
        ensureUsersTableExists($pdo);
    }

    $identifier = strtolower($email);

    if ($accountType === 'admin') {
        $stmt = $pdo->prepare('SELECT id, username, email FROM admin WHERE username = :identifier OR email = :identifier2 LIMIT 1');
    } elseif ($accountType === 'customer') {
        $stmt = $pdo->prepare('SELECT id, username, email FROM customers WHERE email = :identifier OR username = :identifier2 LIMIT 1');
    } else {
        $stmt = $pdo->prepare('SELECT id, username, email FROM users WHERE username = :identifier OR email = :identifier2 LIMIT 1');
    }

    $stmt->execute([
        'identifier' => $identifier,
        'identifier2' => $identifier,
    ]);
    $user = $stmt->fetch();

    // For security, don't reveal if email exists or not
    // Always return success message, but only generate OTP if user exists
    if ($user) {
        // Generate 6-digit OTP
        $otp = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $otpHash = password_hash($otp, PASSWORD_DEFAULT);

        // OTP expires in 10 minutes
        // Use MySQL's DATE_ADD with UTC_TIMESTAMP for perfect timezone consistency
        // This ensures the expiration time matches exactly with UTC_TIMESTAMP() comparisons

        // Invalidate any previous unverified OTPs for this user (only expired ones)
        // This allows users to retry with the same OTP if they made a typo
        // Use the username from the user record, not the email input
        $username = $user['username'] ?: ($user['email'] ?? $email);
        $username = strtolower((string) $username);
        
        // Clean up expired OTPs for this user (older than 10 minutes)
        $cleanupStmt = $pdo->prepare('DELETE FROM password_resets WHERE username = :username AND account_type = :accountType AND expires_at < UTC_TIMESTAMP()');
        $cleanupStmt->execute([
            'username' => $username,
            'accountType' => $accountType,
        ]);
        
        // Invalidate any previous unverified OTPs for this user
        $invalidateStmt = $pdo->prepare('UPDATE password_resets SET verified = 1 WHERE username = :username AND account_type = :accountType AND verified = 0');
        $invalidateStmt->execute([
            'username' => $username,
            'accountType' => $accountType,
        ]);

        // Store only the OTP hash. Plain text OTPs are never persisted.
        $insert = $pdo->prepare(
            'INSERT INTO password_resets (username, account_type, otp_hash, expires_at) 
             VALUES (:username, :account_type, :otp_hash, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 10 MINUTE))'
        );
        $insert->execute([
            'username' => $username,
            'account_type' => $accountType,
            'otp_hash' => $otpHash,
        ]);

        // Send OTP via email - use the email from user record if available, otherwise use input
        $emailToSend = !empty($user['email']) ? $user['email'] : $email;
        $emailResult = sendOTPEmail($emailToSend, $otp);
        
        if (!$emailResult['success']) {
            // Log detailed error information
            $errorDetails = $emailResult['error'] ?? 'Unknown error';
            error_log("❌ FAILED to send OTP email to {$email}");
            error_log("Error details: {$errorDetails}");
            error_log("SMTP Config - Host: {$config['smtp']['host']}, Port: {$config['smtp']['port']}, Encryption: " . ($config['smtp']['encryption'] ?? 'tls'));
            
            // In development/debug mode, log OTP for testing
            $isDebug = isset($config['smtp']['debug']) && $config['smtp']['debug'];
            
            if ($isDebug) {
                error_log("DEBUG MODE: OTP for {$email} is {$otp} (email sending failed)");
            }
        } else {
            error_log("✓ OTP email sent successfully to {$email}");
            if (isset($config['smtp']['debug']) && $config['smtp']['debug']) {
                error_log("OTP: {$otp} (for debugging - remove in production)");
            }
        }
    }

    // Always return success to prevent email enumeration
    $response = [
        'success' => true,
        'message' => 'If the email exists, an OTP has been sent.',
    ];
    
    jsonResponse($response);
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 400);
} catch (RuntimeException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 500);
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'message' => 'Unexpected server error.'], 500);
}
