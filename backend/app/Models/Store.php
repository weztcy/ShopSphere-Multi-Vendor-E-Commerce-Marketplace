<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Store extends Model
{
    protected $guarded = [];

    protected $hidden = ['document_path'];

    protected $appends = ['has_document'];

    public function getHasDocumentAttribute(): bool
    {
        return ! empty($this->document_path);
    }

    protected function casts(): array
    {
        return ['commission_rate' => 'integer'];
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function products()
    {
        return $this->hasMany(Product::class);
    }
}
