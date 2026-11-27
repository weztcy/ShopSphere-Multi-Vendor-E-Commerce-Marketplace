<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SellerOrder extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['history' => 'array'];
    }

    public function store()
    {
        return $this->belongsTo(Store::class);
    }

    public function items()
    {
        return $this->hasMany(OrderItem::class);
    }

    public function parent_order()
    {
        return $this->belongsTo(Order::class, 'parent_order_id');
    }
}
