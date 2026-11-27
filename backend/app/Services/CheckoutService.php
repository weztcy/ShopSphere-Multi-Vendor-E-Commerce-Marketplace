<?php

namespace App\Services;

use App\Models\Address;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Models\SellerOrder;
use App\Models\User;
use App\Models\Voucher;
use App\Services\Shipping\DemoShipping;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CheckoutService
{
    public function quote(User $user, array $data, bool $lock = false): array
    {
        $address = Address::where('user_id', $user->id)->findOrFail($data['address_id']);
        $items = CartItem::with('variant.product.store')->where('user_id', $user->id)->orderBy('product_variant_id')->get();
        if ($items->isEmpty()) {
            throw ValidationException::withMessages(['cart' => 'Keranjang masih kosong.']);
        }
        $groups = [];
        $subtotal = 0;
        $shipping = 0;
        foreach ($items as $item) {
            $v = $lock ? ProductVariant::with('product.store')->lockForUpdate()->findOrFail($item->product_variant_id) : $item->variant;
            $p = $v->product;
            $s = $p->store;
            if ($p->status !== 'ACTIVE' || $p->hidden || $s->status !== 'ACTIVE' || $v->stock < $item->quantity) {
                throw ValidationException::withMessages(['stock' => "Produk {$p->name} tidak tersedia atau stok tidak cukup."]);
            }
            $sid = $s->id;
            if (! isset($groups[$sid])) {
                $groups[$sid] = ['store' => $s, 'items' => [], 'subtotal' => 0, 'weight' => 0, 'service' => $data['shipping'][$sid] ?? 'regular'];
            }
            if (! in_array($groups[$sid]['service'], ['regular', 'express'])) {
                throw ValidationException::withMessages(['shipping' => 'Layanan pengiriman tidak valid.']);
            }
            $line = ['cart_id' => $item->id, 'variant_id' => $v->id, 'product_id' => $p->id, 'name' => $p->name, 'sku' => $v->sku, 'variant' => $v->options ?? [], 'variant_name' => $v->name, 'image' => $p->images[0] ?? null, 'quantity' => $item->quantity, 'unit_price' => $v->price, 'price_changed' => $item->unit_price !== $v->price];
            $groups[$sid]['items'][] = $line;
            $groups[$sid]['subtotal'] += $v->price * $item->quantity;
            $groups[$sid]['weight'] += $p->weight * $item->quantity;
        }
        foreach ($groups as &$g) {
            $g['shipping'] = (new DemoShipping)->quote($g['store']->city, $address->city, $g['weight'], $g['service']);
            $subtotal += $g['subtotal'];
            $shipping += $g['shipping'];
        }unset($g);
        $discount = 0;
        $voucher = null;
        if (! empty($data['voucher'])) {
            $q = Voucher::where('code', strtoupper(trim($data['voucher'])));
            $voucher = ($lock ? $q->lockForUpdate() : $q)->first();
            $error = null;
            if (! $voucher || ! $voucher->active || now()->lt($voucher->starts_at) || now()->gt($voucher->ends_at)) {
                $error = 'Voucher tidak aktif atau sudah kedaluwarsa.';
            } elseif ($subtotal < $voucher->min_spend) {
                $error = 'Minimum belanja voucher belum terpenuhi.';
            } elseif (DB::table('voucher_redemptions')->where('voucher_id', $voucher->id)->where('status', '!=', 'RELEASED')->count() >= $voucher->quota) {
                $error = 'Kuota voucher telah habis.';
            } elseif (DB::table('voucher_redemptions')->where('voucher_id', $voucher->id)->where('user_id', $user->id)->where('status', '!=', 'RELEASED')->count() >= $voucher->per_user) {
                $error = 'Batas penggunaan voucher telah tercapai.';
            }
            if ($error) {
                throw ValidationException::withMessages(['voucher' => $error]);
            }
            $discount = min($subtotal, $voucher->max_discount, $voucher->type === 'percent' ? (int) floor($subtotal * $voucher->value / 100) : $voucher->value);
        }

        return ['groups' => array_values($groups), 'address' => $address, 'subtotal' => $subtotal, 'shipping_total' => $shipping, 'discount' => $discount, 'total' => $subtotal + $shipping - $discount, 'voucher_id' => $voucher?->id, 'shipping_mode' => 'simulasi'];
    }

    public function create(User $user, array $data, string $key): Order
    {
        return DB::transaction(function () use ($user, $data, $key) {
            User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            if ($existing = Order::where('user_id', $user->id)->where('idempotency_key', $key)->first()) {
                return $existing->load('seller_orders.items', 'seller_orders.store', 'payment');
            }
            $q = $this->quote($user, $data, true);
            abort_unless($q['total'] === $data['expected_total'], 409, 'Harga berubah. Periksa ringkasan checkout terbaru.');
            $order = Order::create(['user_id' => $user->id, 'number' => 'SS-'.now()->format('ymd').'-'.Str::upper(Str::random(8)), 'idempotency_key' => $key, 'address' => $q['address']->only(['recipient', 'phone', 'province', 'city', 'district', 'postal_code', 'detail']), 'subtotal' => $q['subtotal'], 'shipping_total' => $q['shipping_total'], 'discount' => $q['discount'], 'total' => $q['total'], 'expires_at' => now()->addMinutes(config('shopsphere.reservation_minutes'))]);
            $global = (int) (DB::table('settings')->where('key', 'commission_rate')->value('value') ?? 5);
            $remainingDiscount = $q['discount'];
            foreach ($q['groups'] as $i => $g) {
                $allocatedDiscount = $i === count($q['groups']) - 1 ? $remainingDiscount : (int) floor($q['discount'] * $g['subtotal'] / $q['subtotal']);
                $remainingDiscount -= $allocatedDiscount;
                $rate = $g['store']->commission_rate ?? $global;
                $commission = (int) floor($g['subtotal'] * $rate / 100);
                $so = SellerOrder::create(['parent_order_id' => $order->id, 'store_id' => $g['store']->id, 'number' => $order->number.'-'.($i + 1), 'subtotal' => $g['subtotal'], 'discount' => $allocatedDiscount, 'shipping' => $g['shipping'], 'shipping_service' => $g['service'], 'commission_rate' => $rate, 'commission' => $commission, 'net_income' => $g['subtotal'] - $commission, 'history' => [['status' => 'AWAITING_PAYMENT', 'at' => now()->toIso8601String(), 'actor' => $user->id]]]);
                foreach ($g['items'] as $line) {
                    OrderItem::create(['seller_order_id' => $so->id, ...array_intersect_key($line, array_flip(['product_id', 'name', 'sku', 'image', 'variant', 'unit_price', 'quantity'])), 'product_variant_id' => $line['variant_id']]);
                    ProductVariant::whereKey($line['variant_id'])->decrement('stock', $line['quantity']);
                }
            }
            Payment::create(['parent_order_id' => $order->id, 'reference' => 'PAY-'.Str::upper(Str::random(16)), 'method' => $data['method'], 'amount' => $q['total']]);
            if ($q['voucher_id']) {
                DB::table('voucher_redemptions')->insert(['voucher_id' => $q['voucher_id'], 'user_id' => $user->id, 'parent_order_id' => $order->id, 'discount' => $q['discount'], 'status' => 'RESERVED', 'created_at' => now(), 'updated_at' => now()]);
            }
            CartItem::where('user_id', $user->id)->delete();
            Activity::audit('checkout.created', 'order:'.$order->id);
            Activity::notify($user->id, 'Pesanan dibuat', "Selesaikan pembayaran {$order->number} dalam 30 menit.");

            return $order->load('seller_orders.items', 'seller_orders.store', 'payment');
        }, 3);
    }

    public function release(Order $order, string $status = 'CANCELLED'): void
    {
        DB::transaction(function () use ($order, $status) {
            $o = Order::lockForUpdate()->findOrFail($order->id);
            $p = Payment::where('parent_order_id', $o->id)->lockForUpdate()->firstOrFail();
            if ($p->status !== 'PENDING' || $o->released_at) {
                return;
            }
            foreach ($o->seller_orders()->with('items')->orderBy('id')->get() as $so) {
                foreach ($so->items->sortBy('product_variant_id') as $item) {
                    ProductVariant::whereKey($item->product_variant_id)->increment('stock', $item->quantity);
                }$so->update(['status' => 'CANCELLED', 'history' => [...$so->history, ['status' => 'CANCELLED', 'at' => now()->toIso8601String(), 'reason' => $status]]]);
            }
            $p->update(['status' => $status === 'CANCELLED' ? 'FAILED' : $status]);
            $o->update(['status' => 'CANCELLED', 'released_at' => now()]);
            DB::table('voucher_redemptions')->where('parent_order_id', $o->id)->update(['status' => 'RELEASED']);
            Activity::audit('checkout.released', 'order:'.$o->id, ['reason' => $status]);
        }, 3);
    }

    public function expire(): int
    {
        $orders = Order::where('status', 'AWAITING_PAYMENT')->where('expires_at', '<=', now())->get();
        foreach ($orders as $o) {
            $this->release($o, 'EXPIRED');
        }

return $orders->count();
    }

    public function aggregate(Order $order): void
    {
        $s = $order->seller_orders()->pluck('status')->unique();
        $status = $s->count() === 1 ? $s->first() : ($s->contains('REFUNDED') ? 'PARTIALLY_REFUNDED' : ($s->contains('SHIPPED') || $s->contains('COMPLETED') || $s->contains('DELIVERED') ? 'PARTIALLY_FULFILLED' : 'PROCESSING'));
        $order->update(['status' => $status]);
    }
}
