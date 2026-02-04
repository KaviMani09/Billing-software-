<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/http.php';
require_once __DIR__ . '/invoice_pdf.php';

/**
 * Normalize a numeric input into a non‑negative float.
 */
function clampCurrency($value): float
{
    $number = is_numeric($value) ? (float) $value : 0.0;
    if (!is_finite($number) || $number < 0) {
        return 0.0;
    }
    return $number;
}

function calcDiscount(float $base, string $type, float $value): float
{
    $base = clampCurrency($base);
    $value = clampCurrency($value);
    if ($base <= 0 || $value <= 0) {
        return 0.0;
    }
    if ($type === 'fixed') {
        return min($value, $base);
    }
    return ($base * $value) / 100.0;
}

function calcTax(float $base, string $type, float $value): float
{
    $base = clampCurrency($base);
    $value = clampCurrency($value);
    if ($base <= 0 || $value <= 0) {
        return 0.0;
    }
    if ($type === 'fixed') {
        return $value;
    }
    return ($base * $value) / 100.0;
}

/**
 * Compute invoice totals in a way that mirrors the React `computeInvoiceTotals` helper.
 */
function computeInvoiceTotals(array $invoice, array $items): array
{
    $subtotal = 0.0;
    $itemDiscountTotal = 0.0;
    $itemTaxTotal = 0.0;

    $normalizedItems = [];

    foreach ($items as $index => $item) {
        $quantity = clampCurrency($item['quantity'] ?? 0);
        $unitPrice = clampCurrency($item['unit_price'] ?? 0);
        $lineSubtotal = $quantity * $unitPrice;

        $discount = calcDiscount(
            $lineSubtotal,
            (string) ($item['discount_type'] ?? 'percent'),
            clampCurrency($item['discount_value'] ?? 0)
        );

        $taxableBase = max(0.0, $lineSubtotal - $discount);

        $tax = calcTax(
            $taxableBase,
            (string) ($item['tax_type'] ?? 'percent'),
            clampCurrency($item['tax_value'] ?? 0)
        );

        $lineTotal = max(0.0, $taxableBase + $tax);

        $subtotal += $lineSubtotal;
        $itemDiscountTotal += $discount;
        $itemTaxTotal += $tax;

        $normalizedItems[] = array_merge($item, [
            'position' => (int) ($item['position'] ?? ($index + 1)),
            'quantity' => $quantity,
            'unit_price' => $unitPrice,
            'lineSubtotal' => round($lineSubtotal, 2),
            'lineDiscount' => round($discount, 2),
            'lineTax' => round($tax, 2),
            'lineTotal' => round($lineTotal, 2),
        ]);
    }

    $netAfterItemDiscount = max(0.0, $subtotal - $itemDiscountTotal);

    $invoiceDiscount = calcDiscount(
        $netAfterItemDiscount,
        (string) ($invoice['discount_type'] ?? 'percent'),
        clampCurrency($invoice['discount_value'] ?? 0)
    );

    $baseAfterInvoiceDiscount = max(0.0, $netAfterItemDiscount - $invoiceDiscount);

    $invoiceTax = calcTax(
        $baseAfterInvoiceDiscount,
        (string) ($invoice['tax_type'] ?? 'percent'),
        clampCurrency($invoice['tax_value'] ?? 0)
    );

    $grandTotal = max(0.0, $baseAfterInvoiceDiscount + $invoiceTax);

    return [
        'items' => $normalizedItems,
        'subtotal' => round($subtotal, 2),
        'itemDiscountTotal' => round($itemDiscountTotal, 2),
        'itemTaxTotal' => round($itemTaxTotal, 2),
        'invoiceDiscount' => round($invoiceDiscount, 2),
        'invoiceTax' => round($invoiceTax, 2),
        'totalDiscount' => round($itemDiscountTotal + $invoiceDiscount, 2),
        'totalTax' => round($itemTaxTotal + $invoiceTax, 2),
        'grandTotal' => round($grandTotal, 2),
        'netAfterItemDiscount' => round($netAfterItemDiscount, 2),
        'baseAfterInvoiceDiscount' => round($baseAfterInvoiceDiscount, 2),
    ];
}

function getInvoiceStatusCounts(PDO $pdo): array
{
    $stmt = $pdo->query('SELECT status, COUNT(*) AS total FROM invoices GROUP BY status');

    $statuses = [
        'draft' => 0,
        'pending' => 0,
        'paid' => 0,
        'overdue' => 0,
    ];

    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $status = strtolower((string) ($row['status'] ?? ''));
        if ($status !== '' && array_key_exists($status, $statuses)) {
            $statuses[$status] = (int) ($row['total'] ?? 0);
        }
    }

    $paid = $statuses['paid'] ?? 0;
    $unpaid = ($statuses['draft'] ?? 0) + ($statuses['pending'] ?? 0) + ($statuses['overdue'] ?? 0);
    $total = array_sum($statuses);

    return [
        'paid' => $paid,
        'unpaid' => $unpaid,
        'total' => $total,
        'byStatus' => $statuses,
    ];
}

/**
 * Parse REST‑style paths such as:
 *   /invoices.php
 *   /invoices.php/123
 *   /invoices.php/123/status
 *   /invoices.php/next-number
 */
function parseInvoiceRoute(): array
{
    $uri = $_SERVER['REQUEST_URI'] ?? '';
    $path = parse_url($uri, PHP_URL_PATH) ?: '';
    $script = $_SERVER['SCRIPT_NAME'] ?? '/invoices.php';

    // Strip everything up to and including invoices.php
    $baseName = basename($script);
    $pos = strpos($path, $baseName);
    $suffix = $pos === false ? '' : substr($path, $pos + strlen($baseName));

    $segments = array_values(array_filter(explode('/', trim((string) $suffix, '/'))));

    $id = null;
    $action = null;

    if (isset($segments[0])) {
        if ($segments[0] === 'next-number') {
            $action = 'next-number';
        } elseif (ctype_digit($segments[0])) {
            $id = (int) $segments[0];
            $action = $segments[1] ?? null;
        }
    }

    return [$id, $action];
}

function buildServerBaseUrl(): string
{
    $isSecure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['SERVER_PORT'] ?? 80) == 443);
    $scheme = $isSecure ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    return $scheme . '://' . $host;
}

function buildInvoiceDownloadUrl(int $invoiceId): string
{
    $scriptName = $_SERVER['SCRIPT_NAME'] ?? '/invoices.php';
    return rtrim(buildServerBaseUrl(), '/') . $scriptName . '?id=' . $invoiceId . '&format=pdf';
}

function formatInvoiceMessage(string $template, array $invoice, string $downloadUrl): string
{
    $default = sprintf(
        'Your invoice %s totaling ₹%s is ready.',
        $invoice['invoiceNumber'] ?? '',
        number_format((float) ($invoice['totals']['grandTotal'] ?? 0), 2)
    );

    $message = trim($template) !== '' ? trim($template) : $default;
    if (stripos($message, $downloadUrl) === false) {
        $message .= ' Download: ' . $downloadUrl;
    }

    return $message;
}

/**
 * Convert raw JSON payload into a sanitized invoice structure for inserts/updates.
 */
function sanitizeInvoicePayload(array $payload): array
{
    $invoiceNumber = trim((string) ($payload['invoiceNumber'] ?? ''));
    if ($invoiceNumber === '') {
        throw new InvalidArgumentException('Invoice number is required.');
    }

    $clientId = (int) ($payload['clientId'] ?? 0);
    if ($clientId <= 0) {
        throw new InvalidArgumentException('Client id is required.');
    }

    $issueDate = (string) ($payload['issueDate'] ?? '');
    $dueDate = (string) ($payload['dueDate'] ?? '');
    if ($issueDate === '' || $dueDate === '') {
        throw new InvalidArgumentException('Issue date and due date are required.');
    }

    $status = (string) ($payload['status'] ?? 'draft');
    $allowedStatuses = ['draft', 'pending', 'paid', 'overdue'];
    if (!in_array($status, $allowedStatuses, true)) {
        $status = 'draft';
    }

    $discountType = (string) ($payload['discountType'] ?? 'percent');
    $taxType = (string) ($payload['taxType'] ?? 'percent');

    $items = $payload['items'] ?? [];
    if (!is_array($items) || count($items) === 0) {
        throw new InvalidArgumentException('At least one invoice line item is required.');
    }

    $normalizedItems = [];
    foreach ($items as $index => $item) {
        $description = trim((string) ($item['description'] ?? ''));
        if ($description === '') {
            throw new InvalidArgumentException('Each line item must have a description.');
        }

        $quantity = clampCurrency($item['quantity'] ?? 0);
        $unitPrice = clampCurrency($item['unitPrice'] ?? 0);
        if ($quantity <= 0) {
            throw new InvalidArgumentException('Line item quantity must be greater than zero.');
        }

        $normalizedItems[] = [
            'position' => (int) ($item['position'] ?? ($index + 1)),
            'description' => $description,
            'quantity' => $quantity,
            'unit_price' => $unitPrice,
            'discount_type' => (string) ($item['discountType'] ?? 'percent'),
            'discount_value' => clampCurrency($item['discountValue'] ?? 0),
            'tax_type' => (string) ($item['taxType'] ?? 'percent'),
            'tax_value' => clampCurrency($item['taxValue'] ?? 0),
        ];
    }

    return [
        'invoice' => [
            'client_id' => $clientId,
            'invoice_number' => $invoiceNumber,
            'issue_date' => date('Y-m-d H:i:s', strtotime($issueDate)),
            'due_date' => date('Y-m-d H:i:s', strtotime($dueDate)),
            'status' => $status,
            'company_name' => trim((string) ($payload['companyName'] ?? '')) ?: null,
            'company_logo' => $payload['companyLogo'] ?? null,
            'company_address' => trim((string) ($payload['companyAddress'] ?? '')) ?: null,
            'company_phone' => trim((string) ($payload['companyPhone'] ?? '')) ?: null,
            'company_business_number' => trim((string) ($payload['companyBusinessNumber'] ?? '')) ?: null,
            'company_website' => trim((string) ($payload['companyWebsite'] ?? '')) ?: null,
            'company_owner' => trim((string) ($payload['companyOwner'] ?? '')) ?: null,
            'signature_image' => $payload['signatureImage'] ?? null,
            'discount_type' => $discountType,
            'discount_value' => clampCurrency($payload['discountValue'] ?? 0),
            'tax_type' => $taxType,
            'tax_value' => clampCurrency($payload['taxValue'] ?? 0),
            'notes' => trim((string) ($payload['notes'] ?? '')) ?: null,
            // payment_link is controlled by the payment-link endpoint
        ],
        'items' => $normalizedItems,
    ];
}

function fetchInvoiceById(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare('
        SELECT i.*, c.name AS client_name, c.email AS client_email, c.phone AS client_phone, c.whatsapp_number AS client_whatsapp_number, c.address AS client_address, c.country AS client_country
        FROM invoices i
        JOIN customers c ON c.id = i.client_id
        WHERE i.id = :id
        LIMIT 1
    ');
    $stmt->execute(['id' => $id]);
    $invoice = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$invoice) {
        return null;
    }

    $itemsStmt = $pdo->prepare('SELECT * FROM invoice_items WHERE invoice_id = :id ORDER BY position ASC, id ASC');
    $itemsStmt->execute(['id' => $id]);
    $items = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);

    $totals = computeInvoiceTotals($invoice, $items);

    // Fetch send history
    $sendHistoryStmt = $pdo->prepare('SELECT * FROM invoice_send_history WHERE invoice_id = :id ORDER BY sent_at DESC');
    $sendHistoryStmt->execute(['id' => $id]);
    $sendHistory = $sendHistoryStmt->fetchAll(PDO::FETCH_ASSOC);

    return [
        'id' => (int) $invoice['id'],
        'clientId' => (int) $invoice['client_id'],
        'invoiceNumber' => $invoice['invoice_number'],
        'issueDate' => $invoice['issue_date'],
        'dueDate' => $invoice['due_date'],
        'status' => $invoice['status'],
        'companyName' => $invoice['company_name'],
        'companyLogo' => $invoice['company_logo'],
        'companyAddress' => $invoice['company_address'] ?? null,
        'companyPhone' => $invoice['company_phone'] ?? null,
        'companyBusinessNumber' => $invoice['company_business_number'] ?? null,
        'companyWebsite' => $invoice['company_website'] ?? null,
        'companyOwner' => $invoice['company_owner'] ?? null,
        'signatureImage' => $invoice['signature_image'] ?? null,
        'discountType' => $invoice['discount_type'],
        'discountValue' => (float) $invoice['discount_value'],
        'taxType' => $invoice['tax_type'],
        'taxValue' => (float) $invoice['tax_value'],
        'notes' => $invoice['notes'],
        'paymentLink' => $invoice['payment_link'],
        'year' => (int) date('Y', strtotime($invoice['issue_date'])),
        'sendHistory' => array_map(function (array $entry): array {
            return [
                'id' => (int) $entry['id'],
                'channel' => $entry['channel'],
                'recipient' => $entry['recipient'],
                'messageTemplate' => $entry['message_template'],
                'sentAt' => $entry['sent_at'],
            ];
        }, $sendHistory),
        'client' => [
            'id' => (int) $invoice['client_id'],
            'name' => $invoice['client_name'],
            'email' => $invoice['client_email'],
            'phone' => $invoice['client_phone'],
            'whatsappNumber' => $invoice['client_whatsapp_number'],
            'address' => $invoice['client_address'],
            'country' => $invoice['client_country'],
        ],
        'items' => array_map(function (array $item): array {
            return [
                'id' => (int) $item['id'],
                'description' => $item['description'],
                'quantity' => (float) $item['quantity'],
                'unitPrice' => (float) $item['unit_price'],
                'discountType' => $item['discount_type'],
                'discountValue' => (float) $item['discount_value'],
                'taxType' => $item['tax_type'],
                'taxValue' => (float) $item['tax_value'],
                'position' => (int) $item['position'],
            ];
        }, $totals['items']),
        'totals' => [
            'subtotal' => $totals['subtotal'],
            'discount' => $totals['totalDiscount'],
            'tax' => $totals['totalTax'],
            'grandTotal' => $totals['grandTotal'],
        ],
    ];
}

try {
    $config = loadConfig();
    applyCorsHeaders($config);
    handlePreflight(['GET', 'POST', 'PUT', 'DELETE', 'PATCH'], ['Content-Type']);

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    assertRequestMethod('GET', 'POST', 'PUT', 'DELETE', 'PATCH');

    [$invoiceId, $action] = parseInvoiceRoute();

    $pdo = getPDO();
    ensureCustomersTableExists($pdo);
    ensureInvoicesTablesExist($pdo);

    if ($method === 'GET') {
        $summary = strtolower(trim((string) ($_GET['summary'] ?? '')));
        if ($summary === 'status-counts') {
            $counts = getInvoiceStatusCounts($pdo);
            jsonResponse([
                'success' => true,
                'counts' => $counts,
            ]);
        }

        // Handle PDF/Excel download requests
        // Check both query parameter and path for invoice ID
        $format = trim((string) ($_GET['format'] ?? ''));
        $idFromQuery = isset($_GET['id']) ? (int) $_GET['id'] : null;
        $downloadInvoiceId = $invoiceId ?? $idFromQuery;
        
        if ($downloadInvoiceId !== null && in_array($format, ['pdf', 'excel'], true)) {
            // Clean all output buffers to prevent corruption
            while (ob_get_level()) {
                ob_end_clean();
            }
            
            $invoice = fetchInvoiceById($pdo, $downloadInvoiceId);
            if ($invoice === null) {
                // Clean buffers before JSON response
                while (ob_get_level()) {
                    ob_end_clean();
                }
                jsonResponse(['success' => false, 'message' => 'Invoice not found.'], 404);
                exit;
            }

            if ($format === 'pdf') {
                require_once __DIR__ . '/invoice_pdf.php';
                generateInvoicePdf($invoice);
                exit;
            } elseif ($format === 'excel') {
                require_once __DIR__ . '/invoice_excel.php';
                generateInvoiceExcel($invoice);
                exit;
            }
        }

        // /invoices.php/next-number
        if ($action === 'next-number') {
            $year = isset($_GET['year']) ? (int) $_GET['year'] : (int) date('Y');
            if ($year < 2000 || $year > 2100) {
                $year = (int) date('Y');
            }

            $prefix = 'INV-' . $year . '-';
            $stmt = $pdo->prepare('SELECT invoice_number FROM invoices WHERE invoice_number LIKE :prefix ORDER BY invoice_number DESC LIMIT 1');
            $stmt->execute(['prefix' => $prefix . '%']);
            $last = $stmt->fetch(PDO::FETCH_ASSOC);

            $nextSequence = 1;
            if ($last && isset($last['invoice_number'])) {
                $parts = explode('-', $last['invoice_number']);
                $maybeNumber = end($parts);
                if (ctype_digit($maybeNumber)) {
                    $nextSequence = ((int) $maybeNumber) + 1;
                }
            }

            $next = sprintf('%s%04d', $prefix, $nextSequence);

            jsonResponse([
                'success' => true,
                'data' => ['invoiceNumber' => $next],
            ]);
        }

        // /invoices.php/{id}
        if ($invoiceId !== null && $action === null) {
            $invoice = fetchInvoiceById($pdo, $invoiceId);
            if ($invoice === null) {
                jsonResponse(['success' => false, 'message' => 'Invoice not found.'], 404);
            }

            jsonResponse([
                'success' => true,
                'data' => $invoice,
            ]);
        }

        // List invoices with filters
        $search = trim((string) ($_GET['search'] ?? ''));
        $status = trim((string) ($_GET['status'] ?? ''));
        $clientId = isset($_GET['clientId']) && $_GET['clientId'] !== '' ? (int) $_GET['clientId'] : null;
        $year = isset($_GET['year']) && $_GET['year'] !== '' ? (int) $_GET['year'] : null;
        $from = trim((string) ($_GET['from'] ?? ''));
        $to = trim((string) ($_GET['to'] ?? ''));

        $query = '
            SELECT i.*, c.name AS client_name, c.email AS client_email, c.phone AS client_phone, c.whatsapp_number AS client_whatsapp_number, c.address AS client_address, c.country AS client_country
            FROM invoices i
            JOIN customers c ON c.id = i.client_id
        ';

        $conditions = [];
        $params = [];

        if ($search !== '') {
            $conditions[] = '(i.invoice_number LIKE :term1 OR c.name LIKE :term2 OR c.country LIKE :term3)';
            $params['term1'] = '%' . $search . '%';
            $params['term2'] = '%' . $search . '%';
            $params['term3'] = '%' . $search . '%';
        }

        if ($status !== '') {
            $conditions[] = 'i.status = :status';
            $params['status'] = $status;
        }

        if ($clientId !== null) {
            $conditions[] = 'i.client_id = :client_id';
            $params['client_id'] = $clientId;
        }

        if ($year !== null) {
            $conditions[] = 'YEAR(i.issue_date) = :year';
            $params['year'] = $year;
        }

        if ($from !== '') {
            $conditions[] = 'DATE(i.issue_date) >= :from';
            $params['from'] = $from;
        }

        if ($to !== '') {
            $conditions[] = 'DATE(i.issue_date) <= :to';
            $params['to'] = $to;
        }

        if (!empty($conditions)) {
            $query .= ' WHERE ' . implode(' AND ', $conditions);
        }

        $query .= ' ORDER BY i.issue_date DESC, i.id DESC';

        $stmt = $pdo->prepare($query);
        $stmt->execute($params);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $result = [];
        foreach ($rows as $row) {
            $itemsStmt = $pdo->prepare('SELECT * FROM invoice_items WHERE invoice_id = :id ORDER BY position ASC, id ASC');
            $itemsStmt->execute(['id' => $row['id']]);
            $items = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);
            $totals = computeInvoiceTotals($row, $items);

            $result[] = [
                'id' => (int) $row['id'],
                'clientId' => (int) $row['client_id'],
                'invoiceNumber' => $row['invoice_number'],
                'issueDate' => $row['issue_date'],
                'dueDate' => $row['due_date'],
                'status' => $row['status'],
                'companyName' => $row['company_name'],
                'companyLogo' => $row['company_logo'],
                'companyAddress' => $row['company_address'] ?? null,
                'companyPhone' => $row['company_phone'] ?? null,
                'companyBusinessNumber' => $row['company_business_number'] ?? null,
                'companyWebsite' => $row['company_website'] ?? null,
                'companyOwner' => $row['company_owner'] ?? null,
                'signatureImage' => $row['signature_image'] ?? null,
                'discountType' => $row['discount_type'],
                'discountValue' => (float) $row['discount_value'],
                'taxType' => $row['tax_type'],
                'taxValue' => (float) $row['tax_value'],
                'notes' => $row['notes'],
                'paymentLink' => $row['payment_link'],
                'year' => (int) date('Y', strtotime($row['issue_date'])),
                'client' => [
                    'id' => (int) $row['client_id'],
                    'name' => $row['client_name'],
                    'email' => $row['client_email'],
                    'phone' => $row['client_phone'],
                    'whatsappNumber' => $row['client_whatsapp_number'],
                    'address' => $row['client_address'],
                    'country' => $row['client_country'],
                ],
                'items' => array_map(function (array $item): array {
                    return [
                        'id' => (int) $item['id'],
                        'description' => $item['description'],
                        'quantity' => (float) $item['quantity'],
                        'unitPrice' => (float) $item['unit_price'],
                        'discountType' => $item['discount_type'],
                        'discountValue' => (float) $item['discount_value'],
                        'taxType' => $item['tax_type'],
                        'taxValue' => (float) $item['tax_value'],
                        'position' => (int) $item['position'],
                    ];
                }, $totals['items']),
                'totals' => [
                    'subtotal' => $totals['subtotal'],
                    'discount' => $totals['totalDiscount'],
                    'tax' => $totals['totalTax'],
                    'grandTotal' => $totals['grandTotal'],
                ],
            ];
        }

        jsonResponse([
            'success' => true,
            'data' => $result,
        ]);
    }

    if ($method === 'POST' && $invoiceId === null && $action === null) {
        // Create invoice
        $payload = sanitizeInvoicePayload(getJsonPayload());
        $invoiceData = $payload['invoice'];
        $items = $payload['items'];

        // Ensure client exists
        $clientStmt = $pdo->prepare('SELECT id FROM customers WHERE id = :id');
        $clientStmt->execute(['id' => $invoiceData['client_id']]);
        if (!$clientStmt->fetch(PDO::FETCH_ASSOC)) {
            throw new InvalidArgumentException('Client not found.');
        }

        // Ensure invoice_number is unique
        $uniqueStmt = $pdo->prepare('SELECT id FROM invoices WHERE invoice_number = :num');
        $uniqueStmt->execute(['num' => $invoiceData['invoice_number']]);
        if ($uniqueStmt->fetch(PDO::FETCH_ASSOC)) {
            throw new InvalidArgumentException('Invoice number already exists.');
        }

        $pdo->beginTransaction();
        try {
            $insert = $pdo->prepare('
                INSERT INTO invoices 
                    (client_id, invoice_number, issue_date, due_date, status, company_name, company_logo, company_address, company_phone, company_business_number, company_website, company_owner, signature_image, discount_type, discount_value, tax_type, tax_value, notes) 
                VALUES 
                    (:client_id, :invoice_number, :issue_date, :due_date, :status, :company_name, :company_logo, :company_address, :company_phone, :company_business_number, :company_website, :company_owner, :signature_image, :discount_type, :discount_value, :tax_type, :tax_value, :notes)
            ');
            $insert->execute($invoiceData);
            $newId = (int) $pdo->lastInsertId();

            $itemInsert = $pdo->prepare('
                INSERT INTO invoice_items 
                    (invoice_id, position, description, quantity, unit_price, discount_type, discount_value, tax_type, tax_value)
                VALUES 
                    (:invoice_id, :position, :description, :quantity, :unit_price, :discount_type, :discount_value, :tax_type, :tax_value)
            ');
            foreach ($items as $item) {
                $item['invoice_id'] = $newId;
                $itemInsert->execute($item);
            }

            $pdo->commit();

            $invoice = fetchInvoiceById($pdo, $newId);

            jsonResponse([
                'success' => true,
                'message' => 'Invoice created successfully.',
                'data' => $invoice,
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    if ($method === 'PUT' && $invoiceId !== null && $action === null) {
        // Update invoice
        if (!fetchInvoiceById($pdo, $invoiceId)) {
            jsonResponse(['success' => false, 'message' => 'Invoice not found.'], 404);
        }

        $payload = sanitizeInvoicePayload(getJsonPayload());
        $invoiceData = $payload['invoice'];
        $items = $payload['items'];

        // Ensure invoice_number is unique for other records
        $uniqueStmt = $pdo->prepare('SELECT id FROM invoices WHERE invoice_number = :num AND id <> :id');
        $uniqueStmt->execute(['num' => $invoiceData['invoice_number'], 'id' => $invoiceId]);
        if ($uniqueStmt->fetch(PDO::FETCH_ASSOC)) {
            throw new InvalidArgumentException('Invoice number already exists.');
        }

        $pdo->beginTransaction();
        try {
            $update = $pdo->prepare('
                UPDATE invoices SET
                    client_id = :client_id,
                    invoice_number = :invoice_number,
                    issue_date = :issue_date,
                    due_date = :due_date,
                    status = :status,
                    company_name = :company_name,
                    company_logo = :company_logo,
                    company_address = :company_address,
                    company_phone = :company_phone,
                    company_business_number = :company_business_number,
                    company_website = :company_website,
                    company_owner = :company_owner,
                    signature_image = :signature_image,
                    discount_type = :discount_type,
                    discount_value = :discount_value,
                    tax_type = :tax_type,
                    tax_value = :tax_value,
                    notes = :notes
                WHERE id = :id
            ');
            $invoiceData['id'] = $invoiceId;
            $update->execute($invoiceData);

            // Replace items
            $pdo->prepare('DELETE FROM invoice_items WHERE invoice_id = :id')->execute(['id' => $invoiceId]);

            $itemInsert = $pdo->prepare('
                INSERT INTO invoice_items 
                    (invoice_id, position, description, quantity, unit_price, discount_type, discount_value, tax_type, tax_value)
                VALUES 
                    (:invoice_id, :position, :description, :quantity, :unit_price, :discount_type, :discount_value, :tax_type, :tax_value)
            ');
            foreach ($items as $item) {
                $item['invoice_id'] = $invoiceId;
                $itemInsert->execute($item);
            }

            $pdo->commit();

            $invoice = fetchInvoiceById($pdo, $invoiceId);

            jsonResponse([
                'success' => true,
                'message' => 'Invoice updated successfully.',
                'data' => $invoice,
            ]);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    if ($method === 'DELETE' && $invoiceId !== null && $action === null) {
        $pdo->beginTransaction();
        try {
            $pdo->prepare('DELETE FROM invoice_items WHERE invoice_id = :id')->execute(['id' => $invoiceId]);
            $stmt = $pdo->prepare('DELETE FROM invoices WHERE id = :id');
            $stmt->execute(['id' => $invoiceId]);

            if ($stmt->rowCount() === 0) {
                $pdo->rollBack();
                jsonResponse(['success' => false, 'message' => 'Invoice not found.'], 404);
            }

            $pdo->commit();

            jsonResponse([
                'success' => true,
                'message' => 'Invoice deleted successfully.',
            ]);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    if ($method === 'PATCH' && $invoiceId !== null && $action === 'status') {
        $payload = getJsonPayload();
        $status = (string) ($payload['status'] ?? '');
        $allowedStatuses = ['draft', 'pending', 'paid', 'overdue'];
        if (!in_array($status, $allowedStatuses, true)) {
            throw new InvalidArgumentException('Invalid status value.');
        }

        $stmt = $pdo->prepare('UPDATE invoices SET status = :status WHERE id = :id');
        $stmt->execute(['status' => $status, 'id' => $invoiceId]);
        if ($stmt->rowCount() === 0) {
            jsonResponse(['success' => false, 'message' => 'Invoice not found.'], 404);
        }

        $invoice = fetchInvoiceById($pdo, $invoiceId);

        jsonResponse([
            'success' => true,
            'message' => 'Status updated.',
            'data' => $invoice,
        ]);
    }

    if ($method === 'POST' && $invoiceId !== null && $action === 'duplicate') {
        // Duplicate invoice with a new invoice_number and status "draft"
        $original = fetchInvoiceById($pdo, $invoiceId);
        if ($original === null) {
            jsonResponse(['success' => false, 'message' => 'Invoice not found.'], 404);
        }

        $year = (int) date('Y', strtotime($original['issueDate']));
        $prefix = 'INV-' . $year . '-';
        $stmt = $pdo->prepare('SELECT invoice_number FROM invoices WHERE invoice_number LIKE :prefix ORDER BY invoice_number DESC LIMIT 1');
        $stmt->execute(['prefix' => $prefix . '%']);
        $last = $stmt->fetch(PDO::FETCH_ASSOC);

        $nextSequence = 1;
        if ($last && isset($last['invoice_number'])) {
            $parts = explode('-', $last['invoice_number']);
            $maybeNumber = end($parts);
            if (ctype_digit($maybeNumber)) {
                $nextSequence = ((int) $maybeNumber) + 1;
            }
        }
        $newNumber = sprintf('%s%04d', $prefix, $nextSequence);

        $pdo->beginTransaction();
        try {
            $insert = $pdo->prepare('
                INSERT INTO invoices 
                    (client_id, invoice_number, issue_date, due_date, status, company_name, company_logo, company_address, company_phone, company_business_number, company_website, company_owner, signature_image, discount_type, discount_value, tax_type, tax_value, notes) 
                VALUES 
                    (:client_id, :invoice_number, :issue_date, :due_date, :status, :company_name, :company_logo, :company_address, :company_phone, :company_business_number, :company_website, :company_owner, :signature_image, :discount_type, :discount_value, :tax_type, :tax_value, :notes)
            ');
            $insert->execute([
                'client_id' => $original['clientId'],
                'invoice_number' => $newNumber,
                'issue_date' => $original['issueDate'],
                'due_date' => $original['dueDate'],
                'status' => 'draft',
                'company_name' => $original['companyName'],
                'company_logo' => $original['companyLogo'],
                'company_address' => $original['companyAddress'] ?? null,
                'company_phone' => $original['companyPhone'] ?? null,
                'company_business_number' => $original['companyBusinessNumber'] ?? null,
                'company_website' => $original['companyWebsite'] ?? null,
                'company_owner' => $original['companyOwner'] ?? null,
                'signature_image' => $original['signatureImage'] ?? null,
                'discount_type' => $original['discountType'],
                'discount_value' => $original['discountValue'],
                'tax_type' => $original['taxType'],
                'tax_value' => $original['taxValue'],
                'notes' => $original['notes'],
            ]);
            $newId = (int) $pdo->lastInsertId();

            $itemsInsert = $pdo->prepare('
                INSERT INTO invoice_items 
                    (invoice_id, position, description, quantity, unit_price, discount_type, discount_value, tax_type, tax_value)
                VALUES 
                    (:invoice_id, :position, :description, :quantity, :unit_price, :discount_type, :discount_value, :tax_type, :tax_value)
            ');
            foreach ($original['items'] as $item) {
                $itemsInsert->execute([
                    'invoice_id' => $newId,
                    'position' => $item['position'],
                    'description' => $item['description'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unitPrice'],
                    'discount_type' => $item['discountType'],
                    'discount_value' => $item['discountValue'],
                    'tax_type' => $item['taxType'],
                    'tax_value' => $item['taxValue'],
                ]);
            }

            $pdo->commit();

            $invoice = fetchInvoiceById($pdo, $newId);

            jsonResponse([
                'success' => true,
                'message' => 'Invoice duplicated successfully.',
                'data' => $invoice,
            ]);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    if ($method === 'POST' && $invoiceId !== null && $action === 'payment-link') {
        // Generate a simple opaque payment link slug and persist it
        $invoice = fetchInvoiceById($pdo, $invoiceId);
        if ($invoice === null) {
            jsonResponse(['success' => false, 'message' => 'Invoice not found.'], 404);
        }

        $token = bin2hex(random_bytes(10));
        $baseUrl = rtrim((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), '/');
        if ($baseUrl === '') {
            // Fallback: relative link that the frontend can still use
            $baseUrl = '';
        }
        $link = $baseUrl . '/pay/invoice/' . $invoiceId . '/' . $token;

        $stmt = $pdo->prepare('UPDATE invoices SET payment_link = :link WHERE id = :id');
        $stmt->execute(['link' => $link, 'id' => $invoiceId]);

        jsonResponse([
            'success' => true,
            'message' => 'Payment link generated.',
            'data' => ['paymentLink' => $link],
        ]);
    }

    if ($method === 'POST' && $invoiceId !== null && in_array($action, ['email', 'sms', 'whatsapp'], true)) {
        $invoice = fetchInvoiceById($pdo, $invoiceId);
        if ($invoice === null) {
            jsonResponse(['success' => false, 'message' => 'Invoice not found.'], 404);
        }

        $payload = getJsonPayload();
        $providedRecipient = trim((string) ($payload['to'] ?? ''));
        $messageTemplate = (string) ($payload['message'] ?? '');

        $contactMap = [
            'email' => ['field' => 'email', 'label' => 'email address'],
            'sms' => ['field' => 'phone', 'label' => 'phone number'],
            'whatsapp' => ['field' => 'whatsappNumber', 'label' => 'WhatsApp number'],
        ];

        $field = $contactMap[$action]['field'];
        $label = $contactMap[$action]['label'];

        $clientContact = trim((string) ($invoice['client'][$field] ?? ''));
        $recipient = $providedRecipient !== '' ? $providedRecipient : $clientContact;

        if ($recipient === '') {
            jsonResponse(['success' => false, 'message' => "Client {$label} is missing. Update the customer record first."], 422);
        }

        if ($action === 'email' && !filter_var($recipient, FILTER_VALIDATE_EMAIL)) {
            jsonResponse(['success' => false, 'message' => 'Client email address is invalid.'], 422);
        }

        $downloadUrl = buildInvoiceDownloadUrl($invoiceId);
        $pdfBinary = renderInvoicePdfBinary($invoice);

        if ($action === 'email') {
            require_once __DIR__ . '/email.php';
            $sendResult = sendInvoiceEmailWithAttachment($invoice, $recipient, $messageTemplate, $pdfBinary, $downloadUrl);
            $historyMessage = trim($messageTemplate) !== '' ? trim($messageTemplate) : 'Invoice email sent with PDF attachment.';
        } else {
            unset($pdfBinary);
            require_once __DIR__ . '/notifications.php';
            $textMessage = formatInvoiceMessage($messageTemplate, $invoice, $downloadUrl);
            $sendResult = $action === 'sms'
                ? sendTransactionalSms($recipient, $textMessage)
                : sendTransactionalWhatsapp($recipient, $textMessage);
            $historyMessage = $textMessage;
        }

        if (empty($sendResult['success'])) {
            $errorMessage = $sendResult['message'] ?? 'Unable to send notification.';
            jsonResponse(['success' => false, 'message' => $errorMessage], 500);
        }

        $historyStmt = $pdo->prepare('
            INSERT INTO invoice_send_history (invoice_id, channel, recipient, message_template)
            VALUES (:invoice_id, :channel, :recipient, :message_template)
        ');
        $historyStmt->execute([
            'invoice_id' => $invoiceId,
            'channel' => $action,
            'recipient' => $recipient,
            'message_template' => $historyMessage ?: null,
        ]);

        jsonResponse([
            'success' => true,
            'message' => ucfirst($action) . ' notification sent.',
        ]);
    }

    // If we reach here, the route is not recognized
    jsonResponse(['success' => false, 'message' => 'Not Found'], 404);
} catch (InvalidArgumentException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 422);
} catch (RuntimeException $e) {
    jsonResponse(['success' => false, 'message' => $e->getMessage()], 500);
} catch (Throwable $e) {
    jsonResponse(
        [
            'success' => false,
            'message' => 'Unexpected server error in invoices endpoint.',
        ],
        500
    );
}

