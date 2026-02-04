<?php

declare(strict_types=1);

require_once __DIR__ . '/db.php';

/**
 * Cache and return the default country calling code (E.164) configured for outbound messaging.
 */
function getDefaultDialCode(): ?string
{
    static $cached = null;
    static $initialized = false;

    if ($initialized) {
        return $cached;
    }

    $initialized = true;

    try {
        $config = loadConfig();
    } catch (Throwable $e) {
        $cached = null;
        return null;
    }

    $raw = $config['twilio']['default_country_code'] ?? null;
    if (!is_string($raw)) {
        $cached = null;
        return null;
    }

    $digits = preg_replace('/\D+/', '', $raw);
    if ($digits === '') {
        $cached = null;
        return null;
    }

    $cached = '+' . $digits;
    return $cached;
}

/**
 * Normalize a phone-like value into an E.164 formatted string (+<country><number>).
 */
function normalizePhoneNumber(string $value, ?string $preferredDialCode = null): string
{
    $trimmed = trim($value);
    if ($trimmed === '') {
        return '';
    }

    $hasPlusPrefix = str_starts_with($trimmed, '+');
    $digitsOnly = preg_replace('/\D+/', '', $trimmed);

    if ($digitsOnly === '') {
        return '';
    }

    if ($hasPlusPrefix) {
        return '+' . $digitsOnly;
    }

    if (str_starts_with($trimmed, '00')) {
        $international = ltrim($digitsOnly, '0');
        return $international === '' ? '' : '+' . $international;
    }

    $dialCode = $preferredDialCode ?: getDefaultDialCode();
    $dialCodeDigits = preg_replace('/\D+/', '', (string) $dialCode);

    if ($dialCodeDigits === '') {
        $local = ltrim($digitsOnly, '0');
        return $local === '' ? '' : '+' . $local;
    }

    // If the number already starts with the configured dial code digits, assume it's complete.
    if (str_starts_with($digitsOnly, $dialCodeDigits) && strlen($digitsOnly) > strlen($dialCodeDigits) + 4) {
        return '+' . $digitsOnly;
    }

    $localPart = ltrim($digitsOnly, '0');
    if ($localPart === '') {
        return '';
    }

    return '+' . $dialCodeDigits . $localPart;
}

/**
 * Normalize any phone-like input into the shape expected by Twilio,
 * automatically prefixing WhatsApp recipients.
 */
function stripChannelPrefix(string $value): string
{
    $trimmed = trim($value);
    if ($trimmed === '') {
        return '';
    }

    $prefixes = ['whatsapp:', 'sms:', 'tel:', 'phone:'];
    $lower = strtolower($trimmed);

    foreach ($prefixes as $prefix) {
        if (str_starts_with($lower, $prefix)) {
            return ltrim(substr($trimmed, strlen($prefix)));
        }
    }

    return $trimmed;
}

function normalizeRecipientForChannel(string $channel, string $value, ?string $preferredDialCode = null): string
{
    $normalizedInput = stripChannelPrefix($value);
    $normalizedPhone = normalizePhoneNumber($normalizedInput, $preferredDialCode);
    if ($normalizedPhone === '') {
        return '';
    }

    return $channel === 'whatsapp' ? 'whatsapp:' . $normalizedPhone : $normalizedPhone;
}


