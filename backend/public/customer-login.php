<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/http.php';

header('Content-Type: application/json');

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
    ensureCustomersTableExists($pdo);

    // Check if customer exists and has a password (i.e., has signed up with login credentials)
    $stmt = $pdo->prepare('SELECT id, name, username, password_hash, email, phone, address, status FROM customers WHERE username = :username AND password_hash IS NOT NULL LIMIT 1');
    $stmt->execute(['username' => strtolower($username)]);
    $customer = $stmt->fetch();

    if (!$customer || !password_verify($password, $customer['password_hash'])) {
        jsonResponse([
            'success' => false,
            'message' => 'Invalid username or password.',
        ], 401);
    }

    // Check if account is active
    if ($customer['status'] !== 'active') {
        jsonResponse([
            'success' => false,
            'message' => 'Your account is not active. Please contact support.',
        ], 403);
    }

    // Return customer data (without password_hash)
    jsonResponse([
        'success' => true,
        'message' => 'Login successful.',
        'customer' => [
            'id' => (int) $customer['id'],
            'name' => $customer['name'],
            'username' => $customer['username'],
            'email' => $customer['email'],
            'phone' => $customer['phone'],
            'address' => $customer['address'],
            'status' => $customer['status'],
            'role' => 'customer',
            'dashboard' => '/customer/dashboard',
        ],
    ]);
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 400);
} catch (RuntimeException $e) {
    error_log('Customer login error: ' . $e->getMessage());
    $errorResponse = ['success' => false, 'message' => $e->getMessage()];
    if ($isDebug && $config) {
        $errorResponse['error'] = $e->getTraceAsString();
    }
    jsonResponse($errorResponse, 500);
} catch (Throwable $e) {
    error_log('Unexpected customer login error: ' . $e->getMessage());
    $errorResponse = ['success' => false, 'message' => 'Unexpected server error.'];
    if ($isDebug && $config) {
        $errorResponse['error'] = $e->getMessage();
    }
    jsonResponse($errorResponse, 500);
}

