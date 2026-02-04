<?php
/**
 * Configuration Template
 * 
 * SECURITY WARNING: Never commit config.php to version control!
 * Copy this file to config.php and update with your actual credentials.
 * 
 * For production:
 * - Use environment variables instead of hardcoding credentials
 * - Set 'debug' => false in SMTP configuration
 * - Use strong database passwords
 * - Restrict allowed_origins to your actual domain(s)
 */

return [
    // Database Configuration
    'host' => 'localhost',
    'port' => 3306,
    'database' => 'login_db',
    'username' => 'your_db_username',
    'password' => 'your_db_password',
    'charset' => 'utf8mb4',

    // CORS Configuration
    // Add your frontend URLs here (no trailing slashes)
    'allowed_origins' => [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        // Add production URLs here:
        // 'https://yourdomain.com',
    ],

    // Gmail SMTP Configuration
    // IMPORTANT: Use Gmail App Password, not your regular password
    // Steps to get App Password:
    // 1. Go to Google Account settings
    // 2. Security → 2-Step Verification (must be enabled)
    // 3. App passwords → Generate new app password
    // 4. Use the generated 16-character password below
    'smtp' => [
        'host' => 'smtp.gmail.com',
        'port' => 587, // Recommended: 587 (STARTTLS). Alternative: 465 (SSL)
        'encryption' => 'tls', // 'tls' for STARTTLS (port 587), 'ssl' for SSL (port 465)
        'username' => 'kavimanikandan27@gmail.com', // Your Gmail address
        'password' => 'ksydpubhwruascbw', // Gmail App Password (16 characters, no spaces)
        'from_email' => 'kavimanikandan27@gmail.com', // Sender email (usually same as username)
        'from_name' => 'Cognivio Billing', // Sender name
        'debug' => false, // Set to true for debugging email issues (set to false in production)
    ],

    // Twilio configuration for SMS and WhatsApp sends
    'twilio' => [
        'account_sid' => 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        'auth_token' => 'your_twilio_auth_token',
        'from_sms' => '+1234567890',       // Verified Twilio SMS number
        'from_whatsapp' => '+1234567890',  // Verified WhatsApp-enabled number
        'default_country_code' => '+91',   // Used to normalize local numbers (e.g. India)
    ],
];

