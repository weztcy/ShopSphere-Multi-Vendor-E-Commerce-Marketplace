<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\Review;
use App\Models\Store;
use App\Models\User;
use App\Models\Voucher;
use App\Services\Activity;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AdminController extends Controller
{
    public function dashboard()
    {
        return ['stats' => ['gmv' => DB::table('payments')->whereIn('status', ['PAID', 'PARTIALLY_REFUNDED'])->sum(DB::raw('amount - refunded_amount')), 'orders' => Order::count(), 'customers' => User::count(), 'stores' => Store::where('status', 'ACTIVE')->count(), 'pending_stores' => Store::where('status', 'PENDING_REVIEW')->count(), 'commission' => DB::table('seller_orders')->whereNotIn('status', ['AWAITING_PAYMENT', 'CANCELLED', 'REFUNDED'])->sum('commission')], 'stores' => Store::with('user:id,name,email')->latest()->get(), 'users' => User::latest()->get(), 'products' => Product::with('store', 'category', 'variants')->latest()->get(), 'orders' => Order::with('payment', 'seller_orders.items', 'seller_orders.store')->latest()->get(), 'vouchers' => Voucher::latest()->get(), 'audit_logs' => DB::table('audit_logs')->latest()->limit(100)->get(), 'tickets' => DB::table('support_tickets')->latest()->get(), 'reviews' => Review::with('user')->latest()->get(), 'commission_rate' => (int) (DB::table('settings')->where('key', 'commission_rate')->value('value') ?? 5)];
    }

    public function store(Request $r, int $id)
    {
        $d = $r->validate(['status' => 'required|in:ACTIVE,REJECTED,SUSPENDED', 'reason' => 'required|string|min:5|max:1000', 'commission_rate' => 'nullable|integer|between:0,100']);
        $s = Store::findOrFail($id);
        abort_if($s->status === 'PENDING_REVIEW' && $d['status'] === 'SUSPENDED', 422, 'Tinjau pengajuan terlebih dahulu.');
        $old = $s->status;

        return DB::transaction(function () use ($s, $d, $old) {
            $s->update($d);
            Activity::audit('admin.store_status', 'store:'.$s->id, ['from' => $old, ...$d]);
            Activity::notify($s->user_id, 'Status toko diperbarui', $s->name.' · '.$d['status'].' · '.$d['reason']);

            return $s;
        });
    }

    public function document(int $id)
    {
        $s = Store::findOrFail($id);
        abort_unless($s->document_path && Storage::disk('local')->exists($s->document_path), 404);
        Activity::audit('admin.document_viewed', 'store:'.$id);

        return Storage::disk('local')->download($s->document_path);
    }

    public function user(Request $r, int $id)
    {
        $d = $r->validate(['active' => 'required|boolean', 'reason' => 'required|string|min:5|max:500']);
        $u = User::findOrFail($id);
        abort_if($u->role === 'admin', 422, 'Akun admin tidak dapat dinonaktifkan dari menu ini.');
        $u->update(['active' => $d['active']]);
        if (! $d['active']) {
            DB::table('api_tokens')->where('user_id', $id)->delete();
        }Activity::audit('admin.user_status', 'user:'.$id, $d);

        return $u;
    }

    public function product(Request $r, int $id)
    {
        $d = $r->validate(['hidden' => 'required|boolean', 'reason' => 'required|string|min:5|max:500']);
        $p = Product::findOrFail($id);
        $p->update(['hidden' => $d['hidden']]);
        Activity::audit('admin.product_moderated', 'product:'.$id, $d);

        return $p;
    }

    public function commission(Request $r)
    {
        $d = $r->validate(['rate' => 'required|integer|between:0,100', 'reason' => 'required|string|min:5|max:500']);
        DB::table('settings')->updateOrInsert(['key' => 'commission_rate'], ['value' => (string) $d['rate']]);
        Activity::audit('admin.commission_updated', 'settings', $d);

        return $d;
    }

    public function category(Request $r, ?int $id = null)
    {
        $d = $r->validate(['name' => 'required|string|max:80', 'icon' => 'required|string|max:40']);
        $c = $id ? Category::findOrFail($id) : new Category;
        $c->fill([...$d, 'slug' => Str::slug($d['name'])])->save();
        Activity::audit('admin.category_saved', 'category:'.$c->id);

        return $c;
    }

    public function voucher(Request $r, ?int $id = null)
    {
        $d = $r->validate(['code' => 'required|alpha_dash|max:50|unique:vouchers,code'.($id ? ','.$id : ''), 'type' => 'required|in:percent,fixed', 'value' => 'required|integer|min:1|max:100000000', 'min_spend' => 'required|integer|min:0', 'max_discount' => 'required|integer|min:1', 'quota' => 'required|integer|min:1', 'per_user' => 'required|integer|min:1', 'starts_at' => 'required|date', 'ends_at' => 'required|date|after:starts_at', 'active' => 'required|boolean']);
        abort_if($d['type'] === 'percent' && $d['value'] > 100, 422, 'Persentase maksimal 100.');
        $v = $id ? Voucher::findOrFail($id) : new Voucher;
        $v->fill([...$d, 'code' => strtoupper($d['code'])])->save();
        Activity::audit('admin.voucher_saved', 'voucher:'.$v->id);

        return $v;
    }

    public function review(Request $r, int $id)
    {
        $d = $r->validate(['hidden' => 'required|boolean', 'reason' => 'required|string|min:5|max:500']);

        return DB::transaction(function () use ($id, $d) {
            $v = Review::findOrFail($id);
            $p = Product::lockForUpdate()->findOrFail($v->product_id);
            $v->update(['hidden' => $d['hidden']]);
            $p->update(['rating' => Review::where('product_id', $p->id)->where('hidden', false)->avg('rating') ?? 0, 'review_count' => Review::where('product_id', $p->id)->where('hidden', false)->count()]);
            Activity::audit('admin.review_moderated', 'review:'.$id, $d);

            return $v;
        });
    }

    public function ticket(Request $r, int $id)
    {
        $d = $r->validate(['status' => 'required|in:OPEN,IN_REVIEW,RESOLVED', 'reason' => 'required|string|min:5|max:1000']);
        abort_unless(DB::table('support_tickets')->where('id', $id)->exists(), 404);
        DB::table('support_tickets')->where('id',$id)->update(['status' => $d['status'], 'updated_at' => now()]);
        Activity::audit('admin.ticket_updated','ticket:'.$id,$d);

        return $d;
    }
}
