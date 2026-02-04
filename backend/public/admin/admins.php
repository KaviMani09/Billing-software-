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

    // Ensure admin table exists
    ensureAdminTableExists($pdo);

    // GET - Fetch all admins
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $id = $_GET['id'] ?? null;
        
        if ($id) {
            // Validate ID is a positive integer
            if (!filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]])) {
                http_response_code(400);
                echo json_encode(['success' => false, 'message' => 'Invalid admin ID.']);
                exit;
            }
            
            $id = (int) $id;
            
            // Get single admin
            $stmt = $pdo->prepare('SELECT id, name, username, email, created_at, updated_at FROM admin WHERE id = :id LIMIT 1');
            $stmt->execute(['id' => $id]);
            $admin = $stmt->fetch();
            
            if (!$admin) {
                http_response_code(404);
                echo json_encode(['success' => false, 'message' => 'Admin not found.']);
                exit;
            }
            
            echo json_encode(['success' => true, 'admin' => $admin]);
        } else {
            // Get all admins
            $stmt = $pdo->prepare('SELECT id, name, username, email, created_at, updated_at FROM admin ORDER BY created_at DESC');
            $stmt->execute();
            $admins = $stmt->fetchAll();
            
            echo json_encode(['success' => true, 'admins' => $admins]);
        }
        exit;
    }

    // POST - Create new admin
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        if (!is_array($input)) {
            throw new InvalidArgumentException('Invalid JSON payload.');
        }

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
                $errors['email'] = 'Invalid email format.';
            }
        }

        if (!empty($errors)) {
            http_response_code(422);
            echo json_encode(['success' => false, 'errors' => $errors]);
            exit;
        }

        // Check if username already exists
        $stmt = $pdo->prepare('SELECT id FROM admin WHERE username = :username LIMIT 1');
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
            $emailStmt = $pdo->prepare('SELECT id FROM admin WHERE email = :email LIMIT 1');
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
            'INSERT INTO admin (name, username, password_hash, email) VALUES (:name, :username, :password_hash, :email)'
        );
        $insert->execute([
            'name' => $name,
            'username' => strtolower($username),
            'password_hash' => $hashedPassword,
            'email' => $email !== '' ? strtolower($email) : null,
        ]);

        $adminId = $pdo->lastInsertId();

        // Return the created admin (without password)
        $stmt = $pdo->prepare('SELECT id, name, username, email, created_at, updated_at FROM admin WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $adminId]);
        $newAdmin = $stmt->fetch();

        echo json_encode([
            'success' => true,
            'message' => 'Admin created successfully.',
            'admin' => $newAdmin,
        ]);
        exit;
    }

    // PUT - Update admin
    if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
        $id = $_GET['id'] ?? null;
        if (!$id) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Admin ID is required.']);
            exit;
        }
        
        // Validate ID is a positive integer
        if (!filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid admin ID.']);
            exit;
        }
        
        $id = (int) $id;

        $input = json_decode(file_get_contents('php://input'), true);
        if (!is_array($input)) {
            throw new InvalidArgumentException('Invalid JSON payload.');
        }

        // Check if admin exists
        $stmt = $pdo->prepare('SELECT id FROM admin WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Admin not found.']);
            exit;
        }

        $name = trim($input['name'] ?? '');
        $username = trim($input['username'] ?? '');
        $password = $input['password'] ?? '';
        $email = trim($input['email'] ?? '');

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
            $errors['password'] = 'Password must be 72 characters or fewer.';
        }

        if ($email !== '' && mb_strlen($email) > 100) {
            $errors['email'] = 'Email must be 100 characters or fewer.';
        } elseif ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Invalid email format.';
        }

        if (!empty($errors)) {
            http_response_code(422);
            echo json_encode(['success' => false, 'errors' => $errors]);
            exit;
        }

        // Check if username is being changed and if new username exists
        if ($username !== '') {
            $stmt = $pdo->prepare('SELECT id FROM admin WHERE username = :username AND id != :id LIMIT 1');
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

        // Check if email is being changed and if new email exists
        if ($email !== '') {
            $emailStmt = $pdo->prepare('SELECT id FROM admin WHERE email = :email AND id != :id LIMIT 1');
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
        // Handle email: update if provided (even if empty string to set to null)
        if (array_key_exists('email', $input)) {
            $updates[] = 'email = :email';
            $params['email'] = ($email !== '') ? strtolower($email) : null;
        }

        if (empty($updates)) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'No fields to update.']);
            exit;
        }

        $sql = 'UPDATE admin SET ' . implode(', ', $updates) . ' WHERE id = :id';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        // Return updated admin
        $stmt = $pdo->prepare('SELECT id, name, username, email, created_at, updated_at FROM admin WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $updatedAdmin = $stmt->fetch();

        echo json_encode(['success' => true, 'message' => 'Admin updated successfully.', 'admin' => $updatedAdmin]);
        exit;
    }

    // DELETE - Delete admin
    if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
        $id = $_GET['id'] ?? null;
        if (!$id) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Admin ID is required.']);
            exit;
        }
        
        // Validate ID is a positive integer
        if (!filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]])) {
            http_response_code(400);
            echo json_encode(['success' => false, 'message' => 'Invalid admin ID.']);
            exit;
        }
        
        $id = (int) $id;

        // Check if admin exists
        $stmt = $pdo->prepare('SELECT id FROM admin WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) {
            http_response_code(404);
            echo json_encode(['success' => false, 'message' => 'Admin not found.']);
            exit;
        }

        $delete = $pdo->prepare('DELETE FROM admin WHERE id = :id');
        $delete->execute(['id' => $id]);

        echo json_encode(['success' => true, 'message' => 'Admin deleted successfully.']);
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

