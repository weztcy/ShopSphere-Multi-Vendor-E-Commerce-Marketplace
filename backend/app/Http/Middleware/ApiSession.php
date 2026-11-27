<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ApiSession
{
    public function handle(Request $r, Closure $next, ?string $role = null)
    {
        $raw = $r->bearerToken() ?: $r->cookie('shopsphere_session');
        $token = $raw ? DB::table('api_tokens')->where('hash', hash('sha256', $raw))->where('expires_at', '>', now())->first() : null;
        $user = $token ? User::find($token->user_id) : null;
        abort_unless($user && $user->active, 401, 'Silakan masuk kembali.');
        if (! $r->isMethodSafe() && ! $r->bearerToken()) {
            abort_unless(rtrim($r->header('Origin', ''), '/') === rtrim(config('shopsphere.frontend_url'), '/'), 403, 'Origin tidak diizinkan.');
        }
        if ($role === 'admin') {
            abort_unless($user->role === 'admin', 403, 'Akses administrator diperlukan.');
        }
        if ($role === 'seller') {
            abort_unless($user->store?->status === 'ACTIVE', 403, 'Toko aktif diperlukan.');
        }
        $r->setUserResolver(fn () => $user);
        auth()->setUser($user);

        return $next($r);
    }
}
