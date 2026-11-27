<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('role')->default('customer');
            $t->string('phone')->nullable();
            $t->string('avatar')->nullable();
            $t->boolean('active')->default(true);
        });
        Schema::create('api_tokens', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('hash', 64)->unique();
            $t->timestamp('expires_at');
            $t->timestamps();
        });
        Schema::create('categories', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('slug')->unique();
            $t->string('icon');
            $t->timestamps();
        });
        Schema::create('stores', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->unique()->constrained();
            $t->string('name')->unique();
            $t->string('slug')->unique();
            $t->text('description');
            $t->string('city');
            $t->text('address');
            $t->string('phone');
            $t->string('logo')->nullable();
            $t->string('banner')->nullable();
            $t->string('document_path')->nullable();
            $t->string('status')->default('PENDING_REVIEW')->index();
            $t->text('reason')->nullable();
            $t->unsignedInteger('commission_rate')->nullable();
            $t->timestamps();
        });
        Schema::create('products', function (Blueprint $t) {
            $t->id();
            $t->foreignId('store_id')->constrained();
            $t->foreignId('category_id')->constrained();
            $t->string('name')->index();
            $t->string('slug')->unique();
            $t->text('description');
            $t->string('brand')->nullable();
            $t->unsignedBigInteger('price');
            $t->unsignedBigInteger('original_price')->nullable();
            $t->unsignedInteger('weight')->default(500);
            $t->json('images');
            $t->string('status')->default('DRAFT')->index();
            $t->boolean('hidden')->default(false);
            $t->decimal('rating', 3, 2)->default(0);
            $t->unsignedInteger('review_count')->default(0);
            $t->unsignedInteger('sold')->default(0);
            $t->string('badge')->nullable();
            $t->timestamps();
            $t->index(['category_id', 'status', 'price']);
        });
        Schema::create('product_variants', function (Blueprint $t) {
            $t->id();
            $t->foreignId('product_id')->constrained();
            $t->string('name');
            $t->string('sku')->unique();
            $t->json('options')->nullable();
            $t->unsignedBigInteger('price');
            $t->unsignedInteger('stock')->default(0);
            $t->timestamps();
        });
        Schema::create('addresses', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('label');
            $t->string('recipient');
            $t->string('phone');
            $t->string('province');
            $t->string('city');
            $t->string('district');
            $t->string('postal_code');
            $t->text('detail');
            $t->boolean('is_default')->default(false);
            $t->timestamps();
        });
        Schema::create('cart_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('product_variant_id')->constrained();
            $t->unsignedInteger('quantity');
            $t->unsignedBigInteger('unit_price');
            $t->timestamps();
            $t->unique(['user_id', 'product_variant_id']);
        });
        Schema::create('wishlist_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('product_id')->constrained();
            $t->unique(['user_id', 'product_id']);
        });
        Schema::create('vouchers', function (Blueprint $t) {
            $t->id();
            $t->string('code')->unique();
            $t->string('type')->default('percent');
            $t->unsignedInteger('value');
            $t->unsignedBigInteger('min_spend')->default(0);
            $t->unsignedBigInteger('max_discount')->default(50000);
            $t->unsignedInteger('quota')->default(100);
            $t->unsignedInteger('per_user')->default(1);
            $t->timestamp('starts_at');
            $t->timestamp('ends_at');
            $t->boolean('active')->default(true);
            $t->timestamps();
        });
        Schema::create('parent_orders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->string('number')->unique();
            $t->string('idempotency_key', 80);
            $t->string('status')->default('AWAITING_PAYMENT');
            $t->json('address');
            $t->unsignedBigInteger('subtotal');
            $t->unsignedBigInteger('shipping_total');
            $t->unsignedBigInteger('discount')->default(0);
            $t->unsignedBigInteger('total');
            $t->timestamp('expires_at');
            $t->timestamp('released_at')->nullable();
            $t->timestamps();
            $t->unique(['user_id', 'idempotency_key']);
        });
        Schema::create('seller_orders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('parent_order_id')->constrained('parent_orders');
            $t->foreignId('store_id')->constrained();
            $t->string('number')->unique();
            $t->string('status')->default('AWAITING_PAYMENT')->index();
            $t->unsignedBigInteger('subtotal');
            $t->unsignedBigInteger('shipping');
            $t->string('shipping_service');
            $t->unsignedInteger('commission_rate');
            $t->unsignedBigInteger('commission');
            $t->unsignedBigInteger('net_income');
            $t->string('tracking_number')->nullable();
            $t->json('history');
            $t->timestamps();
        });
        Schema::create('order_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('seller_order_id')->constrained();
            $t->foreignId('product_id')->constrained();
            $t->foreignId('product_variant_id')->constrained();
            $t->string('name');
            $t->string('sku');
            $t->string('image')->nullable();
            $t->json('variant');
            $t->unsignedBigInteger('unit_price');
            $t->unsignedInteger('quantity');
            $t->timestamps();
        });
        Schema::create('payments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('parent_order_id')->unique()->constrained('parent_orders');
            $t->string('reference')->unique();
            $t->string('method');
            $t->string('status')->default('PENDING');
            $t->unsignedBigInteger('amount');
            $t->timestamp('paid_at')->nullable();
            $t->timestamps();
        });
        Schema::create('payment_events', function (Blueprint $t) {
            $t->id();
            $t->string('event_id')->unique();
            $t->foreignId('payment_id')->constrained();
            $t->string('status');
            $t->string('payload_hash');
            $t->timestamps();
        });
        Schema::create('voucher_redemptions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('voucher_id')->constrained();
            $t->foreignId('user_id')->constrained();
            $t->foreignId('parent_order_id')->unique()->constrained('parent_orders');
            $t->string('status')->default('RESERVED');
            $t->unsignedBigInteger('discount');
            $t->timestamps();
        });
        Schema::create('ledger_entries', function (Blueprint $t) {
            $t->id();
            $t->foreignId('store_id')->constrained();
            $t->foreignId('seller_order_id')->constrained();
            $t->string('type');
            $t->bigInteger('amount');
            $t->string('description');
            $t->timestamps();
            $t->unique(['seller_order_id', 'type']);
        });
        Schema::create('reviews', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->foreignId('product_id')->constrained();
            $t->foreignId('order_item_id')->unique()->constrained();
            $t->unsignedTinyInteger('rating');
            $t->text('comment');
            $t->boolean('hidden')->default(false);
            $t->timestamps();
        });
        Schema::create('audit_logs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained();
            $t->string('action');
            $t->string('resource');
            $t->json('details')->nullable();
            $t->timestamps();
        });
        Schema::create('marketplace_notifications', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->string('title');
            $t->text('message');
            $t->timestamp('read_at')->nullable();
            $t->timestamps();
        });
        Schema::create('settings', function (Blueprint $t) {
            $t->string('key')->primary();
            $t->string('value');
        });
        Schema::create('support_tickets', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->foreignId('parent_order_id')->nullable()->constrained('parent_orders');
            $t->string('subject');
            $t->text('message');
            $t->string('status')->default('OPEN');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['support_tickets', 'settings', 'marketplace_notifications', 'audit_logs', 'reviews', 'ledger_entries', 'voucher_redemptions', 'payment_events', 'payments', 'order_items', 'seller_orders', 'parent_orders', 'vouchers', 'wishlist_items', 'cart_items', 'addresses', 'product_variants', 'products', 'stores', 'categories', 'api_tokens'] as $table) {
            Schema::dropIfExists($table);
        }Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['role', 'phone', 'avatar', 'active']));
    }
};
