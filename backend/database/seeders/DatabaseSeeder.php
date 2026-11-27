<?php

namespace Database\Seeders;

use App\Models\Address;
use App\Models\Category;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Review;
use App\Models\SellerOrder;
use App\Models\Store;
use App\Models\User;
use App\Models\Voucher;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (User::where('email', 'admin@shopsphere.test')->exists()) {
            return;
        }
        $password = env('DEMO_PASSWORD');
        if (! $password) {
            throw new \RuntimeException('DEMO_PASSWORD wajib diisi untuk seeding.');
        }
        $admin = User::create(['name' => 'Admin ShopSphere', 'email' => 'admin@shopsphere.test', 'password' => $password]);
        $admin->forceFill(['role' => 'admin', 'email_verified_at' => now()])->save();
        $customer = User::create(['name' => 'Dimas Pratama', 'email' => 'customer@shopsphere.test', 'password' => $password, 'phone' => '081234567890']);
        $customer->forceFill(['email_verified_at' => now()])->save();
        $address = ['label' => 'Rumah', 'recipient' => 'Dimas Pratama', 'phone' => '081234567890', 'province' => 'DKI Jakarta', 'city' => 'Jakarta', 'district' => 'Kebayoran Baru', 'postal_code' => '12160', 'detail' => 'Jl. Melati No. 24, RT 02/RW 04', 'is_default' => true];
        Address::create(['user_id' => $customer->id, ...$address]);
        $categories = [];
        foreach ([['Elektronik', 'elektronik', 'headphones'], ['Fashion', 'fashion', 'shirt'], ['Rumah & Living', 'rumah', 'armchair'], ['Kecantikan', 'kecantikan', 'sparkles'], ['Olahraga', 'olahraga', 'bike'], ['Makanan & Minuman', 'makanan', 'coffee']] as [$name,$slug,$icon]) {
            $categories[$slug] = Category::create(compact('name', 'slug', 'icon'));
        }
        $stores = [];
        foreach (['Nusa Tech' => 'Jakarta', 'Langkah Studio' => 'Bandung', 'Ruang & Rupa' => 'Yogyakarta', 'Bumi Botanics' => 'Bali', 'Outdoor Society' => 'Surabaya', 'Kopi Nusantara' => 'Aceh'] as $name => $city) {
            $slug = Str::slug($name);
            $user = User::create(['name' => $name, 'email' => $slug.'@shopsphere.test', 'password' => $password]);
            $user->forceFill(['email_verified_at' => now()])->save();
            $stores[$name] = Store::create(['user_id' => $user->id, 'name' => $name, 'slug' => $slug, 'description' => 'Pilihan berkualitas yang dikurasi dengan sepenuh hati. Temukan kebutuhan favorit Anda bersama '.$name.'.', 'city' => $city, 'address' => 'Jl. Merdeka No. 10, '.$city, 'phone' => '081234567800', 'status' => 'ACTIVE']);
        }
        DB::table('settings')->insert(['key' => 'commission_rate', 'value' => '5']);
        $seed = json_decode(file_get_contents(database_path('data/catalog.json')), true);
        foreach ($seed as $i => $d) {
            $p = Product::create(['store_id' => $stores[$d['store']]->id, 'category_id' => $categories[$d['category']]->id, 'name' => $d['name'], 'slug' => Str::slug($d['name']), 'description' => $d['name'].' dirancang untuk menemani keseharian Anda. Material pilihan, detail yang dipikirkan dengan baik, dan kualitas yang dapat diandalkan. Produk original dari toko lokal terverifikasi. Dikemas dengan aman sebelum dikirim. Garansi toko 30 hari untuk cacat produksi.', 'brand' => $d['store'], 'price' => $d['price'], 'original_price' => $d['original_price'], 'weight' => $d['category'] === 'rumah' ? 1800 : 500, 'images' => [$d['image']], 'status' => 'ACTIVE', 'rating' => 5, 'review_count' => 1, 'sold' => 1200 - $i * 53, 'badge' => $d['badge']]);
            $v = ProductVariant::create(['product_id' => $p->id, 'name' => 'Original', 'sku' => 'SS-'.str_pad((string) $p->id, 4, '0', STR_PAD_LEFT).'-ORI', 'options' => ['Model' => 'Original'], 'price' => $p->price, 'stock' => 30 + $i]);
            ProductVariant::create(['product_id' => $p->id, 'name' => 'Premium', 'sku' => 'SS-'.str_pad((string) $p->id, 4, '0', STR_PAD_LEFT).'-PRE', 'options' => ['Model' => 'Premium'], 'price' => $p->price + 50000, 'stock' => 12]);
            $o = Order::create(['user_id' => $customer->id, 'number' => 'SS-DEMO-'.($i + 1), 'idempotency_key' => 'seed-order-'.($i + 1), 'status' => 'COMPLETED', 'address' => $address, 'subtotal' => $p->price, 'shipping_total' => 18000, 'total' => $p->price + 18000, 'expires_at' => now()->subDays(5), 'created_at' => now()->subDays(7)]);
            $commission = (int) floor($p->price * 0.05);
            $so = SellerOrder::create(['parent_order_id' => $o->id, 'store_id' => $p->store_id, 'number' => $o->number.'-1', 'status' => 'COMPLETED', 'subtotal' => $p->price, 'shipping' => 18000, 'shipping_service' => 'regular', 'commission_rate' => 5, 'commission' => $commission, 'net_income' => $p->price - $commission, 'tracking_number' => 'DEMO'.str_pad((string) $i, 10, '0', STR_PAD_LEFT), 'history' => [['status' => 'PAID', 'at' => now()->subDays(7)->toIso8601String()], ['status' => 'SHIPPED', 'at' => now()->subDays(6)->toIso8601String()], ['status' => 'COMPLETED', 'at' => now()->subDays(5)->toIso8601String()]]]);
            $item = OrderItem::create(['seller_order_id' => $so->id, 'product_id' => $p->id, 'product_variant_id' => $v->id, 'name' => $p->name, 'sku' => $v->sku, 'image' => $d['image'], 'variant' => $v->options, 'unit_price' => $p->price, 'quantity' => 1]);
            Payment::create(['parent_order_id' => $o->id, 'reference' => 'PAY-DEMO-'.($i + 1), 'method' => 'virtual_account', 'status' => 'PAID', 'amount' => $o->total, 'paid_at' => now()->subDays(7)]);
            Review::create(['user_id' => $customer->id, 'product_id' => $p->id, 'order_item_id' => $item->id, 'rating' => 5, 'comment' => 'Kualitas sesuai harapan, dikemas rapi dan pengiriman cepat. Terima kasih!']);
            foreach ([['SALE', $p->price], ['COMMISSION', -$commission]] as [$type,$amount]) {
                LedgerEntry::create(['store_id' => $p->store_id, 'seller_order_id' => $so->id, 'type' => $type, 'amount' => $amount, 'description' => $so->number]);
            }
        }
        Voucher::create(['code' => 'SPHERE10', 'type' => 'percent', 'value' => 10, 'min_spend' => 100000, 'max_discount' => 50000, 'quota' => 1000, 'per_user' => 3, 'starts_at' => now()->subDay(), 'ends_at' => now()->addMonths(6), 'active' => true]);
        $applicant = User::create(['name' => 'Alya Handmade', 'email' => 'alya@shopsphere.test', 'password' => $password]);
        $applicant->forceFill(['email_verified_at' => now()])->save();
        Store::create(['user_id' => $applicant->id, 'name' => 'Alya Handmade', 'slug' => 'alya-handmade', 'description' => 'Kerajinan tangan lokal untuk rumah yang lebih personal.', 'city' => 'Bandung', 'address' => 'Jl. Anggrek No. 8', 'phone' => '081234567899', 'status' => 'PENDING_REVIEW']);
    }
}
