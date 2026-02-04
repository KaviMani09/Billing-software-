<?php

declare(strict_types=1);

/**
 * Generate PDF invoice matching the provided design
 * Uses TCPDF for PDF generation
 */

function ensureTcpdfLoaded(): void
{
    static $loaded = false;
    if ($loaded) {
        return;
    }

    $tcpdfPath = __DIR__ . '/vendor/tecnickcom/tcpdf/tcpdf.php';
    $autoloadPath = __DIR__ . '/vendor/autoload.php';
    $parentAutoloadPath = dirname(__DIR__) . '/vendor/autoload.php';

    if (file_exists($tcpdfPath)) {
        require_once $tcpdfPath;
    } elseif (file_exists($autoloadPath)) {
        require_once $autoloadPath;
    } elseif (file_exists($parentAutoloadPath)) {
        require_once $parentAutoloadPath;
    }

    if (!class_exists('TCPDF')) {
        throw new RuntimeException('PDF generation requires TCPDF library. Please install via Composer: composer require tecnickcom/tcpdf');
    }

    $loaded = true;
}

function getInvoicePdfFilename(array $invoice): string
{
    $filename = trim((string) ($invoice['invoiceNumber'] ?? 'invoice'));
    if ($filename === '') {
        $filename = 'invoice';
    }
    $filename .= '.pdf';
    return preg_replace('/[^a-zA-Z0-9._-]/', '_', $filename);
}

function renderInvoicePdfBinary(array $invoice): string
{
    ensureTcpdfLoaded();

    try {
        $pdf = buildInvoicePdfDocument($invoice);
        $safeFilename = getInvoicePdfFilename($invoice);
        return $pdf->Output($safeFilename, 'S');
    } catch (Throwable $e) {
        throw new RuntimeException('Failed to generate PDF: ' . $e->getMessage(), 0, $e);
    }
}

function generateInvoicePdf(array $invoice): void
{
    try {
        $binary = renderInvoicePdfBinary($invoice);
        $safeFilename = getInvoicePdfFilename($invoice);
    } catch (Throwable $e) {
        while (ob_get_level()) {
            ob_end_clean();
        }
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => $e->getMessage(),
        ]);
        exit;
    }

    while (ob_get_level()) {
        ob_end_clean();
    }

    header('Content-Type: application/pdf');
    header('Cache-Control: private, max-age=0, must-revalidate');
    header('Pragma: public');
    header('Content-Disposition: inline; filename="' . $safeFilename . '"');

    echo $binary;
    exit;
}

/**
 * Helper function to process base64 image data and return temp file path
 * Returns array with 'file' (path) and 'info' (image info) or null on failure
 */
function processBase64Image(string $base64Data): ?array
{
    try {
        // Trim whitespace
        $base64Data = trim($base64Data);
        
        // Check if it's a data URI
        if (strpos($base64Data, 'data:image') !== 0) {
            error_log("Image data does not start with 'data:image'");
            return null;
        }
        
        // Extract image type and base64 data (handle both with and without charset)
        if (!preg_match('/data:image\/(\w+)(?:;charset=[^;]+)?;base64,(.+)/s', $base64Data, $matches)) {
            error_log("Failed to parse base64 image data URI");
            return null;
        }
        
        $imageType = strtolower($matches[1] ?? 'png');
        $base64Content = trim($matches[2] ?? '');
        
        // Validate image type
        $allowedTypes = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
        if (!in_array($imageType, $allowedTypes, true)) {
            error_log("Unsupported image type: {$imageType}");
            return null;
        }
        
        // Remove any whitespace from base64 content
        $base64Content = preg_replace('/\s+/', '', $base64Content);
        
        if (empty($base64Content)) {
            error_log("Empty base64 content after cleaning");
            return null;
        }
        
        // Decode base64
        $decodedData = base64_decode($base64Content, true);
        if ($decodedData === false || strlen($decodedData) === 0) {
            error_log("Failed to decode base64 image data or decoded data is empty");
            return null;
        }
        
        // Verify it's a valid image (no need to touch the filesystem)
        if (!function_exists('getimagesizefromstring')) {
            error_log('getimagesizefromstring() is not available in this PHP build');
            return null;
        }
        
        $imageInfo = @getimagesizefromstring($decodedData);
        if ($imageInfo === false) {
            error_log('Invalid image data or getimagesizefromstring failed');
            return null;
        }
        
        return [
            'data' => $decodedData,
            'width' => $imageInfo[0],
            'height' => $imageInfo[1],
            'type' => $imageType,
        ];
    } catch (Throwable $e) {
        error_log("Error processing image: " . $e->getMessage() . " | Trace: " . $e->getTraceAsString());
        return null;
    }
}

function buildInvoicePdfDocument(array $invoice)
{
    // Define TCPDF constants if not already defined
    if (!defined('PDF_PAGE_ORIENTATION')) {
        define('PDF_PAGE_ORIENTATION', 'P');
    }
    if (!defined('PDF_UNIT')) {
        define('PDF_UNIT', 'mm');
    }
    if (!defined('PDF_PAGE_FORMAT')) {
        define('PDF_PAGE_FORMAT', 'A4');
    }
    
    $pdf = new TCPDF(PDF_PAGE_ORIENTATION, PDF_UNIT, PDF_PAGE_FORMAT, true, 'UTF-8', false);
    
    // Set document information
    $pdf->SetCreator('Cognivio Billing Software');
    $pdf->SetAuthor($invoice['companyName'] ?? 'Cognivio');
    $pdf->SetTitle('Invoice ' . $invoice['invoiceNumber']);
    $pdf->SetSubject('Invoice');
    
    // Remove default header/footer
    $pdf->setPrintHeader(false);
    $pdf->setPrintFooter(false);
    
    // Set margins
    $margin = 18;
    $pdf->SetMargins($margin, $margin, $margin);
    $pdf->SetAutoPageBreak(true, 18);
    
    // Add a page
    $pdf->AddPage();
    
    // Palette that matches reference design
    // Palette dialed in against the provided mockup
    $primary = [25, 71, 131];        // panel headers + total badge
    $primaryDark = [14, 45, 94];     // main title + emphasis text
    $accent = [216, 226, 244];       // alternating row fill
    $bodyText = [54, 54, 54];
    $mutedText = [111, 111, 111];
    $borderColor = [190, 198, 213];
    $lightFill = [242, 247, 255];
    
    $leftX = $margin;
    $rightX = 115;
    $cursorY = $margin;
    
    $pdf->SetTextColor(...$bodyText);
    $pdf->SetFont('helvetica', '', 10);
    
    // Company identity block -------------------------------------------------
    $logoHeight = 0;
    if (!empty($invoice['companyLogo'])) {
        $logoImage = processBase64Image($invoice['companyLogo']);
        if ($logoImage !== null) {
            try {
                $maxWidth = 45;
                $imgWidth = max(1, (int)$logoImage['width']);
                $imgHeight = max(1, (int)$logoImage['height']);
                $logoWidth = min($maxWidth, $imgWidth);
                $ratio = $imgHeight / $imgWidth;
                $logoHeight = $logoWidth * $ratio;
                $pdf->Image('@' . $logoImage['data'], $leftX, $cursorY, $logoWidth, $logoHeight, '', '', '', false, 300);
                $cursorY += $logoHeight + 3;
            } catch (Throwable $e) {
                error_log('Logo PDF insertion error: ' . $e->getMessage());
            }
        }
    }
    
    $pdf->SetFont('helvetica', 'B', 18);
    $pdf->SetTextColor(...$primaryDark);
    $pdf->SetXY($leftX, $cursorY);
    $pdf->Cell(90, 8, $invoice['companyName'] ?? 'Company Name', 0, 2, 'L');
    
    $pdf->SetFont('helvetica', '', 9);
    $pdf->SetTextColor(...$mutedText);
    $cursorY += 8;
    
    $companyLines = array_filter([
        $invoice['companyAddress'] ?? null,
        $invoice['companyCity'] ?? null,
        !empty($invoice['companyPhone']) ? 'Phone: ' . $invoice['companyPhone'] : null,
        $invoice['companyEmail'] ?? null,
        $invoice['companyWebsite'] ?? null,
    ]);
    
    foreach ($companyLines as $line) {
        $pdf->SetXY($leftX, $cursorY);
        $pdf->Cell(90, 5, $line, 0, 2, 'L');
        $cursorY += 5;
    }
    
    // Header right: "INVOICE" label + details table -------------------------
    $pdf->SetTextColor(...$primaryDark);
    $pdf->SetFont('helvetica', 'B', 22);
    $pdf->SetXY($rightX, $margin);
    $pdf->Cell(75, 12, 'INVOICE', 0, 2, 'R');
    
    $pdf->SetFont('helvetica', '', 9);
    $pdf->SetTextColor(...$bodyText);
    
    $meta = [
      
        'INVOICE #' => $invoice['invoiceNumber'] ?? '',
        'DATE' => !empty($invoice['issueDate']) ? date('m/d/Y', strtotime($invoice['issueDate'])) : '',
        'DUE DATE' => !empty($invoice['dueDate']) ? date('m/d/Y', strtotime($invoice['dueDate'])) : '',
        // 'CUSTOMER ID' => $invoice['customerId'] ?? '',
    ];
    
    $tableY = $margin + 14;
    $rowHeight = 7;
    $labelWidth = 35;
    $valueWidth = 50;
    
    $pdf->SetLineWidth(0.2);
    $pdf->SetDrawColor(...$borderColor);
    
    foreach ($meta as $label => $value) {
        // label cell with light fill
        $pdf->SetFillColor(...$lightFill);
        $pdf->SetTextColor(...$primaryDark);
        $pdf->SetFont('helvetica', 'B', 8);
        $pdf->SetXY($rightX, $tableY);
        $pdf->Cell($labelWidth, $rowHeight, $label, 'LTRB', 0, 'L', true);
        
        $pdf->SetFont('helvetica', '', 9);
        $pdf->SetTextColor(...$bodyText);
        $pdf->SetXY($rightX + $labelWidth, $tableY);
        $pdf->Cell($valueWidth, $rowHeight, $value, 'LTRB', 0, 'R', false);
        
        $tableY += $rowHeight;
    }
    
    // Highlight balance due badge
    $balanceDue = number_format((float)($invoice['totals']['grandTotal'] ?? 0), 2);
    $badgeY = $tableY + 4;
    $pdf->SetFillColor(...$primary);
    $pdf->SetTextColor(255, 255, 255);
    $pdf->SetFont('helvetica', 'B', 11);
    $pdf->SetXY($rightX, $badgeY);
    $pdf->Cell($labelWidth + $valueWidth, 9, 'TOTAL DUE  ₹' . $balanceDue, 0, 2, 'R', true);
    
    // BILL TO panel ----------------------------------------------------------
    $panelTop = max($cursorY + 10, $badgeY + 18);
    $panelWidth = 85;
    
    $pdf->SetFillColor(...$primary);
    $pdf->SetTextColor(255, 255, 255);
    $pdf->SetFont('helvetica', 'B', 9);
    $pdf->SetXY($leftX, $panelTop);
    $pdf->Cell($panelWidth, 7, 'BILL TO', 0, 2, 'L', true);
    
    $pdf->SetFont('helvetica', '', 9);
    $pdf->SetTextColor(...$bodyText);
    $billY = $panelTop + 8;
    $client = $invoice['client'] ?? [];
    $billLines = array_filter([
        $client['name'] ?? '',
        $client['company'] ?? '',
        $client['address'] ?? '',
        $client['city'] ?? '',
        !empty($client['phone']) ? 'Phone: ' . $client['phone'] : '',
        $client['email'] ?? '',
    ]);
    
    foreach ($billLines as $line) {
        $pdf->SetXY($leftX, $billY);
        $pdf->Cell($panelWidth, 5, $line, 0, 2, 'L');
        $billY += 5;
    }
    
    // Items table ------------------------------------------------------------
    $tableStartY = $billY + 8;
    $tableWidth = 174;
    $descWidth = 105;
    $taxWidth = 18;
    $amountWidth = 35;
    
    $pdf->SetDrawColor(...$borderColor);
    $pdf->SetLineWidth(0.2);
    
    // Header row
    $pdf->SetFillColor(...$primary);
    $pdf->SetTextColor(255, 255, 255);
    $pdf->SetFont('helvetica', 'B', 9);
    $pdf->SetXY($leftX, $tableStartY);
    $pdf->Cell($descWidth, 8, 'DESCRIPTION', 1, 0, 'L', true);
    $pdf->Cell($taxWidth, 8, 'TAXED', 1, 0, 'C', true);
    $pdf->Cell($amountWidth, 8, 'AMOUNT', 1, 1, 'R', true);
    
    // Rows
    $pdf->SetFont('helvetica', '', 9);
    $rowY = $tableStartY + 8;
    $fillToggle = false;
    
    foreach ($invoice['items'] ?? [] as $item) {
        $fillToggle = !$fillToggle;
        $pdf->SetFillColor($fillToggle ? $accent[0] : 255, $fillToggle ? $accent[1] : 255, $fillToggle ? $accent[2] : 255);
        $pdf->SetTextColor(...$bodyText);
        
        $description = $item['description'] ?? '';
        $taxed = !empty($item['taxed']) ? 'X' : '';
        $amount = number_format(((float)($item['quantity'] ?? 1)) * ((float)($item['unitPrice'] ?? 0)), 2);
        
        $pdf->SetXY($leftX, $rowY);
        $pdf->Cell($descWidth, 8, $description, 1, 0, 'L', $fillToggle);
        $pdf->Cell($taxWidth, 8, $taxed, 1, 0, 'C', $fillToggle);
        $pdf->Cell($amountWidth, 8, '₹' . $amount, 1, 1, 'R', $fillToggle);
        
        $rowY += 8;
    }
    
    // Totals block -----------------------------------------------------------
    $totalsY = $rowY + 4;
    $totalsX = $leftX + $descWidth + $taxWidth - 5;
    
    $pdf->SetFont('helvetica', '', 9);
    $pdf->SetTextColor(...$bodyText);
    
    $totals = [
        ['label' => 'Subtotal', 'value' => number_format((float)($invoice['totals']['subtotal'] ?? 0), 2)],
        ['label' => 'Taxable', 'value' => number_format((float)($invoice['totals']['taxable'] ?? ($invoice['totals']['subtotal'] ?? 0)), 2)],
        ['label' => 'Tax rate', 'value' => number_format((float)($invoice['totals']['taxRate'] ?? 0), 3, '.', '') . '%'],
        ['label' => 'Tax due', 'value' => number_format((float)($invoice['totals']['tax'] ?? $invoice['totals']['taxDue'] ?? 0), 2)],
    ];
    
    foreach ($totals as $row) {
        $pdf->SetXY($totalsX, $totalsY);
        $pdf->Cell(35, 7, $row['label'], 0, 0, 'R');
        $pdf->Cell($amountWidth, 7, (stripos($row['label'], 'rate') !== false ? $row['value'] : '₹' . $row['value']), 0, 1, 'R');
        $totalsY += 6;
    }
    
    $pdf->SetFillColor(...$primaryDark);
    $pdf->SetTextColor(255, 255, 255);
    $pdf->SetFont('helvetica', 'B', 11);
    $pdf->SetXY($totalsX, $totalsY + 1);
    $pdf->Cell(35, 9, 'TOTAL', 1, 0, 'R', true);
    $pdf->Cell($amountWidth, 9, '₹' . number_format((float)($invoice['totals']['grandTotal'] ?? 0), 2), 1, 1, 'R', true);
    
    // Other comments panel ---------------------------------------------------
    $commentsY = $rowY + 4;
    $commentsWidth = 90;
    
    $pdf->SetFillColor(...$primary);
    $pdf->SetTextColor(255, 255, 255);
    $pdf->SetFont('helvetica', 'B', 9);
    $pdf->SetXY($leftX, $commentsY);
    $pdf->Cell($commentsWidth, 7, 'OTHER COMMENTS', 0, 2, 'L', true);
    
    $pdf->SetFont('helvetica', '', 8.5);
    $pdf->SetTextColor(...$bodyText);
    $pdf->SetFillColor(255, 255, 255);
    $commentBody = $invoice['comments'] ?? [
        'Total payment due in 30 days.',
        'Please include the invoice number on your check.',
    ];
    if (is_string($commentBody)) {
        $commentBody = [$commentBody];
    }
    
    $pdf->SetXY($leftX, $commentsY + 7.5);
    foreach ($commentBody as $index => $line) {
        $pdf->MultiCell($commentsWidth, 5, ($index + 1) . '. ' . trim((string)$line), 1, 'L', false, 1);
    }
    
    // Payment instruction line -----------------------------------------------
    $footerY = 250;
    $pdf->SetFont('helvetica', '', 9);
    $pdf->SetTextColor(...$mutedText);
    $pdf->SetXY($leftX, $footerY);
    $pdf->Cell(0, 6, 'Make all checks payable to ' . ($invoice['companyName'] ?? 'Your Company Name'), 0, 2, 'C');
    $pdf->SetXY($leftX, $footerY + 6);
    $pdf->Cell(0, 6, 'If you have any questions, please contact ' . ($invoice['contactName'] ?? 'Accounts Dept.') . '   ' . ($invoice['companyPhone'] ?? ''), 0, 2, 'C');
    $pdf->SetFont('helvetica', 'I', 9);
    $pdf->SetTextColor(...$primaryDark);
    $pdf->SetXY($leftX, $footerY + 13);
    $pdf->Cell(0, 6, 'Thank you for your business!', 0, 2, 'C');

    return $pdf;
}

