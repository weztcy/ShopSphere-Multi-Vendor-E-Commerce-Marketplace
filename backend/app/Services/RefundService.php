<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\SellerOrder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RefundService
{
    // Local policy: full refund of one seller order before shipment. No partial item refund.
    public function refund(int $id, string $reason, int $actor): array
    {
        abort_unless(config('shopsphere.sandbox') && app()->environment(['local', 'testing']), 503, 'Adapter refund live belum dikonfigurasi.');

        return DB::transaction(function () use ($id, $reason, $actor) {
            $found = SellerOrder::findOrFail($id);
            $order = Order::lockForUpdate()->findOrFail($found->parent_order_id);
            $payment = Payment::where('parent_order_id', $order->id)->lockForUpdate()->firstOrFail();
            $so = SellerOrder::lockForUpdate()->findOrFail($id);
            if ($old = DB::table('refunds')->where('seller_order_id', $id)->first()) {
                return (array) $old;
            }
            abort_unless(in_array($payment->status, ['PAID', 'PARTIALLY_REFUNDED']) && in_array($so->status, ['PAID', 'PROCESSING', 'READY_TO_SHIP']), 422, 'Refund hanya tersedia sebelum pengiriman. Ajukan laporan untuk pesanan lainnya.');
            $amount = $so->subtotal + $so->shipping - $so->discount;
            $refund = ['payment_id' => $payment->id, 'seller_order_id' => $id, 'user_id' => $actor, 'reference' => 'REF-'.Str::upper(Str::random(16)), 'amount' => $amount, 'reason' => $reason, 'status' => 'SUCCEEDED', 'created_at' => now(), 'updated_at' => now()];
            DB::table('refunds')->insert($refund);
            foreach ($so->items()->orderBy('product_variant_id')->get() as $item) {
                ProductVariant::whereKey($item->product_variant_id)->increment('stock', $item->quantity);
                Product::whereKey($item->product_id)->decrement('sold', $item->quantity);
            }
            $so->update(['status' => 'REFUNDED', 'history' => [...$so->history, ['status' => 'REFUNDED', 'reason' => $reason, 'actor' => $actor, 'at' => now()->toIso8601String()]]]);
            $refunded = $payment->refunded_amount + $amount;
            $payment->update(['refunded_amount' => $refunded, 'status' => $refunded === $payment->amount ? 'REFUNDED' : 'PARTIALLY_REFUNDED']);
            app(CheckoutService::class)->aggregate($order);
            Activity::audit('refund.succeeded', 'seller_order:'.$id, ['reference' => $refund['reference'], 'amount' => $amount, 'reason' => $reason]);
            Activity::notify($order->user_id, 'Refund sandbox berhasil', $so->number.' · Rp'.number_format($amount, 0, ',', '.').' · '.$reason);

            return $refund;
        }, 3);
    }
}
