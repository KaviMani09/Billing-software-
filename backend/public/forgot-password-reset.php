<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/http.php';

header('Content-Type: application/json');

try {
    $config = loadConfig();
    applyCorsHeaders($config);
    handlePreflight(['POST'], ['Content-Type']);
    assertRequestMethod('POST');

    $input = getJsonPayload();

    $email = trim($input['email'] ?? '');
    $token = trim($input['token'] ?? '');
    $newPassword = $input['newPassword'] ?? '';
    $confirmPassword = $input['confirmPassword'] ?? '';
    $accountType = strtolower(trim($input['accountType'] ?? 'user'));

    $errors = [];

    if ($email === '') {
        $errors['email'] = 'Email is required.';
    } elseif (mb_strlen($email) > 100) {
        $errors['email'] = 'Email must be 100 characters or fewer.';
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors['email'] = 'Please enter a valid email address.';
    }

    if ($token === '') {
        $errors['token'] = 'Verification token is required.';
    }

    if ($newPassword === '') {
        $errors['newPassword'] = 'New password is required.';
    } elseif (strlen($newPassword) < 8) {
        $errors['newPassword'] = 'Password must be at least 8 characters.';
    } elseif (strlen($newPassword) > 72) {
        // bcrypt has a 72 character limit
        $errors['newPassword'] = 'Password must be 72 characters or fewer.';
    }

    if ($confirmPassword === '') {
        $errors['confirmPassword'] = 'Please confirm your password.';
    } elseif ($newPassword !== $confirmPassword) {
        $errors['confirmPassword'] = 'Passwords do not match.';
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

    // First, find the user by email or username to get their actual username
    // Use separate parameters to avoid PDO parameter binding issues
    if ($accountType === 'admin') {
        $userStmt = $pdo->prepare('SELECT id, username, email FROM admin WHERE username = :email OR email = :email2 LIMIT 1');
    } elseif ($accountType === 'customer') {
        $userStmt = $pdo->prepare('SELECT id, username, email FROM customers WHERE email = :email OR username = :email2 LIMIT 1');
    } else {
        $userStmt = $pdo->prepare('SELECT id, username, email FROM users WHERE username = :email OR email = :email2 LIMIT 1');
    }
    $userStmt->execute([
        'email' => strtolower($email),
        'email2' => strtolower($email),
    ]);
    $user = $userStmt->fetch();
    
    if (!$user) {
        jsonResponse([
            'success' => false,
            'message' => 'User not found.',
        ], 404);
    }
    
    $username = $user['username'] ?: ($user['email'] ?? $email);
    $normalizedUsername = strtolower((string) $username);

    // Verify token and check if OTP was verified
    // Use UTC_TIMESTAMP() for consistent timezone handling (matches other files)
    // Note: expires_at is set when OTP is created (10 minutes), so we check if still valid
    $stmt = $pdo->prepare(
        'SELECT id, otp_hash, expires_at, UTC_TIMESTAMP() as current_utc_time FROM password_resets 
         WHERE username = :username AND account_type = :accountType AND verified = 1 AND expires_at > UTC_TIMESTAMP() 
         ORDER BY created_at DESC LIMIT 1'
    );
    $stmt->execute([
        'username' => $normalizedUsername,
        'accountType' => $accountType,
    ]);
    $resetRecord = $stmt->fetch();

    if (!$resetRecord) {
        // Debug: Check what records exist for this user
        $isDebug = isset($config['smtp']['debug']) && $config['smtp']['debug'];
        
        if ($isDebug) {
            $debugStmt = $pdo->prepare(
                'SELECT id, verified, expires_at, UTC_TIMESTAMP() as current_utc_time, created_at 
                 FROM password_resets 
                 WHERE username = :username AND account_type = :accountType
                 ORDER BY created_at DESC LIMIT 3'
            );
            $debugStmt->execute([
                'username' => $normalizedUsername,
                'accountType' => $accountType,
            ]);
            $debugRecords = $debugStmt->fetchAll();
            error_log("Password reset failed for {$accountType} " . strtolower($username) . ". Found " . count($debugRecords) . " record(s):");
            foreach ($debugRecords as $record) {
                $isExpired = $record['expires_at'] <= $record['current_utc_time'];
                error_log("  - Verified: {$record['verified']}, Expired: " . ($isExpired ? 'Yes' : 'No') . 
                         ", Expires: {$record['expires_at']}, Now: {$record['current_utc_time']}");
            }
        }
        
        jsonResponse([
            'success' => false,
            'message' => 'Invalid or expired verification. Please start the process again.',
        ], 400);
    }

    // Verify token
    if (!password_verify($token, $resetRecord['otp_hash'])) {
        jsonResponse([
            'success' => false,
            'message' => 'Invalid verification token.',
        ], 400);
    }

    // Update password in the appropriate table
    $hashedPassword = password_hash($newPassword, PASSWORD_DEFAULT);
    if ($accountType === 'admin') {
        $updateStmt = $pdo->prepare('UPDATE admin SET password_hash = :password_hash WHERE id = :id');
    } elseif ($accountType === 'customer') {
        $updateStmt = $pdo->prepare('UPDATE customers SET password_hash = :password_hash WHERE id = :id');
    } else {
        $updateStmt = $pdo->prepare('UPDATE users SET password_hash = :password_hash WHERE id = :id');
    }
    $updateStmt->execute([
        'id' => $user['id'],
        'password_hash' => $hashedPassword,
    ]);

    // Invalidate all password reset records for this user/account type
    $pdo->prepare('UPDATE password_resets SET verified = 1 WHERE username = :username AND account_type = :accountType')
        ->execute([
        'username' => $normalizedUsername,
            'accountType' => $accountType,
        ]);

    jsonResponse([
        'success' => true,
        'message' => 'Password has been reset successfully.',
    ]);
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 400);
} catch (RuntimeException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 500);
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'message' => 'Unexpected server error.'], 500);
}
