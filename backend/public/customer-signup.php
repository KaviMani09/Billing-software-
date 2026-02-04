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

    $name = trim($input['name'] ?? '');
    $username = trim($input['username'] ?? '');
    $password = $input['password'] ?? '';
    $confirmPassword = $input['confirmPassword'] ?? '';
    $email = trim($input['email'] ?? '');
    $phone = trim($input['phone'] ?? '');
    $address = trim($input['address'] ?? '');
    $country = trim($input['country'] ?? '');

    $errors = [];

    // Validate name
    if ($name === '') {
        $errors['name'] = 'Name is required.';
    } elseif (mb_strlen($name) > 150) {
        $errors['name'] = 'Name must be 150 characters or fewer.';
    }

    // Validate username
    if ($username === '') {
        $errors['username'] = 'Username is required.';
    } elseif (!preg_match('/^[A-Za-z0-9._@+-]{3,32}$/', $username)) {
        $errors['username'] = 'Username must be 3-32 characters and may only contain letters, numbers, ., _, -, +, and @.';
    }

    // Validate password
    if ($password === '') {
        $errors['password'] = 'Password is required.';
    } elseif (mb_strlen($password) < 8) {
        $errors['password'] = 'Password must be at least 8 characters.';
    } elseif (mb_strlen($password) > 72) {
        $errors['password'] = 'Password must be 72 characters or fewer.';
    }

    // Validate password confirmation
    if ($confirmPassword === '') {
        $errors['confirmPassword'] = 'Please confirm your password.';
    } elseif ($password !== $confirmPassword) {
        $errors['confirmPassword'] = 'Passwords do not match.';
    }

    // Validate email (optional but must be valid if provided)
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors['email'] = 'Please provide a valid email address.';
    } elseif ($email !== '' && mb_strlen($email) > 150) {
        $errors['email'] = 'Email must be 150 characters or fewer.';
    }

    // Validate phone (optional)
    if ($phone !== '' && mb_strlen($phone) > 40) {
        $errors['phone'] = 'Phone must be 40 characters or fewer.';
    }

    // Validate address (optional)
    if ($address !== '' && mb_strlen($address) > 150) {
        $errors['address'] = 'Address must be 150 characters or fewer.';
    }

    // Validate country (optional)
    if ($country !== '' && mb_strlen($country) > 120) {
        $errors['country'] = 'Country must be 120 characters or fewer.';
    }

    if (!empty($errors)) {
        jsonResponse(['success' => false, 'errors' => $errors], 422);
    }

    $pdo = getPDO();
    ensureCustomersTableExists($pdo);

    // Check if username already exists
    $stmt = $pdo->prepare('SELECT id FROM customers WHERE username = :username LIMIT 1');
    $stmt->execute(['username' => strtolower($username)]);
    if ($stmt->fetch()) {
        jsonResponse([
            'success' => false,
            'errors' => ['username' => 'This username is already taken.'],
        ], 422);
    }

    // Check if email already exists (if provided)
    if ($email !== '') {
        $stmt = $pdo->prepare('SELECT id FROM customers WHERE email = :email LIMIT 1');
        $stmt->execute(['email' => strtolower($email)]);
        if ($stmt->fetch()) {
            jsonResponse([
                'success' => false,
                'errors' => ['email' => 'This email is already registered.'],
            ], 422);
        }
    }

    // Hash password
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);
    if ($passwordHash === false) {
        throw new RuntimeException('Failed to hash password.');
    }

    // Insert customer
    $stmt = $pdo->prepare(
        'INSERT INTO customers (name, username, password_hash, email, phone, address, country, status) 
         VALUES (:name, :username, :password_hash, :email, :phone, :address, :country, :status)'
    );

    $stmt->execute([
        'name' => $name,
        'username' => strtolower($username),
        'password_hash' => $passwordHash,
        'email' => $email !== '' ? strtolower($email) : null,
        'phone' => $phone !== '' ? $phone : null,
        'address' => $address !== '' ? $address : null,
        'country' => $country !== '' ? $country : null,
        'status' => 'active',
    ]);

    $customerId = (int) $pdo->lastInsertId();

    // Fetch the created customer (without password_hash)
    $stmt = $pdo->prepare('SELECT id, name, username, email, phone, address, country, status, created_at FROM customers WHERE id = :id LIMIT 1');
    $stmt->execute(['id' => $customerId]);
    $customer = $stmt->fetch();

    jsonResponse([
        'success' => true,
        'message' => 'Customer account created successfully.',
        'customer' => $customer,
    ], 201);
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 400);
} catch (RuntimeException $e) {
    error_log('Customer signup error: ' . $e->getMessage());
    $errorResponse = ['success' => false, 'message' => $e->getMessage()];
    if ($isDebug && $config) {
        $errorResponse['error'] = $e->getTraceAsString();
    }
    jsonResponse($errorResponse, 500);
} catch (Throwable $e) {
    error_log('Unexpected customer signup error: ' . $e->getMessage());
    $errorResponse = ['success' => false, 'message' => 'Unexpected server error.'];
    if ($isDebug && $config) {
        $errorResponse['error'] = $e->getMessage();
    }
    jsonResponse($errorResponse, 500);
}

