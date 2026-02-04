<?php

/**
 * Email sending helper using PHPMailer for Gmail SMTP
 * 
 * Requirements:
 * 1. Install PHPMailer via Composer: composer require phpmailer/phpmailer
 * 2. Configure Gmail App Password (not regular password)
 * 3. Enable "Less secure app access" or use App Password
 */

declare(strict_types=1);

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
use PHPMailer\PHPMailer\Exception;

require_once __DIR__ . '/db.php';

// Load PHPMailer
// Try Composer autoload first (recommended)
if (file_exists(__DIR__ . '/../vendor/autoload.php')) {
    require_once __DIR__ . '/../vendor/autoload.php';
} elseif (file_exists(__DIR__ . '/vendor/autoload.php')) {
    require_once __DIR__ . '/vendor/autoload.php';
} else {
    // Fallback: Manual PHPMailer include (if installed manually)
    $phpmailerPath = __DIR__ . '/PHPMailer/src';
    if (file_exists($phpmailerPath . '/Exception.php')) {
        require_once $phpmailerPath . '/Exception.php';
        require_once $phpmailerPath . '/PHPMailer.php';
        require_once $phpmailerPath . '/SMTP.php';
    } else {
        // PHPMailer not found - will throw error when trying to use it
        error_log('WARNING: PHPMailer not found. Install via Composer: composer require phpmailer/phpmailer');
    }
}

if (!function_exists('createConfiguredMailer')) {
function createConfiguredMailer(): array
{
    if (!class_exists('PHPMailer\PHPMailer\PHPMailer')) {
        throw new RuntimeException('PHPMailer not found. Please run: composer require phpmailer/phpmailer');
    }

    $config = loadConfig();
    if (!isset($config['smtp']) || !is_array($config['smtp'])) {
        throw new RuntimeException('SMTP settings missing in config.php');
    }

    $smtp = $config['smtp'];
    $required = ['host', 'port', 'username', 'password', 'from_email', 'from_name'];
    foreach ($required as $key) {
        if (empty($smtp[$key])) {
            throw new RuntimeException("Missing SMTP setting: {$key}");
        }
    }

    $passwordClean = str_replace(' ', '', $smtp['password']);
    if (strlen($passwordClean) !== 16 && !empty($smtp['password'])) {
        error_log("WARNING: Gmail App Password should be 16 characters. Current length: " . strlen($passwordClean));
    }

    if (!filter_var($smtp['username'], FILTER_VALIDATE_EMAIL)) {
        throw new RuntimeException('SMTP username must be a valid email address');
    }

    if (!filter_var($smtp['from_email'], FILTER_VALIDATE_EMAIL)) {
        throw new RuntimeException('From email must be a valid email address');
    }

    $port = (int) $smtp['port'];
    $encryption = $smtp['encryption'] ?? 'tls';
    if (($port === 465 && $encryption !== 'ssl') || ($port === 587 && $encryption !== 'tls')) {
        error_log("WARNING: Port {$port} with encryption '{$encryption}' may not work correctly. Recommended: port 587 with 'tls' or port 465 with 'ssl'");
    }

    $mail = new PHPMailer(true);
    $mail->isSMTP();
    $mail->Host = $smtp['host'];
    $mail->SMTPAuth = true;
    $mail->Username = $smtp['username'];
    $mail->Password = str_replace(' ', '', $smtp['password']);

    if (($smtp['encryption'] ?? 'tls') === 'ssl') {
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
    } else {
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
    }

    $mail->Port = (int) $smtp['port'];

    if (isset($smtp['debug']) && $smtp['debug']) {
        $mail->SMTPDebug = SMTP::DEBUG_SERVER;
        $mail->Debugoutput = function($str, $level) {
            error_log("PHPMailer [Level $level]: $str");
        };
    } else {
        $mail->SMTPDebug = SMTP::DEBUG_OFF;
    }

    $sslOptions = [
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'allow_self_signed' => false,
            'verify_depth' => 3,
        ],
    ];

    if (PHP_OS_FAMILY !== 'Windows') {
        $certPaths = [
            '/etc/ssl/certs/ca-certificates.crt',
            '/etc/pki/tls/certs/ca-bundle.crt',
            '/usr/local/etc/openssl/cert.pem',
            '/opt/homebrew/etc/openssl/cert.pem',
        ];

        foreach ($certPaths as $certPath) {
            if (file_exists($certPath)) {
                $sslOptions['ssl']['cafile'] = $certPath;
                break;
            }
        }
    }

    $mail->SMTPOptions = $sslOptions;
    $mail->SMTPKeepAlive = false;
    $mail->Timeout = 30;
    $mail->SMTPAutoTLS = true;

    $mail->addCustomHeader('X-Mailer', 'Cognivio Billing System');
    $mail->addCustomHeader('X-Priority', '1');
    $mail->Priority = 1;

    $emailDomain = substr(strrchr($smtp['from_email'], '@'), 1) ?: 'localhost';
    $messageId = '<' . time() . '.' . bin2hex(random_bytes(8)) . '@' . $emailDomain . '>';
    $mail->MessageID = $messageId;

    $mail->addReplyTo($smtp['from_email'], $smtp['from_name']);
    $mail->setFrom($smtp['from_email'], $smtp['from_name']);
    $mail->addCustomHeader('List-Unsubscribe', '<mailto:' . $smtp['from_email'] . '>');

    return [$mail, $smtp];
}
}

function getSafeInvoiceAttachmentName(array $invoice): string
{
    $filename = trim((string) ($invoice['invoiceNumber'] ?? 'invoice'));
    if ($filename === '') {
        $filename = 'invoice';
    }
    $filename .= '.pdf';
    return preg_replace('/[^a-zA-Z0-9._-]/', '_', $filename);
}

function buildInvoiceEmailBody(array $invoice, string $message, string $downloadUrl): string
{
    $clientName = htmlspecialchars((string) ($invoice['client']['name'] ?? 'there'), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $companyName = htmlspecialchars((string) ($invoice['companyName'] ?? 'our team'), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $invoiceNumber = htmlspecialchars((string) ($invoice['invoiceNumber'] ?? 'invoice'), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $cleanMessage = trim($message) !== ''
        ? nl2br(htmlspecialchars($message, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'))
        : 'Please find your invoice attached. A secure download link is also provided below.';
    $grandTotal = number_format((float) ($invoice['totals']['grandTotal'] ?? 0), 2);
    $safeDownloadUrl = htmlspecialchars($downloadUrl, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

    return <<<HTML
<p>Hi {$clientName},</p>
<p>{$cleanMessage}</p>
<table cellpadding="0" cellspacing="0" style="margin:16px 0;width:100%;max-width:420px;border-collapse:collapse;">
  <tr>
    <td style="padding:8px 12px;border:1px solid #dfe3e8;background:#f9fbfd;font-weight:bold;">Invoice #</td>
    <td style="padding:8px 12px;border:1px solid #dfe3e8;">{$invoiceNumber}</td>
  </tr>
  <tr>
    <td style="padding:8px 12px;border:1px solid #dfe3e8;background:#f9fbfd;font-weight:bold;">Total due</td>
    <td style="padding:8px 12px;border:1px solid #dfe3e8;">₹{$grandTotal}</td>
  </tr>
</table>
<p>
  <a href="{$safeDownloadUrl}" style="background:#194783;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;display:inline-block;">
    Download invoice
  </a>
</p>
<p style="color:#555;font-size:13px;">You can share this link with your team if needed: <br /><a href="{$safeDownloadUrl}">{$safeDownloadUrl}</a></p>
<p>Thanks,<br />{$companyName}</p>
HTML;
}

if (!function_exists('sendInvoiceEmailWithAttachment')) {
function sendInvoiceEmailWithAttachment(array $invoice, string $recipient, string $message, string $pdfBinary, string $downloadUrl): array
{
    try {
        [$mail, $smtp] = createConfiguredMailer();
    } catch (Throwable $e) {
        return [
            'success' => false,
            'message' => $e->getMessage(),
        ];
    }

    try {
        $mail->addAddress($recipient);
        $mail->isHTML(true);
        $mail->CharSet = 'UTF-8';
        $mail->Encoding = 'base64';

        $invoiceNumber = trim((string) ($invoice['invoiceNumber'] ?? ''));
        $company = trim((string) ($invoice['companyName'] ?? ''));
        $subjectParts = array_filter([
            'Invoice',
            $invoiceNumber ? '#' . $invoiceNumber : null,
            $company ? 'from ' . $company : null,
        ]);
        $mail->Subject = implode(' ', $subjectParts) ?: 'Invoice';

        $body = buildInvoiceEmailBody($invoice, $message, $downloadUrl);
        $mail->Body = $body;
        $mail->AltBody = strip_tags(str_replace(['<br />', '<br>', '</p>'], ["\n", "\n", "\n\n"], $body)) . "\nDownload: " . $downloadUrl;

        $attachmentName = getSafeInvoiceAttachmentName($invoice);
        $mail->addStringAttachment($pdfBinary, $attachmentName, 'base64', 'application/pdf');

        $sent = $mail->send();
        if (!$sent) {
            throw new Exception('Email send() returned false: ' . ($mail->ErrorInfo ?: 'Unknown error'));
        }

        return ['success' => true];
    } catch (Exception $e) {
        $errorInfo = $mail->ErrorInfo ?: $e->getMessage();
        return [
            'success' => false,
            'message' => $errorInfo,
        ];
    }
}
}

/**
 * Send OTP email via Gmail SMTP
 * 
 * @param string $to Recipient email address
 * @param string $otp The 6-digit OTP code
 * @return array ['success' => bool, 'message' => string, 'error' => string|null]
 */
if (!function_exists('sendOTPEmail')) {
function sendOTPEmail(string $to, string $otp): array
{
    try {
        [$mail, $smtp] = createConfiguredMailer();
    } catch (Throwable $e) {
        return [
            'success' => false,
            'message' => 'Email configuration not found.',
            'error' => $e->getMessage(),
        ];
    }
    
    try {
        $mail->addAddress($to);

        $mail->isHTML(true);
        $mail->CharSet = 'UTF-8';
        $mail->Encoding = 'base64'; // Use base64 encoding for better compatibility
        $mail->Subject = 'Your Password Reset OTP Code';
        
        // Email body with professional styling
        $mail->Body = getOTPEmailBody($otp);
        $mail->AltBody = "Your password reset OTP code is: {$otp}\n\nThis code will expire in 10 minutes.\n\nIf you didn't request this, please ignore this email.";
        
        // Set content type explicitly
        $mail->ContentType = 'text/html; charset=UTF-8';

        // Send email and verify it was actually sent
        $sent = $mail->send();
        
        if (!$sent) {
            throw new Exception('Email send() returned false: ' . ($mail->ErrorInfo ?: 'Unknown error'));
        }
        
        // Log successful send for debugging
        error_log("✓ OTP email successfully sent to {$to} via SMTP");
        
        return [
            'success' => true,
            'message' => 'OTP email sent successfully.',
            'error' => null
        ];
        
    } catch (Exception $e) {
        $errorInfo = '';
        if (isset($mail)) {
            $errorInfo = $mail->ErrorInfo ?: $e->getMessage();
        } else {
            $errorInfo = $e->getMessage();
        }
        
        // Extract common Gmail error patterns for better diagnostics
        $errorLower = strtolower($errorInfo);
        $commonIssues = [];
        
        if (strpos($errorLower, 'authentication failed') !== false || strpos($errorLower, '535') !== false) {
            $commonIssues[] = 'Authentication failed - Check if Gmail App Password is correct and 2-Step Verification is enabled';
        }
        if (strpos($errorLower, 'connection') !== false || strpos($errorLower, 'timeout') !== false) {
            $commonIssues[] = 'Connection issue - Check firewall settings and port availability';
        }
        if (strpos($errorLower, 'ssl') !== false || strpos($errorLower, 'tls') !== false || strpos($errorLower, 'certificate') !== false) {
            $commonIssues[] = 'SSL/TLS issue - Verify port and encryption settings match (587/tls or 465/ssl)';
        }
        if (strpos($errorLower, 'smtp connect() failed') !== false) {
            $commonIssues[] = 'SMTP connection failed - Verify host, port, and network connectivity';
        }
        
        $errorMsg = "Email sending failed to {$to}: {$errorInfo}";
        if (!empty($commonIssues)) {
            $errorMsg .= "\nPossible issues: " . implode('; ', $commonIssues);
        }
        error_log($errorMsg);
        error_log("Exception details: " . $e->getTraceAsString());
        
        // Log SMTP configuration for debugging (mask password)
        $config = loadConfig();
        if (isset($config['smtp'])) {
            $smtp = $config['smtp'];
            error_log("SMTP Config - Host: {$smtp['host']}, Port: {$smtp['port']}, Encryption: " . ($smtp['encryption'] ?? 'tls') . ", Username: {$smtp['username']}");
        }
        
        // Return more detailed error in debug mode
        $isDebug = isset($config['smtp']['debug']) && $config['smtp']['debug'];
        
        $errorMessage = $isDebug ? $errorInfo : 'Email delivery failed. Check server logs for details.';
        if (!empty($commonIssues) && $isDebug) {
            $errorMessage .= "\n\nPossible fixes:\n" . implode("\n", array_map(function($issue) {
                return "  - " . $issue;
            }, $commonIssues));
        }
        
        return [
            'success' => false,
            'message' => 'Failed to send email. Please try again later.',
            'error' => $errorMessage
        ];
    }
}
} // End function_exists check

/**
 * Generate HTML email body for OTP
 */
if (!function_exists('getOTPEmailBody')) {
function getOTPEmailBody(string $otp): string
{
    return "
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset='UTF-8'>
        <meta name='viewport' content='width=device-width, initial-scale=1.0'>
        <title>Password Reset OTP</title>
    </head>
    <body style='margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f4f4f4;'>
        <table role='presentation' style='width: 100%; border-collapse: collapse;'>
            <tr>
                <td style='padding: 20px 0; text-align: center; background-color: #7c3aed;'>
                    <h1 style='color: #ffffff; margin: 0; font-size: 24px;'>Cognivio Billing</h1>
                </td>
            </tr>
            <tr>
                <td style='padding: 40px 20px; background-color: #ffffff;'>
                    <table role='presentation' style='width: 100%; max-width: 600px; margin: 0 auto;'>
                        <tr>
                            <td>
                                <h2 style='color: #333333; margin: 0 0 20px 0; font-size: 20px;'>Password Reset Request</h2>
                                <p style='color: #666666; margin: 0 0 20px 0; font-size: 16px; line-height: 1.5;'>
                                    You have requested to reset your password. Use the following OTP code to verify your identity:
                                </p>
                                <div style='background-color: #f8f9fa; border: 2px dashed #7c3aed; border-radius: 8px; padding: 20px; text-align: center; margin: 30px 0;'>
                                    <p style='color: #7c3aed; font-size: 32px; font-weight: bold; letter-spacing: 8px; margin: 0; font-family: monospace;'>
                                        {$otp}
                                    </p>
                                </div>
                                <p style='color: #666666; margin: 20px 0; font-size: 14px; line-height: 1.5;'>
                                    <strong>Important:</strong> This code will expire in <strong>10 minutes</strong>. 
                                    If you didn't request this password reset, please ignore this email or contact support if you have concerns.
                                </p>
                                <p style='color: #999999; margin: 30px 0 0 0; font-size: 12px; line-height: 1.5;'>
                                    For security reasons, never share this OTP with anyone. Our team will never ask for your OTP.
                                </p>
                            </td>
                        </tr>
                    </table>
                </td>
            </tr>
            <tr>
                <td style='padding: 20px; text-align: center; background-color: #f8f9fa;'>
                    <p style='color: #999999; margin: 0; font-size: 12px;'>
                        © " . date('Y') . " Cognivio Billing. All rights reserved.
                    </p>
                </td>
            </tr>
        </table>
    </body>
    </html>
    ";
}
} // End function_exists check

