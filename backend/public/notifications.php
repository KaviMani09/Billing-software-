<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/phone.php';

/**
 * Dispatch SMS or WhatsApp message via Twilio's REST API.
 */
function sendTwilioMessage(string $channel, string $to, string $message): array
{
    $config = loadConfig();
    if (!isset($config['twilio']) || !is_array($config['twilio'])) {
        return [
            'success' => false,
            'message' => 'Twilio configuration not found in config.php.',
        ];
    }

    $twilio = $config['twilio'];
    $required = ['account_sid', 'auth_token'];
    foreach ($required as $key) {
        if (empty($twilio[$key])) {
            return [
                'success' => false,
                'message' => "Missing Twilio setting: {$key}",
            ];
        }
    }

    $fromKey = $channel === 'whatsapp' ? 'from_whatsapp' : 'from_sms';
    if (empty($twilio[$fromKey])) {
        return [
            'success' => false,
            'message' => sprintf('Missing Twilio sender number for %s messages.', strtoupper($channel)),
        ];
    }

    if (!function_exists('curl_init')) {
        return [
            'success' => false,
            'message' => 'cURL extension is required to send SMS/WhatsApp messages.',
        ];
    }

    $defaultDialCode = $twilio['default_country_code'] ?? null;
    $from = normalizeRecipientForChannel($channel, (string) $twilio[$fromKey], $defaultDialCode);
    $recipient = normalizeRecipientForChannel($channel, $to, $defaultDialCode);

    if ($from === '' || $recipient === '') {
        return [
            'success' => false,
            'message' => 'Invalid phone number format provided.',
        ];
    }

    $url = sprintf(
        'https://api.twilio.com/2010-04-01/Accounts/%s/Messages.json',
        rawurlencode((string) $twilio['account_sid'])
    );

    $postFields = [
        'From' => $from,
        'To' => $recipient,
        'Body' => $message,
    ];

    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query($postFields, '', '&', PHP_QUERY_RFC3986),
        CURLOPT_USERPWD => $twilio['account_sid'] . ':' . $twilio['auth_token'],
        CURLOPT_TIMEOUT => 30,
    ]);

    $response = curl_exec($ch);
    $error = curl_error($ch);
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($response === false) {
        return [
            'success' => false,
            'message' => 'Failed to contact Twilio API: ' . $error,
        ];
    }

    $payload = json_decode($response, true);

    if ($status < 200 || $status >= 300) {
        $twilioMessage = $payload['message'] ?? 'Unknown Twilio error';
        return [
            'success' => false,
            'message' => sprintf('Twilio error (%d): %s', $status, $twilioMessage),
        ];
    }

    return [
        'success' => true,
        'sid' => $payload['sid'] ?? null,
    ];
}

function sendTransactionalSms(string $to, string $message): array
{
    return sendTwilioMessage('sms', $to, $message);
}

function sendTransactionalWhatsapp(string $to, string $message): array
{
    return sendTwilioMessage('whatsapp', $to, $message);
}

