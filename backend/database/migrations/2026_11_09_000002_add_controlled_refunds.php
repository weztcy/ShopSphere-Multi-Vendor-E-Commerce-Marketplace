<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('seller_orders', fn (Blueprint $t) => $t->unsignedBigInteger('discount')->default(0));
        Schema::table('payments', fn (Blueprint $t) => $t->unsignedBigInteger('refunded_amount')->default(0));
        Schema::create('refunds', function (Blueprint $t) {
            $t->id();
            $t->foreignId('payment_id')->constrained();
            $t->foreignId('seller_order_id')->unique()->constrained();
            $t->foreignId('user_id')->constrained();
            $t->string('reference')->unique();
            $t->unsignedBigInteger('amount');
            $t->text('reason');
            $t->string('status')->default('SUCCEEDED');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('refunds');
        Schema::table('payments', fn (Blueprint $t) => $t->dropColumn('refunded_amount'));
        Schema::table('seller_orders', fn (Blueprint $t) => $t->dropColumn('discount'));
    }
};
