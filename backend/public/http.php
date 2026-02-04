<?php

declare(strict_types=1);

function assertRequestMethod(string ...$allowedMethods): void
{
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!in_array($method, $allowedMethods, true)) {
        jsonResponse(['success' => false, 'message' => 'Method Not Allowed'], 405);
    }
}

function handlePreflight(array $allowedMethods = ['POST'], array $allowedHeaders = ['Content-Type']): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'OPTIONS') {
        return;
    }

    header('Access-Control-Allow-Methods: ' . implode(', ', $allowedMethods));
    header('Access-Control-Allow-Headers: ' . implode(', ', $allowedHeaders));
    header('Access-Control-Max-Age: 86400');
    exit;
}

function applyCorsHeaders(array $config): void
{
    if (!function_exists('getAllowedOrigin')) {
        return;
    }

    $origin = getAllowedOrigin($config);
    if (!empty($origin)) {
        header("Access-Control-Allow-Origin: {$origin}");
        header('Vary: Origin');
    }
}

function getJsonPayload(): array
{
    $raw = file_get_contents('php://input');
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        throw new InvalidArgumentException('Invalid JSON payload.');
    }

    return $data;
}

function jsonResponse(array $payload, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($payload);
    exit;
}


