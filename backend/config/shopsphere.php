<?php

return ['frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'), 'webhook_secret' => env('PAYMENT_WEBHOOK_SECRET'), 'sandbox' => env('PAYMENT_SANDBOX', false), 'cookie_secure' => env('AUTH_COOKIE_SECURE', false), 'reservation_minutes' => 30];
