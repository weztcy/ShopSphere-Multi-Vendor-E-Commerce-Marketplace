<?php

namespace App\Services\Shipping;

interface ShippingAdapter
{
    public function quote(string $origin, string $destination, int $grams, string $service): int;
}
