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
    $otp = trim($input['otp'] ?? '');
    $accountType = strtolower(trim($input['accountType'] ?? 'user'));

    $errors = [];

    if ($email === '') {
        $errors['email'] = 'Email is required.';
    } elseif (mb_strlen($email) > 100) {
        $errors['email'] = 'Email must be 100 characters or fewer.';
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors['email'] = 'Please enter a valid email address.';
    }

    if ($otp === '') {
        $errors['otp'] = 'OTP is required.';
    } elseif (!preg_match('/^\d{6}$/', $otp)) {
        $errors['otp'] = 'OTP must be 6 digits.';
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
        $userStmt = $pdo->prepare('SELECT id, username, email FROM admin WHERE username = :email OR email = :email2 LIMIT 1');
    } elseif ($accountType === 'customer') {
        ensureCustomersTableExists($pdo);
        $userStmt = $pdo->prepare('SELECT id, username, email FROM customers WHERE email = :email OR username = :email2 LIMIT 1');
    } else {
        ensureUsersTableExists($pdo);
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

    // Debug: surface recent password reset attempts without leaking OTP values
    $isDebug = isset($config['smtp']['debug']) && $config['smtp']['debug'];
    if ($isDebug) {
        $debugStmt = $pdo->prepare(
            'SELECT id, expires_at, verified, created_at, UTC_TIMESTAMP() as current_utc_time 
             FROM password_resets 
             WHERE username = :username AND account_type = :accountType 
             ORDER BY created_at DESC LIMIT 5'
        );
        $debugStmt->execute([
            'username' => $normalizedUsername,
            'accountType' => $accountType,
        ]);
        $debugRecords = $debugStmt->fetchAll();
        error_log("Debug: Found " . count($debugRecords) . " OTP records for " . $normalizedUsername);
        foreach ($debugRecords as $record) {
            error_log("  - Record #{$record['id']} (verified={$record['verified']}), expires {$record['expires_at']}, created {$record['created_at']}, now {$record['current_utc_time']}");
        }
    }

    // Find most recent unverified OTP (if any)
    $stmt = $pdo->prepare(
        'SELECT id, otp_hash, expires_at, verified, UTC_TIMESTAMP() as current_utc_time 
         FROM password_resets 
         WHERE username = :username AND account_type = :accountType AND verified = 0 
         ORDER BY created_at DESC LIMIT 1'
    );
    $stmt->execute([
        'username' => $normalizedUsername,
        'accountType' => $accountType,
    ]);
    $resetRecord = $stmt->fetch();

    if (!$resetRecord) {
        // Determine if the token likely expired
        $expiredStmt = $pdo->prepare(
            'SELECT COUNT(*) as count FROM password_resets 
             WHERE username = :username AND account_type = :accountType AND verified = 0 AND expires_at <= UTC_TIMESTAMP()'
        );
        $expiredStmt->execute([
            'username' => $normalizedUsername,
            'accountType' => $accountType,
        ]);
        $hasExpiredRecords = (int) $expiredStmt->fetch()['count'] > 0;

        $message = $hasExpiredRecords
            ? 'The OTP has expired. Please click "Resend OTP" to receive a new code.'
            : 'Invalid OTP. Please check the code and try again, or click "Resend OTP" to get a new one.';

        jsonResponse([
            'success' => false,
            'message' => $message,
            'expired' => $hasExpiredRecords,
        ], 400);
    }

    if ($resetRecord['expires_at'] <= $resetRecord['current_utc_time']) {
        jsonResponse([
            'success' => false,
            'message' => 'The OTP has expired. Please click "Resend OTP" to receive a new code.',
            'expired' => true,
        ], 400);
    }

    // Verify OTP hash
    if (!password_verify($otp, $resetRecord['otp_hash'])) {
        jsonResponse([
            'success' => false,
            'message' => 'Invalid OTP. Please check the code and try again.',
        ], 400);
    }

    // Mark OTP as verified and store verification token
    $verificationToken = bin2hex(random_bytes(32));
    $tokenHash = password_hash($verificationToken, PASSWORD_DEFAULT);
    
    $update = $pdo->prepare('UPDATE password_resets SET verified = 1, otp_hash = :token_hash WHERE id = :id');
    $update->execute([
        'id' => $resetRecord['id'],
        'token_hash' => $tokenHash,
    ]);

    jsonResponse([
        'success' => true,
        'message' => 'OTP verified successfully.',
        'token' => $verificationToken,
    ]);
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 400);
} catch (RuntimeException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 500);
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'message' => 'Unexpected server error.'], 500);
}
