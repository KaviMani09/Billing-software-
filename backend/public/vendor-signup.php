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
    $company = trim($input['company'] ?? '');
    $registrationNumber = trim($input['registrationNumber'] ?? '');
    $address = trim($input['address'] ?? '');
    $country = trim($input['country'] ?? '');
    $website = trim($input['website'] ?? '');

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

    // Validate email (required)
    if ($email === '') {
        $errors['email'] = 'Email is required.';
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors['email'] = 'Please provide a valid email address.';
    } elseif (mb_strlen($email) > 150) {
        $errors['email'] = 'Email must be 150 characters or fewer.';
    }

    // Validate phone (optional)
    if ($phone !== '' && mb_strlen($phone) > 40) {
        $errors['phone'] = 'Phone must be 40 characters or fewer.';
    }

    // Validate company (optional)
    if ($company !== '' && mb_strlen($company) > 150) {
        $errors['company'] = 'Company name must be 150 characters or fewer.';
    }

    // Validate registration number (optional)
    if ($registrationNumber !== '' && mb_strlen($registrationNumber) > 100) {
        $errors['registrationNumber'] = 'Registration number must be 100 characters or fewer.';
    }

    // Validate address (optional)
    if ($address !== '' && mb_strlen($address) > 255) {
        $errors['address'] = 'Address must be 255 characters or fewer.';
    }

    // Validate country (optional)
    if ($country !== '' && mb_strlen($country) > 120) {
        $errors['country'] = 'Country must be 120 characters or fewer.';
    }

    // Validate website (optional)
    if ($website !== '') {
        if (mb_strlen($website) > 255) {
            $errors['website'] = 'Website URL must be 255 characters or fewer.';
        } elseif (filter_var($website, FILTER_VALIDATE_URL) === false) {
            $errors['website'] = 'Please provide a valid website URL including protocol (e.g., https://...).';
        }
    }

    if (!empty($errors)) {
        jsonResponse(['success' => false, 'errors' => $errors], 422);
    }

    $pdo = getPDO();
    ensureVendorsTableExists($pdo);

    // Check if username already exists
    $stmt = $pdo->prepare('SELECT id FROM vendors WHERE username = :username LIMIT 1');
    $stmt->execute(['username' => strtolower($username)]);
    if ($stmt->fetch()) {
        jsonResponse([
            'success' => false,
            'errors' => ['username' => 'This username is already taken.'],
        ], 422);
    }

    // Check if email already exists
    $stmt = $pdo->prepare('SELECT id FROM vendors WHERE email = :email LIMIT 1');
    $stmt->execute(['email' => strtolower($email)]);
    if ($stmt->fetch()) {
        jsonResponse([
            'success' => false,
            'errors' => ['email' => 'This email is already registered.'],
        ], 422);
    }

    // Hash password
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);
    if ($passwordHash === false) {
        throw new RuntimeException('Failed to hash password.');
    }

    // Insert vendor
    $stmt = $pdo->prepare(
        'INSERT INTO vendors (name, username, password_hash, email, phone, company, registration_number, address, country, website, status) 
         VALUES (:name, :username, :password_hash, :email, :phone, :company, :registration_number, :address, :country, :website, :status)'
    );

    $stmt->execute([
        'name' => $name,
        'username' => strtolower($username),
        'password_hash' => $passwordHash,
        'email' => strtolower($email),
        'phone' => $phone !== '' ? $phone : null,
        'company' => $company !== '' ? $company : null,
        'registration_number' => $registrationNumber !== '' ? $registrationNumber : null,
        'address' => $address !== '' ? $address : null,
        'country' => $country !== '' ? $country : null,
        'website' => $website !== '' ? $website : null,
        'status' => 'active',
    ]);

    $vendorId = (int) $pdo->lastInsertId();

    // Fetch the created vendor (without password_hash)
    $stmt = $pdo->prepare('SELECT id, name, username, email, phone, company, registration_number, address, country, website, status, created_at FROM vendors WHERE id = :id LIMIT 1');
    $stmt->execute(['id' => $vendorId]);
    $vendor = $stmt->fetch();

    jsonResponse([
        'success' => true,
        'message' => 'Vendor account created successfully.',
        'vendor' => array_merge($vendor ?: [], [
            'role' => 'vendor',
            'dashboard' => '/vendor/dashboard',
        ]),
    ], 201);
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 400);
} catch (RuntimeException $e) {
    error_log('Vendor signup error: ' . $e->getMessage());
    $errorResponse = ['success' => false, 'message' => $e->getMessage()];
    if ($isDebug && $config) {
        $errorResponse['error'] = $e->getTraceAsString();
    }
    jsonResponse($errorResponse, 500);
} catch (Throwable $e) {
    error_log('Unexpected vendor signup error: ' . $e->getMessage());
    $errorResponse = ['success' => false, 'message' => 'Unexpected server error.'];
    if ($isDebug && $config) {
        $errorResponse['error'] = $e->getMessage();
    }
    jsonResponse($errorResponse, 500);
}

