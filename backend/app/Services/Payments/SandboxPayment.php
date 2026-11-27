<?php

namespace App\Services\Payments;

use App\Models\Payment;

class SandboxPayment implements PaymentAdapter
{
    public function instructions(Payment $p): array
    {
        return ['provider' => 'sandbox', 'reference' => $p->reference, 'amount' => $p->amount, 'message' => 'Simulasi lokal. Tidak menerima uang nyata.', 'methods' => ['virtual_account', 'qris', 'bank_transfer']];
    }

    public function verify(string $payload, string $signature): bool
    {
        $secret = config('shopsphere.webhook_secret');

        return is_string($secret) && strlen($secret) >= 32 && hash_equals(hash_hmac('sha256', $payload, $secret), $signature);
    }
}
