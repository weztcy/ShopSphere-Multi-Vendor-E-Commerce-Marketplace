<?php

namespace App\Services\Shipping;

class DemoShipping implements ShippingAdapter
{
    public function quote(string $origin, string $destination, int $grams, string $service): int
    {
        return ($origin === $destination ? 12000 : 18000) * max(1, (int) ceil($grams / 1000)) + ($service === 'express' ? 15000 : 0);
    }
}
