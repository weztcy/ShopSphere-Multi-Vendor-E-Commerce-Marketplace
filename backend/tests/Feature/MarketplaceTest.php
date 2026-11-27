<?php

namespace Tests\Feature;

use App\Models\Address;
use App\Models\CartItem;
use App\Models\Category;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\SellerOrder;
use App\Models\Store;
use App\Models\User;
use App\Models\Voucher;
use App\Notifications\QueuedVerifyEmail;
use App\Services\CheckoutService;
use App\Services\PaymentService;
use App\Services\RefundService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class MarketplaceTest extends TestCase
{
    use RefreshDatabase;

    private User $buyer;

    private User $seller;

    private Store $shop;

    private Product $product;

    private ProductVariant $variant;

    private Address $address;

    protected function setUp(): void
    {
        parent::setUp();
        config(['shopsphere.frontend_url' => 'http://localhost:3100', 'shopsphere.webhook_secret' => str_repeat('test', 16), 'shopsphere.sandbox' => true]);
        $this->buyer = $this->user('buyer');
        $this->seller = $this->user('seller');
        $this->shop = $this->store($this->seller, 'Shop A');
        [$this->product,$this->variant] = $this->product($this->shop);
        $this->address = Address::create(['user_id' => $this->buyer->id, 'label' => 'Rumah', 'recipient' => 'Buyer', 'phone' => '081234567890', 'province' => 'DKI Jakarta', 'city' => 'Jakarta', 'district' => 'Menteng', 'postal_code' => '12345', 'detail' => 'Jl. Melati 1']);
    }

    private function user(string $name): User
    {
        $u = User::create(['name' => $name, 'email' => $name.'@example.test', 'password' => 'Secure1234']);
        $u->forceFill(['email_verified_at' => now()])->save();

        return $u;
    }

    private function store(User $u, string $name): Store
    {
        return Store::create(['user_id' => $u->id, 'name' => $name, 'slug' => strtolower(str_replace(' ', '-', $name)), 'description' => 'Toko pengujian produk lokal yang berkualitas.', 'city' => 'Jakarta', 'address' => 'Jalan Test', 'phone' => '08123456', 'status' => 'ACTIVE']);
    }

    private function product(Store $s, string $name = 'Produk Test', int $stock = 5): array
    {
        $cat = Category::firstOrCreate(['slug' => 'test'], ['name' => 'Test', 'icon' => 'shirt']);
        $p = Product::create(['store_id' => $s->id, 'category_id' => $cat->id, 'name' => $name, 'slug' => strtolower(str_replace(' ', '-', $name)), 'description' => 'Produk original berkualitas untuk pengujian.', 'price' => 100000, 'weight' => 500, 'images' => ['/products/1.jpg'], 'status' => 'ACTIVE']);
        $v = ProductVariant::create(['product_id' => $p->id, 'name' => 'Original', 'sku' => 'SKU-'.$p->id, 'price' => 100000, 'stock' => $stock, 'options' => ['Model' => 'Original']]);

        return [$p, $v];
    }

    private function token(User $u): string
    {
        $raw = bin2hex(random_bytes(24));
        DB::table('api_tokens')->insert(['user_id' => $u->id, 'hash' => hash('sha256', $raw), 'expires_at' => now()->addDay(), 'created_at' => now(), 'updated_at' => now()]);

        return $raw;
    }

    private function loginAs(User $u): static
    {
        return $this->withToken($this->token($u));
    }

    private function add(?ProductVariant $v = null, ?User $u = null, int $q = 1): void
    {
        $v ??= $this->variant;
        $u ??= $this->buyer;
        CartItem::create(['user_id' => $u->id, 'product_variant_id' => $v->id, 'quantity' => $q, 'unit_price' => $v->price]);
    }

    private function checkout(?array $extra = null): Order
    {
        $this->add();
        $data = ['address_id' => $this->address->id, 'method' => 'virtual_account', ...($extra ?? [])];
        $quote = app(CheckoutService::class)->quote($this->buyer, $data);

        return app(CheckoutService::class)->create($this->buyer, [...$data, 'expected_total' => $quote['total']], 'test-checkout-key');
    }

    private function pay(Order $o): void
    {
        app(PaymentService::class)->process(['event_id' => 'event-'.$o->id, 'reference' => $o->payment->reference, 'amount' => $o->total, 'status' => 'PAID']);
    }

    public function test_public_catalog_excludes_inactive_stores_and_hidden_products(): void
    {
        $this->getJson('/api/products')->assertOk()->assertJsonPath('total', 1);
        $this->shop->update(['status' => 'SUSPENDED']);
        $this->getJson('/api/products')->assertOk()->assertJsonPath('total', 0);
        $this->getJson('/api/products/'.$this->product->slug)->assertNotFound();
    }

    public function test_catalog_search_filter_and_sort(): void
    {
        [$p,$v] = $this->product($this->shop, 'Produk Mahal');
        $p->update(['price' => 200000]);
        $this->getJson('/api/products?q=Mahal&min_price=150000&sort=price_desc')->assertOk()->assertJsonPath('total', 1)->assertJsonPath('data.0.name', 'Produk Mahal');
    }

    public function test_password_is_hashed_and_registration_sends_verification(): void
    {
        Notification::fake();
        $this->withHeader('Origin', 'http://localhost:3100')->postJson('/api/auth/register', ['name' => 'New', 'email' => 'new@example.test', 'password' => 'Secure1234', 'password_confirmation' => 'Secure1234'])->assertOk()->assertCookie('shopsphere_session');
        $u = User::where('email', 'new@example.test')->firstOrFail();
        $this->assertTrue(Hash::check('Secure1234', $u->password));
        $this->assertNull($u->email_verified_at);
        Notification::assertSentTo($u, QueuedVerifyEmail::class);
    }

    public function test_signed_email_verification(): void
    {
        $this->buyer->forceFill(['email_verified_at' => null])->save();
        $url = URL::temporarySignedRoute('verification.verify', now()->addHour(), ['id' => $this->buyer->id, 'hash' => sha1($this->buyer->email)]);
        $this->get($url)->assertRedirect();
        $this->assertNotNull($this->buyer->fresh()->email_verified_at);
    }

    public function test_invalid_verification_signature_is_rejected(): void
    {
        $this->get('/api/auth/verify-email/'.$this->buyer->id.'/bad')->assertForbidden();
    }

    public function test_login_csrf_from_foreign_origin_is_rejected(): void
    {
        $this->withHeader('Origin', 'https://attacker.example')->postJson('/api/auth/login', ['email' => $this->buyer->email, 'password' => 'Secure1234'])->assertForbidden();
    }

    public function test_login_does_not_return_password_or_raw_token(): void
    {
        $this->withHeader('Origin', 'http://localhost:3100')->postJson('/api/auth/login', ['email' => $this->buyer->email, 'password' => 'Secure1234'])->assertOk()->assertJsonMissingPath('user.password')->assertJsonMissingPath('token')->assertCookie('shopsphere_session');
    }

    public function test_unauthenticated_and_non_admin_requests_are_blocked(): void
    {
        $this->getJson('/api/cart')->assertUnauthorized();
        $this->loginAs($this->buyer)->getJson('/api/admin/dashboard')->assertForbidden();
    }

    public function test_cart_does_not_reserve_stock(): void
    {
        $this->loginAs($this->buyer)->postJson('/api/cart/items', ['variant_id' => $this->variant->id, 'quantity' => 2])->assertOk();
        $this->assertEquals(5, $this->variant->fresh()->stock);
    }

    public function test_cart_ownership_is_enforced(): void
    {
        $this->add();
        $id = CartItem::first()->id;
        $other = $this->user('other');
        $this->loginAs($other)->patchJson('/api/cart/items/'.$id, ['quantity' => 2])->assertNotFound();
    }

    public function test_checkout_splits_stores_and_snapshots_prices(): void
    {
        $otherStore = $this->store($this->user('seller2'), 'Shop B');
        [$p2,$v2] = $this->product($otherStore, 'Produk Kedua');
        $this->add($v2);
        $o = $this->checkout();
        $this->assertCount(2, $o->seller_orders);
        $this->assertEquals(24000, $o->shipping_total);
        $this->assertEquals(224000, $o->total);
        $this->assertEquals(4, $this->variant->fresh()->stock);
        $this->assertEquals(0, CartItem::count());
        $this->product->update(['name' => 'Changed', 'price' => 200000]);
        $this->assertDatabaseHas('order_items', ['name' => 'Produk Test', 'unit_price' => 100000]);
    }

    public function test_checkout_is_idempotent(): void
    {
        $o = $this->checkout();
        $again = app(CheckoutService::class)->create($this->buyer, ['address_id' => $this->address->id, 'method' => 'virtual_account', 'expected_total' => $o->total], 'test-checkout-key');
        $this->assertSame($o->id, $again->id);
        $this->assertEquals(1, Order::count());
        $this->assertEquals(4, $this->variant->fresh()->stock);
    }

    public function test_checkout_rejects_changed_total_without_reserving_stock(): void
    {
        $this->add();
        $this->loginAs($this->buyer)->withHeader('Idempotency-Key', 'changed-price-key')->postJson('/api/checkout', ['address_id' => $this->address->id, 'method' => 'virtual_account', 'expected_total' => 1])->assertConflict();
        $this->assertSame(5, $this->variant->fresh()->stock);
        $this->assertEquals(0, Order::count());
    }

    public function test_unverified_buyer_cannot_checkout(): void
    {
        $this->buyer->forceFill(['email_verified_at' => null])->save();
        $this->add();
        $this->loginAs($this->buyer)->withHeader('Idempotency-Key', 'unverified-key')->postJson('/api/checkout', ['address_id' => $this->address->id, 'method' => 'virtual_account', 'expected_total' => 112000])->assertForbidden();
    }

    public function test_checkout_cannot_use_someone_elses_address(): void
    {
        $this->add();
        $other = $this->user('other');
        $this->address->update(['user_id' => $other->id]);
        $this->loginAs($this->buyer)->postJson('/api/checkout/quote', ['address_id' => $this->address->id])->assertNotFound();
    }

    public function test_voucher_is_validated_and_quota_is_reserved(): void
    {
        Voucher::create(['code' => 'TEST10', 'type' => 'percent', 'value' => 10, 'min_spend' => 100000, 'max_discount' => 50000, 'quota' => 1, 'per_user' => 1, 'starts_at' => now()->subDay(), 'ends_at' => now()->addDay()]);
        $o = $this->checkout(['voucher' => 'TEST10']);
        $this->assertEquals(10000, $o->discount);
        $this->assertEquals(102000, $o->total);
        $this->add();
        $this->loginAs($this->buyer)->postJson('/api/checkout/quote', ['address_id' => $this->address->id, 'voucher' => 'TEST10'])->assertUnprocessable();
    }

    public function test_expired_voucher_is_rejected(): void
    {
        Voucher::create(['code' => 'EXPIRED', 'value' => 10, 'starts_at' => now()->subDays(2), 'ends_at' => now()->subDay()]);
        $this->add();
        $this->loginAs($this->buyer)->postJson('/api/checkout/quote', ['address_id' => $this->address->id, 'voucher' => 'EXPIRED'])->assertUnprocessable();
    }

    public function test_last_unit_cannot_be_sold_twice(): void
    {
        $this->variant->update(['stock' => 1]);
        $o = $this->checkout();
        $this->add();
        $this->loginAs($this->buyer)->withHeader('Idempotency-Key', 'second-checkout-key')->postJson('/api/checkout', ['address_id' => $this->address->id, 'method' => 'virtual_account', 'expected_total' => $o->total])->assertUnprocessable();
        $this->assertEquals(0, $this->variant->fresh()->stock);
        $this->assertEquals(1, Order::count());
    }

    public function test_invalid_signature_cannot_mark_payment_paid(): void
    {
        $o = $this->checkout();
        $this->postJson('/api/webhooks/payments/sandbox', ['event_id' => 'fake', 'reference' => $o->payment->reference, 'amount' => $o->total, 'status' => 'PAID'])->assertUnauthorized();
        $this->assertSame('PENDING', $o->payment->fresh()->status);
    }

    public function test_verified_webhook_is_idempotent(): void
    {
        $o = $this->checkout();
        $event = ['event_id' => 'valid-event', 'reference' => $o->payment->reference, 'amount' => $o->total, 'status' => 'PAID'];
        $json = json_encode($event);
        $sig = hash_hmac('sha256', $json, config('shopsphere.webhook_secret'));
        for ($i = 0; $i < 2; $i++) {
            $this->call('POST', '/api/webhooks/payments/sandbox', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json', 'HTTP_X_PAYMENT_SIGNATURE' => $sig], $json)->assertOk();
        }$this->assertEquals(1, DB::table('payment_events')->count());
        $this->assertEquals(1, $this->product->fresh()->sold);
        $this->assertSame('PAID', $o->payment->fresh()->status);
    }

    public function test_wrong_payment_amount_is_rejected(): void
    {
        $o = $this->checkout();
        $event = ['event_id' => 'wrong-amount', 'reference' => $o->payment->reference, 'amount' => 1, 'status' => 'PAID'];
        $json = json_encode($event);
        $sig = hash_hmac('sha256', $json, config('shopsphere.webhook_secret'));
        $this->call('POST', '/api/webhooks/payments/sandbox', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json', 'HTTP_X_PAYMENT_SIGNATURE' => $sig], $json)->assertUnprocessable();
        $this->assertSame('PENDING', $o->payment->fresh()->status);
    }

    public function test_expired_checkout_releases_stock_exactly_once(): void
    {
        $o = $this->checkout();
        $o->update(['expires_at' => now()->subMinute()]);
        app(CheckoutService::class)->expire();
        app(CheckoutService::class)->expire();
        $this->assertSame(5, $this->variant->fresh()->stock);
        $this->assertSame('EXPIRED', $o->payment->fresh()->status);
    }

    public function test_late_paid_event_cannot_revive_expired_reservation(): void
    {
        $o = $this->checkout();
        $o->update(['expires_at' => now()->subMinute()]);
        $this->pay($o);
        $this->assertSame('EXPIRED', $o->payment->fresh()->status);
        $this->assertSame(5, $this->variant->fresh()->stock);
    }

    public function test_seller_cannot_edit_another_stores_inventory_or_order(): void
    {
        $o = $this->checkout();
        $other = $this->user('seller2');
        $this->store($other, 'Shop B');
        $this->loginAs($other)->patchJson('/api/seller/inventory/'.$this->variant->id, ['stock' => 99])->assertNotFound();
        $this->patchJson('/api/seller/orders/'.$o->seller_orders[0]->id.'/status', ['status' => 'PROCESSING'])->assertNotFound();
    }

    public function test_order_status_cannot_skip_fulfillment_steps(): void
    {
        $o = $this->checkout();
        $this->pay($o);
        $this->loginAs($this->seller)->patchJson('/api/seller/orders/'.$o->seller_orders[0]->id.'/status', ['status' => 'SHIPPED', 'tracking_number' => 'TEST123'])->assertUnprocessable();
    }

    public function test_fulfillment_credits_immutable_ledger_and_allows_verified_review(): void
    {
        $o = $this->checkout();
        $this->pay($o);
        $id = $o->seller_orders[0]->id;
        $this->loginAs($this->seller);
        foreach (['PROCESSING', 'READY_TO_SHIP', 'SHIPPED'] as $status) {
            $this->patchJson('/api/seller/orders/'.$id.'/status', ['status' => $status, 'tracking_number' => 'TEST123'])->assertOk();
        }$this->loginAs($this->buyer)->postJson('/api/seller-orders/'.$id.'/complete')->assertOk();
        $this->assertEquals(95000, LedgerEntry::sum('amount'));
        $this->postJson('/api/seller-orders/'.$id.'/complete')->assertUnprocessable();
        $this->assertEquals(2, LedgerEntry::count());
        $this->postJson('/api/products/'.$this->product->id.'/reviews', ['order_item_id' => OrderItem::first()->id, 'rating' => 5, 'comment' => 'Sangat bagus dan sesuai.'])->assertCreated();
        $this->assertEquals(5, $this->product->fresh()->rating);
    }

    public function test_unpurchased_product_cannot_be_reviewed(): void
    {
        $o = $this->checkout();
        $this->loginAs($this->buyer)->postJson('/api/products/'.$this->product->id.'/reviews', ['order_item_id' => OrderItem::first()->id, 'rating' => 5, 'comment' => 'Review sebelum menerima.'])->assertForbidden();
    }

    public function test_admin_actions_require_reason_and_create_audit(): void
    {
        $a = $this->user('admin');
        $a->forceFill(['role' => 'admin'])->save();
        $this->loginAs($a)->patchJson('/api/admin/stores/'.$this->shop->id.'/status', ['status' => 'SUSPENDED'])->assertUnprocessable();
        $this->patchJson('/api/admin/stores/'.$this->shop->id.'/status', ['status' => 'SUSPENDED', 'reason' => 'Dokumen perlu ditinjau.'])->assertOk();
        $this->assertDatabaseHas('audit_logs', ['action' => 'admin.store_status', 'user_id' => $a->id]);
    }

    public function test_private_store_document_path_is_not_public(): void
    {
        $this->shop->update(['document_path' => 'verification/private.pdf']);
        $this->getJson('/api/stores/'.$this->shop->slug)->assertOk()->assertJsonMissingPath('document_path');
        $this->getJson('/api/admin/stores/'.$this->shop->id.'/document')->assertUnauthorized();
    }

    public function test_registration_does_not_allow_role_escalation(): void
    {
        Notification::fake();
        $this->withHeader('Origin', 'http://localhost:3100')->postJson('/api/auth/register', ['name' => 'New', 'email' => 'new@example.test', 'password' => 'Secure1234', 'password_confirmation' => 'Secure1234', 'role' => 'admin'])->assertOk()->assertJsonPath('user.role', 'customer');
    }

    public function test_suspended_store_cannot_publish_or_accept_cart(): void
    {
        $this->shop->update(['status' => 'SUSPENDED']);
        $this->loginAs($this->seller)->getJson('/api/seller/dashboard')->assertForbidden();
        $this->loginAs($this->buyer)->postJson('/api/cart/items', ['variant_id' => $this->variant->id, 'quantity' => 1])->assertUnprocessable();
    }

    public function test_password_reset_revokes_existing_sessions(): void
    {
        $raw = $this->token($this->buyer);
        $token = Password::createToken($this->buyer);
        $this->withHeader('Origin', 'http://localhost:3100')->postJson('/api/auth/reset-password', ['email' => $this->buyer->email, 'token' => $token, 'password' => 'Changed1234', 'password_confirmation' => 'Changed1234'])->assertOk();
        $this->withToken($raw)->getJson('/api/me')->assertUnauthorized();
    }

    public function test_seller_rejection_refunds_paid_order_and_restores_stock_once(): void
    {
        $o = $this->checkout();
        $this->pay($o);
        $id = $o->seller_orders[0]->id;
        $this->loginAs($this->seller)->patchJson('/api/seller/orders/'.$id.'/reject', ['reason' => 'Produk tidak lolos pemeriksaan kualitas.'])->assertOk();
        $this->patchJson('/api/seller/orders/'.$id.'/reject', ['reason' => 'Pengulangan webhook refund.'])->assertOk();
        $this->assertEquals(1, DB::table('refunds')->count());
        $this->assertEquals(5, $this->variant->fresh()->stock);
        $this->assertEquals('REFUNDED', $o->payment->fresh()->status);
        $this->assertEquals($o->total, $o->payment->fresh()->refunded_amount);
    }

    public function test_refund_allocates_marketplace_discount_without_over_refunding(): void
    {
        $other = $this->store($this->user('seller2'), 'Shop B');
        [$p2,$v2] = $this->product($other, 'Produk Kedua');
        $this->add($v2);
        Voucher::create(['code' => 'TEST10', 'value' => 10, 'min_spend' => 0, 'max_discount' => 50000, 'quota' => 10, 'per_user' => 1, 'starts_at' => now()->subDay(), 'ends_at' => now()->addDay()]);
        $o = $this->checkout(['voucher' => 'TEST10']);
        $this->pay($o);
        $s = app(RefundService::class);
        $s->refund($o->seller_orders[0]->id, 'Refund sebelum pengiriman.', $this->seller->id);
        $this->assertEquals('PARTIALLY_REFUNDED', $o->payment->fresh()->status);
        $s->refund($o->seller_orders[1]->id, 'Refund sebelum pengiriman.', $this->seller->id);
        $this->assertEquals($o->total, DB::table('refunds')->sum('amount'));
        $this->assertEquals('REFUNDED', $o->fresh()->status);
    }

    public function test_seller_cannot_refund_other_sellers_order(): void
    {
        $o = $this->checkout();
        $this->pay($o);
        $other = $this->user('seller2');
        $this->store($other, 'Shop B');
        $this->loginAs($other)->patchJson('/api/seller/orders/'.$o->seller_orders[0]->id.'/reject', ['reason' => 'Unauthorized refund attempt.'])->assertNotFound();
    }

    public function test_refund_after_shipping_is_rejected(): void
    {
        $o = $this->checkout();
        $this->pay($o);
        $id = $o->seller_orders[0]->id;
        $so = SellerOrder::findOrFail($id);
        $so->update(['status' => 'SHIPPED']);
        $admin = $this->user('admin');
        $admin->forceFill(['role' => 'admin'])->save();
        $this->loginAs($admin)->patchJson('/api/admin/seller-orders/'.$id.'/refund', ['reason' => 'Refund after shipping attempt.'])->assertUnprocessable();
        $this->assertEquals(0, DB::table('refunds')->count());
    }

    public function test_invalid_product_image_upload_is_rejected(): void
    {
        $this->loginAs($this->seller)->post('/api/seller/uploads', ['image' => UploadedFile::fake()->create('payload.php', 10, 'application/x-httpd-php')], ['Accept' => 'application/json'])->assertUnprocessable();
    }

    public function test_auth_rate_limit_has_a_separate_counter_from_public_catalog(): void
    {
        for ($i = 0; $i < 7; $i++) {
            $this->getJson('/api/products')->assertOk();
        }for ($i = 0; $i < 5; $i++) {
            $this->withHeader('Origin', 'http://localhost:3100')->postJson('/api/auth/login', ['email' => $this->buyer->email, 'password' => 'wrong-password'])->assertUnprocessable();
        }$this->postJson('/api/auth/login', ['email' => $this->buyer->email, 'password' => 'wrong-password'])->assertTooManyRequests();
    }

    public function test_commission_changes_do_not_rewrite_order_snapshots(): void
    {
        $o = $this->checkout();
        DB::table('settings')->updateOrInsert(['key' => 'commission_rate'],['value' => '15']);
        $this->assertEquals(5000,$o->seller_orders[0]->fresh()->commission);
        $this->assertEquals(95000,$o->seller_orders[0]->fresh()->net_income);
    }

    public function test_variant_without_options_has_a_valid_order_snapshot(): void
    {
        $this->variant->update(['options' => null]);
        $o = $this->checkout();
        $this->assertSame([],$o->seller_orders[0]->items[0]->variant);
        $this->assertEquals(4,$this->variant->fresh()->stock);
    }
}
