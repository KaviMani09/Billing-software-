<?php

declare(strict_types=1);

require_once __DIR__ . '/../db.php';

header('Content-Type: application/json');

try {
    $config = loadConfig();
    $origin = getAllowedOrigin($config);
    if (!empty($origin)) {
        header("Access-Control-Allow-Origin: {$origin}");
        header('Vary: Origin');
    }

    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type');
        exit;
    }

    $pdo = getPDO();

    // Ensure users table exists
    ensureUsersTableExists($pdo);

    // GET - Fetch all staff
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $id = $_GET['id'] ?? null;
        
        if ($id) {
            // Validate ID is a positive integer
            if (!filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Invalid user ID.']);
                exit;
            }
            
            $id = (int) $id;
            
            // Get single user
            $stmt = $pdo->prepare('SELECT id, name, username, role, email, phone, status, created_at, updated_at FROM users WHERE id = :id LIMIT 1');
            $stmt->execute(['id' => $id]);
            $staff = $stmt->fetch();
            
            if (!$staff) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'User not found.']);
                exit;
            }
            
            echo json_encode(['success' => true, 'staff' => $staff]);
        } else {
            // Get all users (using prepared statement for consistency)
            $stmt = $pdo->prepare('SELECT id, name, username, role, email, phone, status, created_at, updated_at FROM users ORDER BY created_at DESC');
            $stmt->execute();
            $staff = $stmt->fetchAll();
            
            echo json_encode(['success' => true, 'staff' => $staff]);
        }
        exit;
    }

    // POST - Create new staff
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        if (!is_array($input)) {
            throw new InvalidArgumentException('Invalid JSON payload.');
        }

        $name = trim($input['name'] ?? '');
        $username = trim($input['username'] ?? '');
        $password = $input['password'] ?? '';
        $role = trim($input['role'] ?? 'User');
        $email = trim($input['email'] ?? '');
        $phone = trim($input['phone'] ?? '');
        $status = $input['status'] ?? 'active';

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

        if ($email !== '' && mb_strlen($email) > 100) {
            $errors['email'] = 'Email must be 100 characters or fewer.';
        } elseif ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Invalid email format.';
        }

        if ($phone !== '' && !preg_match('/^[\d\s\-\+\(\)]+$/', $phone)) {
            $errors['phone'] = 'Invalid phone number format.';
        }

        if ($role !== '' && mb_strlen($role) > 50) {
            $errors['role'] = 'Role must be 50 characters or fewer.';
        }

        if (!in_array($status, ['active', 'inactive'], true)) {
            $status = 'active';
        }

        if (!empty($errors)) {
            http_response_code(422);
            echo json_encode(['success' => false, 'errors' => $errors]);
            exit;
        }

        // Check if username already exists
        $stmt = $pdo->prepare('SELECT id FROM users WHERE username = :username LIMIT 1');
        $stmt->execute(['username' => strtolower($username)]);
        if ($stmt->fetch()) {
            http_response_code(409);
            echo json_encode([
                'success' => false,
                'errors' => ['username' => 'Username is already taken.'],
            ]);
            exit;
        }

        // Check if email already exists (only if email is provided)
        if ($email !== '') {
            $emailStmt = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
            $emailStmt->execute(['email' => strtolower($email)]);
            if ($emailStmt->fetch()) {
                http_response_code(409);
                echo json_encode([
                    'success' => false,
                    'errors' => ['email' => 'This email address is already taken.'],
                ]);
                exit;
            }
        }

        $hashedPassword = password_hash($password, PASSWORD_DEFAULT);

        $insert = $pdo->prepare(
            'INSERT INTO users (name, username, password_hash, role, email, phone, status) VALUES (:name, :username, :password_hash, :role, :email, :phone, :status)'
        );
        $insert->execute([
            'name' => $name,
            'username' => strtolower($username),
            'password_hash' => $hashedPassword,
            'role' => $role,
            'email' => $email !== '' ? $email : null,
            'phone' => $phone !== '' ? $phone : null,
            'status' => $status,
        ]);

        $staffId = $pdo->lastInsertId();

        // Return the created user (without password)
        $stmt = $pdo->prepare('SELECT id, name, username, role, email, phone, status, created_at, updated_at FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $staffId]);
        $newStaff = $stmt->fetch();

        echo json_encode(['success' => true, 'message' => 'User created successfully.', 'staff' => $newStaff]);
        exit;
    }

    // PUT - Update user
    if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
        $id = $_GET['id'] ?? null;
        if (!$id) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'User ID is required.']);
            exit;
        }
        
        // Validate ID is a positive integer
        if (!filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid user ID.']);
            exit;
        }
        
        $id = (int) $id;

        $input = json_decode(file_get_contents('php://input'), true);
        if (!is_array($input)) {
            throw new InvalidArgumentException('Invalid JSON payload.');
        }

        // Check if staff exists
        $stmt = $pdo->prepare('SELECT id FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Staff member not found.']);
            exit;
        }

        $name = trim($input['name'] ?? '');
        $username = trim($input['username'] ?? '');
        $password = $input['password'] ?? '';
        $role = trim($input['role'] ?? '');
        $email = trim($input['email'] ?? '');
        $phone = trim($input['phone'] ?? '');
        $status = $input['status'] ?? '';

        $errors = [];

        if ($name !== '' && mb_strlen($name) > 120) {
            $errors['name'] = 'Name must be 120 characters or fewer.';
        }

        if ($username !== '' && !preg_match('/^[A-Za-z0-9._@+-]{3,32}$/', $username)) {
            $errors['username'] = 'Username must be 3-32 chars and may use letters, numbers, ., _, -, +, and @.';
        }

        if ($password !== '' && strlen($password) < 8) {
            $errors['password'] = 'Password must be at least 8 characters.';
        } elseif ($password !== '' && strlen($password) > 72) {
            // bcrypt has a 72 character limit
            $errors['password'] = 'Password must be 72 characters or fewer.';
        }

        if ($email !== '' && mb_strlen($email) > 100) {
            $errors['email'] = 'Email must be 100 characters or fewer.';
        } elseif ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Invalid email format.';
        }

        if ($phone !== '' && !preg_match('/^[\d\s\-\+\(\)]+$/', $phone)) {
            $errors['phone'] = 'Invalid phone number format.';
        }

        if ($role !== '' && mb_strlen($role) > 50) {
            $errors['role'] = 'Role must be 50 characters or fewer.';
        }

        if (!empty($errors)) {
            http_response_code(422);
            echo json_encode(['success' => false, 'errors' => $errors]);
            exit;
        }

        // Check if username is being changed and if new username exists
        if ($username !== '') {
            $stmt = $pdo->prepare('SELECT id FROM users WHERE username = :username AND id != :id LIMIT 1');
            $stmt->execute(['username' => strtolower($username), 'id' => $id]);
            if ($stmt->fetch()) {
                http_response_code(409);
                echo json_encode([
                    'success' => false,
                    'errors' => ['username' => 'Username is already taken.'],
                ]);
                exit;
            }
        }

        // Check if email is being changed and if new email exists (only if email is provided)
        if ($email !== '') {
            $emailStmt = $pdo->prepare('SELECT id FROM users WHERE email = :email AND id != :id LIMIT 1');
            $emailStmt->execute(['email' => strtolower($email), 'id' => $id]);
            if ($emailStmt->fetch()) {
                http_response_code(409);
                echo json_encode([
                    'success' => false,
                    'errors' => ['email' => 'This email address is already taken.'],
                ]);
                exit;
            }
        }

        // Build update query dynamically
        $updates = [];
        $params = ['id' => $id];

        if ($name !== '') {
            $updates[] = 'name = :name';
            $params['name'] = $name;
        }
        if ($username !== '') {
            $updates[] = 'username = :username';
            $params['username'] = strtolower($username);
        }
        if ($password !== '') {
            $updates[] = 'password_hash = :password_hash';
            $params['password_hash'] = password_hash($password, PASSWORD_DEFAULT);
        }
        if ($role !== '') {
            $updates[] = 'role = :role';
            $params['role'] = $role;
        }
        // Handle email: update if provided (even if empty string to set to null)
        if (array_key_exists('email', $input)) {
            $updates[] = 'email = :email';
            $params['email'] = ($email !== '') ? $email : null;
        }
        // Handle phone: update if provided (even if empty string to set to null)
        if (array_key_exists('phone', $input)) {
            $updates[] = 'phone = :phone';
            $params['phone'] = ($phone !== '') ? $phone : null;
        }
        if ($status !== '' && in_array($status, ['active', 'inactive'], true)) {
            $updates[] = 'status = :status';
            $params['status'] = $status;
        }

        if (empty($updates)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'No fields to update.']);
            exit;
        }

        $sql = 'UPDATE users SET ' . implode(', ', $updates) . ' WHERE id = :id';
        
        // Validate parameter count matches placeholders
        // Count placeholders in SQL (including :id in WHERE clause)
        preg_match_all('/:(\w+)/', $sql, $matches);
        $placeholders = array_unique($matches[1]);
        $paramKeys = array_keys($params);
        
        // Check if all placeholders have corresponding parameters
        $missingParams = array_diff($placeholders, $paramKeys);
        if (!empty($missingParams)) {
            error_log("SQL Parameter Mismatch: Missing parameters: " . implode(', ', $missingParams));
            error_log("SQL: " . $sql);
            error_log("Params: " . json_encode($paramKeys));
            http_response_code(500);
            echo json_encode(['success' => false, 'message' => 'Internal server error: Parameter mismatch.']);
            exit;
        }
        
        // Check if all parameters have corresponding placeholders
        $extraParams = array_diff($paramKeys, $placeholders);
        if (!empty($extraParams)) {
            error_log("SQL Parameter Mismatch: Extra parameters: " . implode(', ', $extraParams));
            error_log("SQL: " . $sql);
            error_log("Params: " . json_encode($paramKeys));
            // Remove extra parameters to fix the issue
            $params = array_intersect_key($params, array_flip($placeholders));
        }
        
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        // Return updated user
        $stmt = $pdo->prepare('SELECT id, name, username, role, email, phone, status, created_at, updated_at FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $updatedStaff = $stmt->fetch();

        echo json_encode(['success' => true, 'message' => 'User updated successfully.', 'staff' => $updatedStaff]);
        exit;
    }

    // DELETE - Delete user
    if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
        $id = $_GET['id'] ?? null;
        if (!$id) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'User ID is required.']);
            exit;
        }
        
        // Validate ID is a positive integer
        if (!filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid user ID.']);
            exit;
        }
        
        $id = (int) $id;

        // Check if user exists
        $stmt = $pdo->prepare('SELECT id FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'User not found.']);
            exit;
        }

        $delete = $pdo->prepare('DELETE FROM users WHERE id = :id');
        $delete->execute(['id' => $id]);

        echo json_encode(['success' => true, 'message' => 'User deleted successfully.']);
        exit;
    }

    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method Not Allowed']);
} catch (InvalidArgumentException $e) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
} catch (RuntimeException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Unexpected server error.']);
}

