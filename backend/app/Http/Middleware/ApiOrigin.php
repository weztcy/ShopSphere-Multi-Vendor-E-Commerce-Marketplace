<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class ApiOrigin
{
    public function handle(Request $r, Closure $next)
    {
        if (! $r->isMethodSafe() && ! $r->is('api/webhooks/*') && ! $r->bearerToken()) {
            abort_unless(rtrim($r->header('Origin', ''), '/') === rtrim(config('shopsphere.frontend_url'), '/'), 403, 'Origin tidak diizinkan.');
        }

        return $next($r);
    }
}
