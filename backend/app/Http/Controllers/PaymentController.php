<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Payment;
use App\Services\Payments\SandboxPayment;
use App\Services\PaymentService;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PaymentController extends Controller
{
    public function show(Request $r, int $id)
    {
        $p = Payment::findOrFail($id);
        abort_unless(Order::findOrFail($p->parent_order_id)->user_id === $r->user()->id, 404);

        return ['payment' => $p, 'instructions' => (new SandboxPayment)->instructions($p), 'sandbox' => (bool) config('shopsphere.sandbox')];
    }

    public function webhook(Request $r, string $provider, PaymentService $service)
    {
        abort_unless($provider === 'sandbox' && config('shopsphere.sandbox') && app()->environment(['local', 'testing']), 404);
        abort_unless((new SandboxPayment)->verify($r->getContent(), $r->header('X-Payment-Signature', '')), 401, 'Signature tidak valid.');
        $d = $r->validate(['event_id' => 'required|string|max:100', 'reference' => 'required|string|max:100', 'amount' => 'required|integer|min:1', 'status' => 'required|in:PAID,FAILED,EXPIRED']);

        return $service->process($d);
    }

    public function simulate(Request $r, int $id)
    {
        abort_unless(config('shopsphere.sandbox') && app()->environment(['local', 'testing']), 404);
        $p = Payment::findOrFail($id);
        abort_unless(Order::findOrFail($p->parent_order_id)->user_id === $r->user()->id, 404);
        $event = ['event_id' => 'sandbox-'.Str::uuid(), 'reference' => $p->reference, 'amount' => $p->amount, 'status' => 'PAID'];
        $json = json_encode($event);
        $signature = hash_hmac('sha256', $json, config('shopsphere.webhook_secret'));
        $webhook = Request::create('/api/webhooks/payments/sandbox', 'POST', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json', 'HTTP_X_PAYMENT_SIGNATURE' => $signature], $json);

        return $this->webhook($webhook, 'sandbox', app(PaymentService::class));
    }
}
