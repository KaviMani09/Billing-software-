<?php

declare(strict_types=1);

require_once __DIR__ . '/../db.php';
require_once __DIR__ . '/../http.php';

header('Content-Type: application/json');

try {
    $config = loadConfig();
    applyCorsHeaders($config);
    handlePreflight(['POST'], ['Content-Type']);
    assertRequestMethod('POST');

    $input = getJsonPayload();

    $username = trim($input['username'] ?? '');
    $email = strtolower(trim($input['email'] ?? ''));
    $password = $input['password'] ?? '';

    $errors = [];

    if ($username === '') {
        $errors['username'] = 'Username is required.';
    } elseif (!preg_match('/^[A-Za-z0-9._@+-]{3,32}$/', $username)) {
        $errors['username'] = 'Username must be 3-32 chars and may use letters, numbers, ., _, -, +, and @.';
    }

    if ($email === '') {
        $errors['email'] = 'Email is required.';
    } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors['email'] = 'Enter a valid email address.';
    }

    if ($password === '') {
        $errors['password'] = 'Password is required.';
    }

    if (!empty($errors)) {
        jsonResponse(['success' => false, 'errors' => $errors], 422);
    }

    $pdo = getPDO();

    ensureAdminTableExists($pdo);

    $stmt = $pdo->prepare('SELECT id, name, username, email, password_hash FROM admin WHERE username = :username LIMIT 1');
    $stmt->execute(['username' => strtolower($username)]);
    $admin = $stmt->fetch();

    if (!$admin) {
        jsonResponse([
            'success' => false,
            'message' => 'Admin account not found. Please check your username.',
        ], 401);
    }
    
    $storedEmail = strtolower((string)($admin['email'] ?? ''));
    if ($storedEmail === '' || $storedEmail !== $email) {
        jsonResponse([
            'success' => false,
            'message' => 'Email does not match our admin records.',
        ], 401);
    }
    
    if (!password_verify($password, $admin['password_hash'])) {
        jsonResponse([
            'success' => false,
            'message' => 'Invalid password. Please check your password and try again.',
        ], 401);
    }

    jsonResponse([
        'success' => true,
        'message' => 'Admin login successful.',
        'user' => [
            'id' => (int) $admin['id'],
            'name' => $admin['name'],
            'username' => $admin['username'],
            'email' => $admin['email'] ?? null,
            'role' => 'admin',
            'isAdmin' => true,
        ],
    ]);
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 400);
} catch (RuntimeException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 500);
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'message' => 'Unexpected server error.'], 500);
}
