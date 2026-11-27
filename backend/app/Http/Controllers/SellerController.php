<?php

namespace App\Http\Controllers;

use App\Models\LedgerEntry;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\SellerOrder;
use App\Services\Activity;
use App\Services\CheckoutService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SellerController extends Controller
{
    public function dashboard(Request $r)
    {
        $s = $r->user()->store;
        $products = $s->products()->with('variants', 'category')->latest()->get();
        $orders = SellerOrder::with('items')->where('store_id', $s->id)->latest()->get();

        return ['store' => $s, 'products' => $products, 'orders' => $orders, 'ledger' => LedgerEntry::where('store_id', $s->id)->latest()->get(), 'stats' => ['revenue' => $orders->whereNotIn('status', ['AWAITING_PAYMENT', 'CANCELLED', 'REFUNDED'])->sum('subtotal'), 'commission' => $orders->whereNotIn('status', ['AWAITING_PAYMENT', 'CANCELLED', 'REFUNDED'])->sum('commission'), 'net_income' => $orders->whereNotIn('status', ['AWAITING_PAYMENT', 'CANCELLED', 'REFUNDED'])->sum('net_income'), 'available_balance' => LedgerEntry::where('store_id', $s->id)->sum('amount'), 'active_products' => $products->where('status', 'ACTIVE')->count(), 'low_stock' => $products->filter(fn ($p) => $p->variants->sum('stock') < 10)->count()]];
    }

    public function product(Request $r, ?int $id = null)
    {
        $s = $r->user()->store;
        $p = $id ? $s->products()->findOrFail($id) : new Product(['store_id' => $s->id, 'slug' => Str::slug($r->input('name', 'produk')).'-'.Str::lower(Str::random(6))]);
        $d = $r->validate(['name' => 'required|string|max:160', 'description' => 'required|string|min:20|max:10000', 'category_id' => 'required|integer|exists:categories,id', 'brand' => 'nullable|string|max:100', 'weight' => 'required|integer|min:1|max:100000', 'price' => 'required|integer|min:100|max:1000000000', 'original_price' => 'nullable|integer|min:100|max:1000000000', 'images' => 'required|array|min:1|max:8', 'images.*' => ['required', 'string', 'max:2048', function ($attr, $val, $fail) {
            if (! str_starts_with($val, '/products/') && ! str_starts_with($val, '/api/media/') && ! filter_var($val, FILTER_VALIDATE_URL)) {
                $fail('URL foto tidak valid.');
            }if (str_contains($val, ':') && ! str_starts_with($val, 'https://')) {
                $fail('Foto eksternal harus HTTPS.');
            }
        }], 'status' => 'required|in:DRAFT,ACTIVE,OUT_OF_STOCK,ARCHIVED', 'variants' => 'required|array|min:1|max:30', 'variants.*.id' => 'nullable|integer', 'variants.*.name' => 'required|string|max:100', 'variants.*.sku' => 'required|string|max:100|distinct', 'variants.*.price' => 'required|integer|min:100|max:1000000000', 'variants.*.stock' => 'required|integer|min:0|max:1000000', 'variants.*.options' => 'nullable|array']);

        return DB::transaction(function () use ($d, $p) {
            $variants = $d['variants'];
            unset($d['variants']);
            $p->fill($d)->save();
            $old = $p->variants()->pluck('id')->all();
            $ids = [];
            foreach ($variants as $v) {
                $variant = ! empty($v['id']) ? $p->variants()->lockForUpdate()->findOrFail($v['id']) : new ProductVariant(['product_id' => $p->id]);
                abort_if(ProductVariant::where('sku', $v['sku'])->when($variant->exists, fn ($q) => $q->where('id', '!=', $variant->id))->exists(), 422, 'SKU sudah digunakan.');
                unset($v['id']);
                $variant->fill($v)->save();
                $ids[] = $variant->id;
            }abort_if(array_diff($old, $ids), 422, 'Arsipkan produk untuk menonaktifkan variasi yang telah dibuat.');
            $p->update(['price' => min(array_column($variants, 'price'))]);
            Activity::audit('product.saved', 'product:'.$p->id);

            return $p->load('variants', 'category');
        }, 3);
    }

    public function archive(Request $r, int $id)
    {
        $p = $r->user()->store->products()->findOrFail($id);
        $p->update(['status' => 'ARCHIVED']);
        Activity::audit('product.archived', 'product:'.$id);

        return $p;
    }

    public function stock(Request $r, int $id)
    {
        $d = $r->validate(['stock' => 'required|integer|min:0|max:1000000']);
        $v = ProductVariant::whereHas('product', fn ($q) => $q->where('store_id', $r->user()->store->id))->findOrFail($id);

        return DB::transaction(function () use ($v, $d) {
            $v = ProductVariant::lockForUpdate()->findOrFail($v->id);
            $before = $v->stock;
            $v->update($d);
            Activity::audit('inventory.adjusted', 'variant:'.$v->id, ['before' => $before, 'after' => $v->stock]);

            return $v;
        });
    }

    public function status(Request $r, int $id, CheckoutService $s)
    {
        $d = $r->validate(['status' => 'required|in:PROCESSING,READY_TO_SHIP,SHIPPED', 'tracking_number' => 'nullable|string|max:100']);

        return DB::transaction(function () use ($r, $id, $d, $s) {
            $found = SellerOrder::where('store_id', $r->user()->store->id)->findOrFail($id);
            $parent = Order::lockForUpdate()->findOrFail($found->parent_order_id);
            $so = SellerOrder::lockForUpdate()->findOrFail($id);
            $next = ['PAID' => 'PROCESSING', 'PROCESSING' => 'READY_TO_SHIP', 'READY_TO_SHIP' => 'SHIPPED'];
            abort_unless(($next[$so->status] ?? null) === $d['status'], 422, 'Transisi status tidak diizinkan.');
            if ($d['status'] === 'SHIPPED') {
                abort_unless(! empty($d['tracking_number']), 422, 'Nomor resi wajib diisi.');
            }$so->update([...$d, 'history' => [...$so->history, ['status' => $d['status'], 'at' => now()->toIso8601String(), 'actor' => $r->user()->id]]]);
            $s->aggregate($parent);
            Activity::audit('order.status_changed', 'seller_order:'.$id, $d);
            Activity::notify($so->parent_order->user_id, 'Status pesanan diperbarui', $so->number.' · '.$d['status']);

            return $so;
        }, 3);
    }

    public function store(Request $r)
    {
        $d = $r->validate(['description' => 'required|string|min:20|max:2000', 'city' => 'required|string|max:100', 'address' => 'required|string|max:1000', 'phone' => 'required|string|max:25']);
        $r->user()->store->update($d);
        Activity::audit('store.updated', 'store:'.$r->user()->store->id);

        return $r->user()->store;
    }

    public function upload(Request $r)
    {
        $r->validate(['image' => 'required|image|mimes:jpg,jpeg,png,webp|max:5120']);
        $path = $r->file('image')->store('products', 'public');

        return ['url' => '/api/media/'.basename($path)];
    }

    public function report(Request $r)
    {
        $d = $r->validate(['from' => 'nullable|date', 'to' => 'nullable|date|after_or_equal:from', 'status' => 'nullable|string|max:30']);
        $q = SellerOrder::where('store_id', $r->user()->store->id);
        if (isset($d['from'])) {
            $q->whereDate('created_at', '>=', $d['from']);
        }if (isset($d['to'])) {
            $q->whereDate('created_at', '<=', $d['to']);
        }if (isset($d['status'])) {
            $q->where('status', $d['status']);
        }$rows = $q->get(['number', 'status', 'subtotal', 'commission', 'net_income', 'created_at']);
        if ($r->boolean('download')) {
            return response()->streamDownload(function () use ($rows) {
                $out = fopen('php://output', 'w');
                fputcsv($out, ['Pesanan', 'Status', 'Subtotal', 'Komisi', 'Pendapatan bersih', 'Tanggal']);
                foreach ($rows as $row) {
                    fputcsv($out, array_values($row->toArray()));
                }fclose($out);
            }, 'laporan-penjualan.csv', ['Content-Type' => 'text/csv']);
        }

        return $rows;
    }
}
