<?php

namespace App\Http\Controllers;

use App\Models\Address;
use App\Models\CartItem;
use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Review;
use App\Models\SellerOrder;
use App\Models\Store;
use App\Services\Activity;
use App\Services\CheckoutService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CustomerController extends Controller
{
    public function cart(Request $r)
    {
        return CartItem::with('variant.product.store')->where('user_id', $r->user()->id)->get();
    }

    public function addCart(Request $r)
    {
        $d = $r->validate(['variant_id' => 'required|integer|exists:product_variants,id', 'quantity' => 'required|integer|min:1|max:99']);

        return DB::transaction(function () use ($r, $d) {
            DB::table('users')->where('id', $r->user()->id)->lockForUpdate()->first();
            $v = ProductVariant::with('product.store')->findOrFail($d['variant_id']);
            abort_unless($v->product->status === 'ACTIVE' && ! $v->product->hidden && $v->product->store->status === 'ACTIVE', 422, 'Produk tidak tersedia.');
            $item = CartItem::firstOrNew(['user_id' => $r->user()->id, 'product_variant_id' => $v->id]);
            $qty = ($item->quantity ?? 0) + $d['quantity'];
            abort_if($qty > $v->stock || $qty > 99, 422, 'Stok tidak cukup.');
            $item->fill(['quantity' => $qty, 'unit_price' => $v->price])->save();

            return $this->cart($r);
        });
    }

    public function updateCart(Request $r, int $id)
    {
        $d = $r->validate(['quantity' => 'required|integer|min:1|max:99']);

        return DB::transaction(function () use ($r, $id, $d) {
            DB::table('users')->where('id', $r->user()->id)->lockForUpdate()->first();
            $i = CartItem::where('user_id', $r->user()->id)->findOrFail($id);
            abort_if($d['quantity'] > $i->variant->stock, 422, 'Stok tidak cukup.');
            $i->update(['quantity' => $d['quantity'], 'unit_price' => $i->variant->price]);

            return $this->cart($r);
        });
    }

    public function deleteCart(Request $r, int $id)
    {
        return DB::transaction(function () use ($r, $id) {
            DB::table('users')->where('id', $r->user()->id)->lockForUpdate()->first();
            CartItem::where('user_id', $r->user()->id)->findOrFail($id)->delete();

            return $this->cart($r);
        });
    }

    public function wishlist(Request $r)
    {
        return Product::with('store', 'variants', 'category')->whereIn('id', DB::table('wishlist_items')->where('user_id', $r->user()->id)->pluck('product_id'))->get();
    }

    public function toggleWishlist(Request $r)
    {
        $d = $r->validate(['product_id' => 'required|integer|exists:products,id']);
        $q = DB::table('wishlist_items')->where('user_id', $r->user()->id)->where('product_id', $d['product_id']);
        if ($q->exists()) {
            $q->delete();
        } else {
            DB::table('wishlist_items')->insertOrIgnore(['user_id' => $r->user()->id, ...$d]);
        }

        return $this->wishlist($r);
    }

    public function addresses(Request $r)
    {
        return $r->user()->addresses()->orderByDesc('is_default')->get();
    }

    public function saveAddress(Request $r, ?int $id = null)
    {
        $d = $r->validate(['label' => 'required|string|max:50', 'recipient' => 'required|string|max:100', 'phone' => 'required|string|max:25', 'province' => 'required|string|max:100', 'city' => 'required|string|max:100', 'district' => 'required|string|max:100', 'postal_code' => 'required|digits:5', 'detail' => 'required|string|max:1000', 'is_default' => 'boolean']);

        return DB::transaction(function () use ($r, $d, $id) {
            DB::table('users')->where('id', $r->user()->id)->lockForUpdate()->first();
            if ($d['is_default'] ?? false) {
                $r->user()->addresses()->update(['is_default' => false]);
            }$a = $id ? $r->user()->addresses()->findOrFail($id) : new Address(['user_id' => $r->user()->id]);
            $a->fill($d)->save();

            return $a;
        });
    }

    public function deleteAddress(Request $r, int $id)
    {
        $r->user()->addresses()->findOrFail($id)->delete();

        return ['message' => 'Alamat dihapus.'];
    }

    private function checkoutData(Request $r, bool $create = false): array
    {
        return $r->validate(['address_id' => 'required|integer', 'voucher' => 'nullable|string|max:50', 'shipping' => 'nullable|array', 'shipping.*' => 'in:regular,express', ...($create ? ['method' => 'required|in:virtual_account,qris,bank_transfer', 'expected_total' => 'required|integer|min:1'] : [])]);
    }

    public function quote(Request $r, CheckoutService $s)
    {
        return $s->quote($r->user(), $this->checkoutData($r));
    }

    public function checkout(Request $r, CheckoutService $s)
    {
        abort_unless($r->user()->hasVerifiedEmail(), 403, 'Verifikasi email Anda sebelum checkout.');
        $key = $r->header('Idempotency-Key');
        abort_unless(is_string($key) && preg_match('/^[a-zA-Z0-9_-]{8,80}$/', $key), 422, 'Idempotency-Key diperlukan (8–80 karakter).');

        return $s->create($r->user(), $this->checkoutData($r, true), $key);
    }

    public function orders(Request $r, CheckoutService $s)
    {
        $s->expire();

        return Order::with('seller_orders.items.review', 'seller_orders.store', 'payment')->where('user_id', $r->user()->id)->latest()->get();
    }

    public function order(Request $r, int $id)
    {
        return Order::with('seller_orders.items.review', 'seller_orders.store', 'payment')->where('user_id', $r->user()->id)->findOrFail($id);
    }

    public function cancel(Request $r, int $id, CheckoutService $s)
    {
        $r->validate(['reason' => 'required|string|min:5|max:500']);
        $o = Order::where('user_id', $r->user()->id)->findOrFail($id);
        abort_unless($o->payment->status === 'PENDING', 422, 'Hanya pesanan belum dibayar yang dapat dibatalkan di sini.');
        $s->release($o);
        Activity::audit('order.cancelled', 'order:'.$id, ['reason' => $r->reason]);

        return $o->fresh()->load('seller_orders.items.review', 'seller_orders.store', 'payment');
    }

    public function complete(Request $r, int $id, CheckoutService $s)
    {
        return DB::transaction(function () use ($r, $id, $s) {
            $found = SellerOrder::findOrFail($id);
            $parent = Order::where('user_id', $r->user()->id)->lockForUpdate()->findOrFail($found->parent_order_id);
            $so = SellerOrder::lockForUpdate()->findOrFail($id);
            abort_unless(in_array($so->status, ['SHIPPED', 'DELIVERED']), 422, 'Pesanan belum dikirim.');
            $so->update(['status' => 'COMPLETED', 'history' => [...$so->history, ['status' => 'COMPLETED', 'at' => now()->toIso8601String(), 'actor' => $r->user()->id]]]);
            foreach ([['SALE', $so->subtotal], ['COMMISSION', -$so->commission]] as [$type,$amount]) {
                LedgerEntry::create(['store_id' => $so->store_id, 'seller_order_id' => $so->id, 'type' => $type, 'amount' => $amount, 'description' => $so->number]);
            }$s->aggregate($parent);
            Activity::audit('order.completed', 'seller_order:'.$id);
            Activity::notify($so->store->user_id, 'Pesanan selesai', $so->number.' telah diterima pelanggan.');

            return $so;
        }, 3);
    }

    public function review(Request $r, int $product)
    {
        $d = $r->validate(['order_item_id' => 'required|integer', 'rating' => 'required|integer|between:1,5', 'comment' => 'required|string|min:5|max:2000']);
        $item = OrderItem::where('product_id', $product)->findOrFail($d['order_item_id']);
        $so = SellerOrder::findOrFail($item->seller_order_id);
        abort_unless($so->parent_order->user_id === $r->user()->id && $so->status === 'COMPLETED', 403, 'Ulasan hanya untuk pembelian terverifikasi yang selesai.');
        abort_if(Review::where('order_item_id', $item->id)->exists(), 422, 'Produk sudah diulas.');

        return DB::transaction(function () use ($r, $d, $product) {
            $p = Product::lockForUpdate()->findOrFail($product);
            abort_if(Review::where('order_item_id', $d['order_item_id'])->exists(), 422, 'Produk sudah diulas.');
            $review = Review::create([...$d, 'user_id' => $r->user()->id, 'product_id' => $product]);
            $p->update(['rating' => Review::where('product_id', $product)->where('hidden', false)->avg('rating'), 'review_count' => Review::where('product_id', $product)->where('hidden', false)->count()]);

            return $review;
        });
    }

    public function notifications(Request $r)
    {
        return DB::table('marketplace_notifications')->where('user_id', $r->user()->id)->latest()->limit(50)->get();
    }

    public function readNotifications(Request $r)
    {
        DB::table('marketplace_notifications')->where('user_id', $r->user()->id)->update(['read_at' => now()]);

        return ['message' => 'Notifikasi dibaca.'];
    }

    public function application(Request $r)
    {
        $d = $r->validate(['name' => 'required|string|max:100', 'description' => 'required|string|min:20|max:2000', 'city' => 'required|string|max:100', 'address' => 'required|string|max:1000', 'phone' => 'required|string|max:25', 'document' => 'required|file|mimes:pdf,jpg,jpeg,png|max:5120', 'logo' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120', 'banner' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120']);
        $store = $r->user()->store;
        abort_if($store && ! in_array($store->status, ['REJECTED', 'DRAFT']), 422, 'Pengajuan toko sudah ada.');
        $r->validate(['name' => 'unique:stores,name'.($store ? ','.$store->id : '')]);
        $path = $r->file('document')->store('verification', 'local');
        unset($d['document']);
        foreach (['logo', 'banner'] as $image) {
            if ($r->hasFile($image)) {
                $d[$image] = '/api/media/'.basename($r->file($image)->store('products', 'public'));
            } else {
                unset($d[$image]);
            }
        }
        $store = Store::updateOrCreate(['user_id' => $r->user()->id], [...$d, 'slug' => Str::slug($d['name']).'-'.$r->user()->id, 'document_path' => $path, 'status' => 'PENDING_REVIEW', 'reason' => null]);
        Activity::audit('store.applied', 'store:'.$store->id);

        return $store;
    }

    public function ticket(Request $r)
    {
        $d = $r->validate(['subject' => 'required|string|max:150', 'message' => 'required|string|min:10|max:3000', 'parent_order_id' => 'nullable|integer']);
        if (! empty($d['parent_order_id'])) {
            Order::where('user_id', $r->user()->id)->findOrFail($d['parent_order_id']);
        }$id = DB::table('support_tickets')->insertGetId([...$d, 'user_id' => $r->user()->id, 'created_at' => now(), 'updated_at' => now()]);

        return ['id' => $id, 'message' => 'Laporan diterima. Tim kami akan meninjau.'];
    }
}
