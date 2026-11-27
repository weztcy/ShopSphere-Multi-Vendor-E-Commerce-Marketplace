<?php

namespace App\Http\Controllers;

use App\Models\SellerOrder;
use App\Services\RefundService;
use Illuminate\Http\Request;

class RefundController extends Controller
{
    public function admin(Request $r, int $id, RefundService $s)
    {
        $d = $r->validate(['reason' => 'required|string|min:5|max:1000']);

        return $s->refund($id, $d['reason'], $r->user()->id);
    }

    public function reject(Request $r, int $id, RefundService $s)
    {
        $d = $r->validate(['reason' => 'required|string|min:5|max:1000']);
        $so = SellerOrder::where('store_id', $r->user()->store->id)->findOrFail($id);
        abort_unless(in_array($so->status, ['PAID', 'REFUNDED']), 422, 'Penolakan hanya untuk pesanan baru.');

        return $s->refund($id, $d['reason'], $r->user()->id);
    }
}
