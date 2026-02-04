<?php

declare(strict_types=1);

/**
 * Generate Excel invoice (.xlsx)
 * Uses PhpSpreadsheet for Excel generation
 */

function generateInvoiceExcel(array $invoice): void
{
    // Check if PhpSpreadsheet is available
    if (class_exists('PhpOffice\PhpSpreadsheet\Spreadsheet')) {
        generateInvoiceExcelPhpSpreadsheet($invoice);
    } else {
        // Fallback: Generate CSV
        generateInvoiceExcelCSV($invoice);
    }
}

function generateInvoiceExcelPhpSpreadsheet(array $invoice): void
{
    require_once __DIR__ . '/vendor/autoload.php';
    
    use PhpOffice\PhpSpreadsheet\Spreadsheet;
    use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
    use PhpOffice\PhpSpreadsheet\Style\Alignment;
    use PhpOffice\PhpSpreadsheet\Style\Border;
    use PhpOffice\PhpSpreadsheet\Style\Fill;
    
    $spreadsheet = new Spreadsheet();
    $sheet = $spreadsheet->getActiveSheet();
    
    $row = 1;
    
    // Header
    $sheet->setCellValue('A' . $row, strtoupper($invoice['companyName'] ?? 'COGNIVIO'));
    $sheet->mergeCells('A' . $row . ':D' . $row);
    $sheet->getStyle('A' . $row)->getFont()->setBold(true)->setSize(16);
    $sheet->getStyle('A' . $row)->getAlignment()->setHorizontal(Alignment::HORIZONTAL_LEFT);
    $row++;
    
    if (!empty($invoice['companyBusinessNumber'])) {
        $sheet->setCellValue('A' . $row, 'Business Number: ' . $invoice['companyBusinessNumber']);
        $row++;
    }
    
    if (!empty($invoice['companyAddress'])) {
        $sheet->setCellValue('A' . $row, $invoice['companyAddress']);
        $row++;
    }
    
    if (!empty($invoice['companyPhone'])) {
        $sheet->setCellValue('A' . $row, 'Phone: ' . $invoice['companyPhone']);
        $row++;
    }
    
    if (!empty($invoice['client']['email'])) {
        $sheet->setCellValue('A' . $row, 'Email: ' . $invoice['client']['email']);
        $row++;
    }
    
    $row++;
    
    // Invoice details
    $sheet->setCellValue('C' . $row, 'INVOICE');
    $sheet->getStyle('C' . $row)->getFont()->setBold(true)->setSize(14);
    $row++;
    
    $sheet->setCellValue('C' . $row, 'Invoice Number: ' . $invoice['invoiceNumber']);
    $row++;
    
    $date = date('M d, Y', strtotime($invoice['issueDate']));
    $sheet->setCellValue('C' . $row, 'Date: ' . $date);
    $row++;
    
    $dueDate = date('M d, Y', strtotime($invoice['dueDate']));
    $sheet->setCellValue('C' . $row, 'Due Date: ' . $dueDate);
    $row++;
    
    $row++;
    
    // Bill To
    $sheet->setCellValue('A' . $row, 'BILL TO');
    $sheet->getStyle('A' . $row)->getFont()->setBold(true);
    $row++;
    
    $sheet->setCellValue('A' . $row, $invoice['client']['name']);
    $row++;
    
    if (!empty($invoice['client']['address'])) {
        $sheet->setCellValue('A' . $row, $invoice['client']['address']);
        $row++;
    }
    
    if (!empty($invoice['client']['phone'])) {
        $sheet->setCellValue('A' . $row, 'Phone: ' . $invoice['client']['phone']);
        $row++;
    }
    
    if (!empty($invoice['client']['email'])) {
        $sheet->setCellValue('A' . $row, 'Email: ' . $invoice['client']['email']);
        $row++;
    }
    
    $row++;
    
    // Line items header
    $sheet->setCellValue('A' . $row, 'DESCRIPTION');
    $sheet->setCellValue('B' . $row, 'RATE');
    $sheet->setCellValue('C' . $row, 'QTY');
    $sheet->setCellValue('D' . $row, 'AMOUNT');
    
    $headerStyle = $sheet->getStyle('A' . $row . ':D' . $row);
    $headerStyle->getFont()->setBold(true);
    $headerStyle->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('E0E0E0');
    $headerStyle->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN);
    $row++;
    
    // Line items
    foreach ($invoice['items'] as $item) {
        $sheet->setCellValue('A' . $row, $item['description']);
        $sheet->setCellValue('B' . $row, '₹' . number_format($item['unitPrice'], 2));
        $sheet->setCellValue('C' . $row, $item['quantity']);
        $amount = $item['quantity'] * $item['unitPrice'];
        $sheet->setCellValue('D' . $row, '₹' . number_format($amount, 2));
        
        $sheet->getStyle('B' . $row . ':D' . $row)->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
        $sheet->getStyle('A' . $row . ':D' . $row)->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN);
        $row++;
    }
    
    $row++;
    
    // Summary
    $sheet->setCellValue('C' . $row, 'Subtotal:');
    $sheet->setCellValue('D' . $row, '₹' . number_format($invoice['totals']['subtotal'], 2));
    $sheet->getStyle('C' . $row)->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
    $row++;
    
    $taxPercent = $invoice['taxValue'] > 0 ? $invoice['taxValue'] . '%' : '0%';
    $sheet->setCellValue('C' . $row, 'Tax (' . $taxPercent . '):');
    $sheet->setCellValue('D' . $row, '₹' . number_format($invoice['totals']['tax'], 2));
    $sheet->getStyle('C' . $row)->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
    $row++;
    
    $sheet->setCellValue('C' . $row, 'Total:');
    $sheet->setCellValue('D' . $row, '₹' . number_format($invoice['totals']['grandTotal'], 2));
    $sheet->getStyle('C' . $row . ':D' . $row)->getFont()->setBold(true);
    $sheet->getStyle('C' . $row)->getAlignment()->setHorizontal(Alignment::HORIZONTAL_RIGHT);
    
    // Auto-size columns
    foreach (range('A', 'D') as $col) {
        $sheet->getColumnDimension($col)->setAutoSize(true);
    }
    
    // Output
    $filename = $invoice['invoiceNumber'] . '.xlsx';
    header('Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    header('Content-Disposition: attachment;filename="' . $filename . '"');
    header('Cache-Control: max-age=0');
    
    $writer = new Xlsx($spreadsheet);
    $writer->save('php://output');
    exit;
}

function generateInvoiceExcelCSV(array $invoice): void
{
    $filename = $invoice['invoiceNumber'] . '.csv';
    header('Content-Type: text/csv');
    header('Content-Disposition: attachment;filename="' . $filename . '"');
    
    $output = fopen('php://output', 'w');
    
    // Header
    fputcsv($output, [strtoupper($invoice['companyName'] ?? 'COGNIVIO')]);
    fputcsv($output, []);
    
    if (!empty($invoice['companyBusinessNumber'])) {
        fputcsv($output, ['Business Number:', $invoice['companyBusinessNumber']]);
    }
    if (!empty($invoice['companyAddress'])) {
        fputcsv($output, ['Address:', $invoice['companyAddress']]);
    }
    if (!empty($invoice['companyPhone'])) {
        fputcsv($output, ['Phone:', $invoice['companyPhone']]);
    }
    
    fputcsv($output, []);
    fputcsv($output, ['INVOICE']);
    fputcsv($output, ['Invoice Number:', $invoice['invoiceNumber']]);
    fputcsv($output, ['Date:', date('M d, Y', strtotime($invoice['issueDate']))]);
    fputcsv($output, ['Due Date:', date('M d, Y', strtotime($invoice['dueDate']))]);
    fputcsv($output, []);
    
    // Bill To
    fputcsv($output, ['BILL TO']);
    fputcsv($output, [$invoice['client']['name']]);
    if (!empty($invoice['client']['address'])) {
        fputcsv($output, [$invoice['client']['address']]);
    }
    if (!empty($invoice['client']['phone'])) {
        fputcsv($output, ['Phone:', $invoice['client']['phone']]);
    }
    if (!empty($invoice['client']['email'])) {
        fputcsv($output, ['Email:', $invoice['client']['email']]);
    }
    fputcsv($output, []);
    
    // Line items
    fputcsv($output, ['DESCRIPTION', 'RATE', 'QTY', 'AMOUNT']);
    foreach ($invoice['items'] as $item) {
        $amount = $item['quantity'] * $item['unitPrice'];
        fputcsv($output, [
            $item['description'],
            '₹' . number_format($item['unitPrice'], 2),
            $item['quantity'],
            '₹' . number_format($amount, 2),
        ]);
    }
    fputcsv($output, []);
    
    // Summary
    fputcsv($output, ['Subtotal:', '₹' . number_format($invoice['totals']['subtotal'], 2)]);
    $taxPercent = $invoice['taxValue'] > 0 ? $invoice['taxValue'] . '%' : '0%';
    fputcsv($output, ['Tax (' . $taxPercent . '):', '₹' . number_format($invoice['totals']['tax'], 2)]);
    fputcsv($output, ['Total:', '₹' . number_format($invoice['totals']['grandTotal'], 2)]);
    
    fclose($output);
    exit;
}

