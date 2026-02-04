<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/http.php';

$config = null;
$isDebug = false;

try {
    $config = loadConfig();
    $isDebug = $config['smtp']['debug'] ?? false;
    
    applyCorsHeaders($config);

    handlePreflight(['POST'], ['Content-Type']);
    assertRequestMethod('POST');

    $input = getJsonPayload();

    $username = trim($input['username'] ?? '');
    $password = $input['password'] ?? '';

    $errors = [];

    if ($username === '') {
        $errors['username'] = 'Username is required.';
    } elseif (!preg_match('/^[A-Za-z0-9._@+-]{3,32}$/', $username)) {
        $errors['username'] = 'Username must be 3-32 chars and may use letters, numbers, ., _, -, +, and @.';
    }

    if ($password === '') {
        $errors['password'] = 'Password is required.';
    }

    if (!empty($errors)) {
        jsonResponse(['success' => false, 'errors' => $errors], 422);
    }

    $pdo = getPDO();
    
    // Ensure users table exists (creates it if it doesn't)
    ensureUsersTableExists($pdo);
    
    // Check if user account is active
    $stmt = $pdo->prepare('SELECT id, name, username, password_hash, role, status FROM users WHERE username = :username LIMIT 1');
    $stmt->execute(['username' => strtolower($username)]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        jsonResponse([
            'success' => false,
            'message' => 'Invalid username or password.',
        ], 401);
    }
    
    // Check if account is active
    if (isset($user['status']) && $user['status'] === 'inactive') {
        jsonResponse([
            'success' => false,
            'message' => 'Your account has been deactivated. Please contact an administrator.',
        ], 403);
    }


    // Return user data with their role from the database
    jsonResponse([
        'success' => true,
        'message' => 'Login successful.',
        'user' => [
            'id' => (int) $user['id'],
            'name' => $user['name'],
            'username' => $user['username'],
            'role' => $user['role'] ?? 'User', // Use role from database
        ],
    ]);
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 400);
} catch (RuntimeException $e) {
    // Log error for debugging
    error_log('Login error: ' . $e->getMessage());
    error_log('Stack trace: ' . $e->getTraceAsString());
    $errorResponse = ['success' => false, 'message' => $e->getMessage()];
    if ($isDebug && $config) {
        $errorResponse['error'] = $e->getTraceAsString();
    }
    jsonResponse($errorResponse, 500);
} catch (Throwable $e) {
    // Log error for debugging
    error_log('Unexpected login error: ' . $e->getMessage());
    error_log('Stack trace: ' . $e->getTraceAsString());
    $errorResponse = ['success' => false, 'message' => 'Unexpected server error.'];
    if ($isDebug && $config) {
        $errorResponse['error'] = $e->getMessage();
    }
    jsonResponse($errorResponse, 500);
}


