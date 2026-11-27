<?php

namespace App\Services\Payments;

use App\Models\Payment;

interface PaymentAdapter
{
    public function instructions(Payment $payment): array;

    public function verify(string $payload, string $signature): bool;
}
