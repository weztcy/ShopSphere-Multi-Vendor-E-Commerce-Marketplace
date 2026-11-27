<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderItem extends Model
{
    protected $guarded = [];

    public function review()
    {
        return $this->hasOne(Review::class);
    }

    protected function casts(): array
    {
        return ['variant' => 'array'];
    }
}
