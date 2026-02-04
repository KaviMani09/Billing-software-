<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/http.php';
require_once __DIR__ . '/phone.php';

header('Content-Type: application/json');

const CUSTOMER_STATUSES = ['active', 'prospect', 'archived'];
const USERNAME_PATTERN = '/^[A-Za-z0-9._@+-]{3,32}$/';

function normalizeNullableString(?string $value): ?string
{
    if ($value === null) {
        return null;
    }

    $trimmed = trim($value);
    return $trimmed === '' ? null : $trimmed;
}

function sanitizeCustomerPayload(array $input, bool $isUpdate = false): array
{
    $name = trim((string) ($input['name'] ?? ''));
    if ($name === '') {
        throw new InvalidArgumentException('Name is required.');
    }
    if (mb_strlen($name) > 150) {
        throw new InvalidArgumentException('Name must be 150 characters or fewer.');
    }

    $usernameInput = normalizeNullableString($input['username'] ?? null);
    if ($usernameInput === null) {
        throw new InvalidArgumentException('Username is required.');
    } else {
        if (!preg_match(USERNAME_PATTERN, $usernameInput)) {
            throw new InvalidArgumentException('Username must be 3-32 characters and may only contain letters, numbers, ., _, -, +, and @.');
        }
        $usernameInput = strtolower($usernameInput);
    }

    $password = $input['password'] ?? null;
    $confirmPassword = $input['confirmPassword'] ?? null;
    $passwordHash = null;
    if (!$isUpdate) {
        if ($password === null || $password === '') {
            throw new InvalidArgumentException('Password is required.');
        }
        if ($confirmPassword === null || $confirmPassword === '') {
            throw new InvalidArgumentException('Please confirm the password.');
        }
    }

    if ($password !== null && $password !== '') {
        if (mb_strlen($password) < 8) {
            throw new InvalidArgumentException('Password must be at least 8 characters.');
        }
        if (mb_strlen($password) > 72) {
            throw new InvalidArgumentException('Password must be 72 characters or fewer.');
        }
        if ($password !== $confirmPassword) {
            throw new InvalidArgumentException('Passwords do not match.');
        }

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
        if ($passwordHash === false) {
            throw new RuntimeException('Failed to hash password.');
        }
    }

    $address = normalizeNullableString($input['address'] ?? null);
    if ($address !== null && mb_strlen($address) > 150) {
        throw new InvalidArgumentException('Address must be 150 characters or fewer.');
    }

    $country = normalizeNullableString($input['country'] ?? null);
    if ($country !== null && mb_strlen($country) > 120) {
        throw new InvalidArgumentException('Country must be 120 characters or fewer.');
    }

    $email = normalizeNullableString($input['email'] ?? null);
    if ($email !== null) {
        if (mb_strlen($email) > 150) {
            throw new InvalidArgumentException('Email must be 150 characters or fewer.');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new InvalidArgumentException('Please provide a valid email address.');
        }
        $email = strtolower($email);
    }

    $phone = normalizeNullableString($input['phone'] ?? null);
    if ($phone !== null) {
        $normalizedPhone = normalizePhoneNumber($phone);
        if ($normalizedPhone === '') {
            throw new InvalidArgumentException('Phone number must include digits only (with optional country code).');
        }
        if (mb_strlen($normalizedPhone) > 40) {
            throw new InvalidArgumentException('Phone must be 40 characters or fewer.');
        }
        $phone = $normalizedPhone;
    }

    $whatsappNumber = normalizeNullableString($input['whatsappNumber'] ?? $input['whatsapp_number'] ?? null);
    if ($whatsappNumber !== null) {
        $normalizedWhatsapp = normalizePhoneNumber($whatsappNumber);
        if ($normalizedWhatsapp === '') {
            throw new InvalidArgumentException('WhatsApp number must include digits only (with optional country code).');
        }
        if (mb_strlen($normalizedWhatsapp) > 40) {
            throw new InvalidArgumentException('WhatsApp number must be 40 characters or fewer.');
        }
        $whatsappNumber = $normalizedWhatsapp;
    }

    $status = strtolower(trim((string) ($input['status'] ?? 'active')));
    if (!in_array($status, CUSTOMER_STATUSES, true)) {
        $status = 'active';
    }

    $notes = normalizeNullableString($input['notes'] ?? null);

    return [
        'name' => $name,
        'username' => $usernameInput,
        'password_hash' => $passwordHash,
        'address' => $address,
        'country' => $country,
        'email' => $email,
        'phone' => $phone,
        'whatsapp_number' => $whatsappNumber,
        'status' => $status,
        'notes' => $notes,
    ];
}

function ensureUniqueCustomerValue(PDO $pdo, string $column, ?string $value, ?int $ignoreId = null, string $message = 'Value already exists.'): void
{
    if ($value === null) {
        return;
    }

    $query = "SELECT id FROM customers WHERE {$column} = :value";
    $params = ['value' => $value];

    if ($ignoreId !== null) {
        $query .= ' AND id <> :id';
        $params['id'] = $ignoreId;
    }

    $stmt = $pdo->prepare($query);
    $stmt->execute($params);
    if ($stmt->fetch(PDO::FETCH_ASSOC)) {
        throw new InvalidArgumentException($message);
    }
}

function fetchCustomerById(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare('SELECT id, name, username, address, country, email, phone, whatsapp_number, status, notes, created_at, updated_at FROM customers WHERE id = :id LIMIT 1');
    $stmt->execute(['id' => $id]);
    $customer = $stmt->fetch();
    return $customer ?: null;
}

try {
    $config = loadConfig();
    applyCorsHeaders($config);
    handlePreflight(['GET', 'POST', 'PUT', 'DELETE'], ['Content-Type']);

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    assertRequestMethod('GET', 'POST', 'PUT', 'DELETE');

    $pdo = getPDO();
    ensureCustomersTableExists($pdo);

    if ($method === 'GET') {
        // Fetch a single customer by id – used for auto-fill in invoice forms
        $id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
        if ($id > 0) {
            $customer = fetchCustomerById($pdo, $id);
            if ($customer === null) {
                jsonResponse(['success' => false, 'message' => 'Customer not found.'], 404);
            }

            jsonResponse([
                'success' => true,
                'customer' => $customer,
            ]);
        }

        $summary = strtolower(trim((string) ($_GET['summary'] ?? '')));
        if ($summary === 'counts') {
            $countStmt = $pdo->query('SELECT COUNT(*) AS total FROM customers');
            $counts = $countStmt->fetch(PDO::FETCH_ASSOC) ?: ['total' => 0];

            jsonResponse([
                'success' => true,
                'counts' => [
                    'total' => (int) ($counts['total'] ?? 0),
                ],
            ]);
        }

        $search = trim((string) ($_GET['search'] ?? ''));
        $query = 'SELECT id, name, username, address, country, email, phone, whatsapp_number, status, notes, created_at, updated_at FROM customers';
        $params = [];

        if ($search !== '') {
            $query .= ' WHERE name LIKE :term1 OR address LIKE :term2 OR country LIKE :term3 OR email LIKE :term4';
            $params['term1'] = '%' . $search . '%';
            $params['term2'] = '%' . $search . '%';
            $params['term3'] = '%' . $search . '%';
            $params['term4'] = '%' . $search . '%';
        }

        $query .= ' ORDER BY created_at DESC';
        $stmt = $pdo->prepare($query);
        $stmt->execute($params);
        $customers = $stmt->fetchAll();

        jsonResponse([
            'success' => true,
            'customers' => $customers,
        ]);
    }

    if ($method === 'POST') {
        $data = sanitizeCustomerPayload(getJsonPayload(), false);

        ensureUniqueCustomerValue($pdo, 'username', $data['username'], null, 'This username is already taken.');
        ensureUniqueCustomerValue($pdo, 'email', $data['email'], null, 'This email is already registered.');

        $stmt = $pdo->prepare(
            'INSERT INTO customers (name, username, password_hash, address, country, email, phone, whatsapp_number, status, notes) 
             VALUES (:name, :username, :password_hash, :address, :country, :email, :phone, :whatsapp_number, :status, :notes)'
        );
        $stmt->execute($data);

        $customer = fetchCustomerById($pdo, (int) $pdo->lastInsertId());

        jsonResponse([
            'success' => true,
            'message' => 'Customer created successfully.',
            'customer' => $customer,
        ], 201);
    }

    if ($method === 'PUT') {
        $id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
        if ($id <= 0) {
            jsonResponse(['success' => false, 'message' => 'Customer id is required.'], 400);
        }

        if (!fetchCustomerById($pdo, $id)) {
            jsonResponse(['success' => false, 'message' => 'Customer not found.'], 404);
        }

        $data = sanitizeCustomerPayload(getJsonPayload(), true);
        $data['id'] = $id;

        ensureUniqueCustomerValue($pdo, 'username', $data['username'], $id, 'This username is already taken.');
        ensureUniqueCustomerValue($pdo, 'email', $data['email'], $id, 'This email is already registered.');

        $setParts = [
            'name = :name',
            'username = :username',
            'address = :address',
            'country = :country',
            'email = :email',
            'phone = :phone',
            'status = :status',
            'notes = :notes',
            'whatsapp_number = :whatsapp_number',
        ];

        if ($data['password_hash'] !== null) {
            $setParts[] = 'password_hash = :password_hash';
        } else {
            unset($data['password_hash']);
        }

        $stmt = $pdo->prepare(
            'UPDATE customers 
             SET ' . implode(', ', $setParts) . ' 
             WHERE id = :id'
        );
        $stmt->execute($data);

        $customer = fetchCustomerById($pdo, $id);

        jsonResponse([
            'success' => true,
            'message' => 'Customer updated successfully.',
            'customer' => $customer,
        ]);
    }

    if ($method === 'DELETE') {
        $id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
        if ($id <= 0) {
            jsonResponse(['success' => false, 'message' => 'Customer id is required.'], 400);
        }

        $stmt = $pdo->prepare('DELETE FROM customers WHERE id = :id');
        $stmt->execute(['id' => $id]);

        if ($stmt->rowCount() === 0) {
            jsonResponse(['success' => false, 'message' => 'Customer not found.'], 404);
        }

        jsonResponse([
            'success' => true,
            'message' => 'Customer deleted successfully.',
        ]);
    }
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 422);
} catch (RuntimeException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 500);
} catch (Throwable $e) {
    jsonResponse(['success' => false, 'message' => 'Unexpected server error.'], 500);
}


