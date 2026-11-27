<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Product;
use App\Models\Store;
use Illuminate\Http\Request;

class CatalogController extends Controller
{
    public function categories()
    {
        return Category::withCount(['products' => fn ($q) => $q->where('status', 'ACTIVE')->where('hidden', false)->whereHas('store', fn ($s) => $s->where('status', 'ACTIVE'))])->get();
    }

    public function products(Request $r)
    {
        $d = $r->validate(['q' => 'nullable|string|max:100', 'category' => 'nullable|string|max:80', 'store' => 'nullable|integer', 'min_price' => 'nullable|integer|min:0', 'max_price' => 'nullable|integer|min:0', 'rating' => 'nullable|numeric|between:0,5', 'sort' => 'nullable|in:recommended,price_asc,price_desc,newest,rating', 'page' => 'nullable|integer|min:1']);
        $q = Product::with('store', 'category', 'variants')->where('status', 'ACTIVE')->where('hidden', false)->whereHas('store', fn ($s) => $s->where('status', 'ACTIVE'));
        if (! empty($d['q'])) {
            $q->where(fn ($x) => $x->where('name', 'like', '%'.$d['q'].'%')->orWhere('description', 'like', '%'.$d['q'].'%'));
        }
        if (! empty($d['category'])) {
            $q->whereHas('category', fn ($c) => $c->where('slug', $d['category']));
        }
        if (! empty($d['store'])) {
            $q->where('store_id', $d['store']);
        }
        if (isset($d['min_price'])) {
            $q->where('price', '>=', $d['min_price']);
        }if (isset($d['max_price'])) {
            $q->where('price', '<=', $d['max_price']);
        }if (isset($d['rating'])) {
            $q->where('rating', '>=', $d['rating']);
        }
        [$col,$dir] = match ($d['sort'] ?? 'recommended') {
            'price_asc' => ['price', 'asc'],'price_desc' => ['price', 'desc'],'newest' => ['created_at', 'desc'],'rating' => ['rating', 'desc'],default => ['sold', 'desc']
        };

        return $q->orderBy($col, $dir)->orderBy('id')->paginate(12);
    }

    public function product(string $slug)
    {
        return Product::with('store', 'category', 'variants', 'reviews.user')->where('slug', $slug)->where('status', 'ACTIVE')->where('hidden', false)->whereHas('store', fn ($q) => $q->where('status', 'ACTIVE'))->firstOrFail();
    }

    public function stores()
    {
        return Store::where('status', 'ACTIVE')->withCount(['products' => fn ($q) => $q->where('status', 'ACTIVE')->where('hidden', false)])->get();
    }

    public function store(string $slug)
    {
        return Store::where('slug',$slug)->where('status','ACTIVE')->withCount('products')->firstOrFail();
    }
}
