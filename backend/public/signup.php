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

    $name = trim($input['name'] ?? '');
    $username = trim($input['username'] ?? '');
    $password = $input['password'] ?? '';
    $email = trim($input['email'] ?? '');

    $errors = [];

    if ($name === '') {
        $errors['name'] = 'Name is required.';
    } elseif (mb_strlen($name) > 120) {
        $errors['name'] = 'Name must be 120 characters or fewer.';
    }

    if ($username === '') {
        $errors['username'] = 'Username is required.';
    } elseif (!preg_match('/^[A-Za-z0-9._@+-]{3,32}$/', $username)) {
        $errors['username'] = 'Username must be 3-32 chars and may use letters, numbers, ., _, -, +, and @.';
    }

    if ($password === '') {
        $errors['password'] = 'Password is required.';
    } elseif (strlen($password) < 8) {
        $errors['password'] = 'Password must be at least 8 characters.';
    } elseif (strlen($password) > 72) {
        // bcrypt has a 72 character limit
        $errors['password'] = 'Password must be 72 characters or fewer.';
    }

    // Email is optional, but if provided, validate it
    if ($email !== '') {
        if (mb_strlen($email) > 100) {
            $errors['email'] = 'Email must be 100 characters or fewer.';
        } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Please enter a valid email address.';
        }
    }

    if (!empty($errors)) {
        jsonResponse(['success' => false, 'errors' => $errors], 422);
    }

    $pdo = getPDO();
    
    // Ensure users table exists (creates it if it doesn't)
    ensureUsersTableExists($pdo);

    // Check if username already exists
    $stmt = $pdo->prepare('SELECT id FROM users WHERE username = :username LIMIT 1');
    $stmt->execute(['username' => strtolower($username)]);
    if ($stmt->fetch()) {
        jsonResponse([
            'success' => false,
            'errors' => ['username' => 'Username is already taken.'],
        ], 409);
    }

    // Check if email already exists (only if email is provided)
    if ($email !== '') {
        $emailStmt = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
        $emailStmt->execute(['email' => strtolower($email)]);
        if ($emailStmt->fetch()) {
            jsonResponse([
                'success' => false,
                'errors' => ['email' => 'This email address is already taken.'],
            ], 409);
        }
    }

    $hashedPassword = password_hash($password, PASSWORD_DEFAULT);

    $insert = $pdo->prepare(
        'INSERT INTO users (name, username, password_hash, email) VALUES (:name, :username, :password_hash, :email)'
    );
    $insert->execute([
        'name' => $name,
        'username' => strtolower($username),
        'password_hash' => $hashedPassword,
        'email' => $email !== '' ? strtolower($email) : null,
    ]);

    jsonResponse(['success' => true, 'message' => 'Registration successful.']);
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 400);
} catch (RuntimeException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 500);
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'message' => 'Unexpected server error.'], 500);
}

