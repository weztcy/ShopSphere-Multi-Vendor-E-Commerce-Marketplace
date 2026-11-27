<?php

use App\Services\CheckoutService;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('orders:expire', function () {
    $this->info(app(CheckoutService::class)->expire().' reservasi kedaluwarsa dilepas.');
});
Schedule::command('orders:expire')->everyMinute()->withoutOverlapping();
