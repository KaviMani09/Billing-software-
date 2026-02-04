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
    $email = trim($input['email'] ?? '');

    $errors = [];

    if ($username === '' && $email === '') {
        $errors['username'] = 'Username or email is required.';
        $errors['email'] = 'Username or email is required.';
    } elseif ($username !== '' && !preg_match('/^[A-Za-z0-9._@+-]{3,32}$/', $username)) {
        $errors['username'] = 'Username must be 3-32 chars and may use letters, numbers, ., _, -, +, and @.';
    }

    if ($email !== '') {
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Please provide a valid email address.';
        } elseif (mb_strlen($email) > 150) {
            $errors['email'] = 'Email must be 150 characters or fewer.';
        }
    }

    if ($password === '') {
        $errors['password'] = 'Password is required.';
    }

    if (!empty($errors)) {
        jsonResponse(['success' => false, 'errors' => $errors], 422);
    }

    $pdo = getPDO();
    ensureVendorsTableExists($pdo);

    // Check if vendor exists with matching username and email
    $stmt = $pdo->prepare('SELECT id, name, username, password_hash, email, phone, company, registration_number, address, country, website, status FROM vendors WHERE (username = :username OR email = :email) LIMIT 1');
    $stmt->execute([
        'username' => strtolower($username),
        'email' => strtolower($email)
    ]);
    $vendor = $stmt->fetch();

    if (!$vendor || !password_verify($password, $vendor['password_hash'])) {
        jsonResponse([
            'success' => false,
            'message' => 'Invalid username, email, or password.',
        ], 401);
    }

    // Check if account is active
    if ($vendor['status'] !== 'active') {
        jsonResponse([
            'success' => false,
            'message' => 'Your account is not active. Please contact support.',
        ], 403);
    }

    // Return vendor data (without password_hash)
    jsonResponse([
        'success' => true,
        'message' => 'Login successful.',
        'vendor' => [
            'id' => (int) $vendor['id'],
            'name' => $vendor['name'],
            'username' => $vendor['username'],
            'email' => $vendor['email'],
            'phone' => $vendor['phone'],
            'company' => $vendor['company'],
            'status' => $vendor['status'],
            'registration_number' => $vendor['registration_number'],
            'address' => $vendor['address'],
            'country' => $vendor['country'],
            'website' => $vendor['website'],
            'role' => 'vendor',
            'dashboard' => '/vendor/dashboard',
        ],
    ]);
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 400);
} catch (RuntimeException $e) {
    error_log('Vendor login error: ' . $e->getMessage());
    $errorResponse = ['success' => false, 'message' => $e->getMessage()];
    if ($isDebug && $config) {
        $errorResponse['error'] = $e->getTraceAsString();
    }
    jsonResponse($errorResponse, 500);
} catch (Throwable $e) {
    error_log('Unexpected vendor login error: ' . $e->getMessage());
    $errorResponse = ['success' => false, 'message' => 'Unexpected server error.'];
    if ($isDebug && $config) {
        $errorResponse['error'] = $e->getMessage();
    }
    jsonResponse($errorResponse, 500);
}

