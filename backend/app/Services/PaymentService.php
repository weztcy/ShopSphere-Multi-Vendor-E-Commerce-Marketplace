<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use Illuminate\Support\Facades\DB;

class PaymentService
{
    public function process(array $event): Payment
    {
        return DB::transaction(function () use ($event) {
            $found = Payment::where('reference', $event['reference'])->firstOrFail();
            $order = Order::lockForUpdate()->findOrFail($found->parent_order_id);
            $p = Payment::lockForUpdate()->findOrFail($found->id);
            abort_unless((int) $event['amount'] === $p->amount, 422, 'Nominal pembayaran tidak sesuai.');
            $prior = DB::table('payment_events')->where('event_id', $event['event_id'])->first();
            if ($prior) {
                abort_unless($prior->payment_id === $p->id && $prior->payload_hash === hash('sha256', json_encode($event)), 409, 'Event ID telah digunakan.');

                return $p;
            }
            if ($p->status !== 'PENDING') {
                return $p;
            }
            if (now()->gte($order->expires_at)) {
                app(CheckoutService::class)->release($order, 'EXPIRED');

                return $p->fresh();
            }
            DB::table('payment_events')->insert(['event_id' => $event['event_id'], 'payment_id' => $p->id, 'status' => $event['status'], 'payload_hash' => hash('sha256', json_encode($event)), 'created_at' => now(), 'updated_at' => now()]);
            if ($event['status'] !== 'PAID') {
                app(CheckoutService::class)->release($order, $event['status']);

                return $p->fresh();
            }
            $p->update(['status' => 'PAID', 'paid_at' => now()]);
            $order->update(['status' => 'PAID']);
            DB::table('voucher_redemptions')->where('parent_order_id', $order->id)->update(['status' => 'CONSUMED']);
            foreach ($order->seller_orders()->with('items', 'store')->get() as $so) {
                $so->update(['status' => 'PAID', 'history' => [...$so->history, ['status' => 'PAID', 'at' => now()->toIso8601String(), 'actor' => 'payment_webhook']]]);
                foreach ($so->items as $i) {
                    Product::whereKey($i->product_id)->increment('sold', $i->quantity);
                }Activity::notify($so->store->user_id, 'Pesanan baru', "Pembayaran {$so->number} telah terverifikasi.");
            }
            Activity::notify($order->user_id, 'Pembayaran berhasil', "{$order->number} segera diproses oleh penjual.");
            Activity::audit('payment.verified', 'payment:'.$p->id);

            return $p;
        }, 3);
    }
}
