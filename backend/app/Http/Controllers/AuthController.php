<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;

class AuthController extends Controller
{
    private function session(User $u)
    {
        $raw = Str::random(64);
        DB::table('api_tokens')->insert(['user_id' => $u->id, 'hash' => hash('sha256', $raw), 'expires_at' => now()->addDays(7), 'created_at' => now(), 'updated_at' => now()]);

        return response()->json(['user' => $u->refresh()->load('store')])->cookie('shopsphere_session', $raw, 10080, '/', null, config('shopsphere.cookie_secure'), true, false, 'strict');
    }

    public function register(Request $r)
    {
        $d = $r->validate(['name' => 'required|string|max:100', 'email' => 'required|email|unique:users|max:255', 'password' => ['required', 'confirmed', PasswordRule::min(8)->letters()->numbers()]]);
        $u = User::create($d);
        $u->sendEmailVerificationNotification();

        return $this->session($u);
    }

    public function login(Request $r)
    {
        $d = $r->validate(['email' => 'required|email', 'password' => 'required|string']);
        $u = User::where('email', $d['email'])->first();
        abort_unless($u && $u->active && Hash::check($d['password'], $u->password), 422, 'Email atau kata sandi salah.');

        return $this->session($u);
    }

    public function logout(Request $r)
    {
        $raw = $r->bearerToken() ?: $r->cookie('shopsphere_session');
        DB::table('api_tokens')->where('hash', hash('sha256', $raw))->delete();

        return response()->json(['message' => 'Berhasil keluar.'])->withoutCookie('shopsphere_session');
    }

    public function me(Request $r)
    {
        return ['user' => $r->user()->load('store'), 'sandbox' => (bool) config('shopsphere.sandbox')];
    }

    public function update(Request $r)
    {
        $r->user()->update($r->validate(['name' => 'required|string|max:100', 'phone' => 'nullable|string|max:30', 'avatar' => 'nullable|url:https|max:2048']));

        return ['user' => $r->user()->load('store')];
    }

    public function forgot(Request $r)
    {
        $r->validate(['email' => 'required|email']);
        Password::sendResetLink($r->only('email'));

        return ['message' => 'Jika email terdaftar, tautan reset telah dikirim.'];
    }

    public function reset(Request $r)
    {
        $d = $r->validate(['email' => 'required|email', 'token' => 'required|string', 'password' => ['required', 'confirmed', PasswordRule::min(8)->letters()->numbers()]]);
        $result = Password::reset($d, function (User $u, string $p) {
            $u->forceFill(['password' => $p, 'remember_token' => Str::random(60)])->save();
            DB::table('api_tokens')->where('user_id', $u->id)->delete();
        });
        abort_unless($result === Password::PASSWORD_RESET, 422, __($result));

        return ['message' => 'Kata sandi diperbarui. Silakan masuk.'];
    }

    public function verify(Request $r, int $id, string $hash)
    {
        abort_unless($r->hasValidSignature(), 403);
        $u = User::findOrFail($id);
        abort_unless(hash_equals(sha1($u->email), $hash), 403);
        $u->markEmailAsVerified();

        return redirect(config('shopsphere.frontend_url').'/akun?verified=1');
    }

    public function resend(Request $r)
    {
        if (! $r->user()->hasVerifiedEmail()) {
            $r->user()->sendEmailVerificationNotification();
        }

return ['message' => 'Tautan verifikasi dikirim ke email Anda.'];
    }
}
