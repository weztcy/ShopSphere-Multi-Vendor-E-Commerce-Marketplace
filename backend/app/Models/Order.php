<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    protected $guarded = [];

    protected $table = 'parent_orders';

    protected function casts(): array
    {
        return ['address' => 'array', 'expires_at' => 'datetime'];
    }

    public function seller_orders()
    {
        return $this->hasMany(SellerOrder::class, 'parent_order_id');
    }

    public function payment()
    {
        return $this->hasOne(Payment::class, 'parent_order_id');
    }
}
