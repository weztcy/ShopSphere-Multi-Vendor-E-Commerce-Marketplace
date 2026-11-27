<?php

use App\Http\Controllers\AdminController as Admin;
use App\Http\Controllers\AuthController as Auth;
use App\Http\Controllers\CatalogController as Catalog;
use App\Http\Controllers\CustomerController as Customer;
use App\Http\Controllers\PaymentController as Payment;
use App\Http\Controllers\RefundController;
use App\Http\Controllers\SellerController as Seller;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::patch('/seller/orders/{id}/reject', [RefundController::class, 'reject'])->middleware(['session.api:seller', 'throttle:20,1,refund']);
Route::patch('/admin/seller-orders/{id}/refund', [RefundController::class, 'admin'])->middleware(['session.api:admin', 'throttle:20,1,refund']);
Route::middleware('throttle:120,1,api')->group(function () {
    Route::get('/health', fn () => ['status' => 'ok', 'service' => 'ShopSphere API']);
    Route::get('/categories', [Catalog::class, 'categories']);
    Route::get('/products', [Catalog::class, 'products']);
    Route::get('/products/{slug}', [Catalog::class, 'product']);
    Route::get('/stores', [Catalog::class, 'stores']);
    Route::get('/stores/{slug}', [Catalog::class, 'store']);
    Route::get('/media/{name}', function (string $name) {
        abort_unless(preg_match('/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/', $name), 404);

        return Storage::disk('public')->response('products/'.$name);
    });
    Route::post('/auth/login', [Auth::class, 'login'])->middleware('throttle:5,1,auth');
    Route::post('/auth/register', [Auth::class, 'register'])->middleware('throttle:3,1,registration');
    Route::post('/auth/forgot-password', [Auth::class, 'forgot'])->middleware('throttle:3,1,registration');
    Route::post('/auth/reset-password', [Auth::class, 'reset'])->middleware('throttle:5,1,auth');
    Route::get('/auth/verify-email/{id}/{hash}', [Auth::class, 'verify'])->name('verification.verify');
    Route::post('/webhooks/payments/{provider}', [Payment::class, 'webhook']);
    Route::middleware('session.api')->group(function () {
        Route::get('/me', [Auth::class, 'me']);
        Route::patch('/me', [Auth::class, 'update']);
        Route::post('/auth/logout', [Auth::class, 'logout']);
        Route::post('/auth/resend-verification', [Auth::class, 'resend'])->middleware('throttle:3,1,registration');
        Route::get('/me/addresses', [Customer::class, 'addresses']);
        Route::post('/me/addresses', [Customer::class, 'saveAddress']);
        Route::patch('/me/addresses/{id}', [Customer::class, 'saveAddress']);
        Route::delete('/me/addresses/{id}', [Customer::class, 'deleteAddress']);
        Route::get('/cart', [Customer::class, 'cart']);
        Route::post('/cart/items', [Customer::class, 'addCart']);
        Route::patch('/cart/items/{id}', [Customer::class, 'updateCart']);
        Route::delete('/cart/items/{id}', [Customer::class, 'deleteCart']);
        Route::get('/wishlist', [Customer::class, 'wishlist']);
        Route::post('/wishlist/items', [Customer::class, 'toggleWishlist']);
        Route::post('/checkout/quote', [Customer::class, 'quote']);
        Route::post('/checkout', [Customer::class, 'checkout'])->middleware('throttle:20,1,checkout');
        Route::get('/orders', [Customer::class, 'orders']);
        Route::get('/orders/{id}', [Customer::class, 'order']);
        Route::post('/orders/{id}/cancel', [Customer::class, 'cancel']);
        Route::post('/seller-orders/{id}/complete', [Customer::class, 'complete']);
        Route::get('/payments/{id}', [Payment::class, 'show']);
        Route::post('/payments/{id}/simulate', [Payment::class, 'simulate']);
        Route::post('/products/{product}/reviews', [Customer::class, 'review']);
        Route::get('/notifications', [Customer::class, 'notifications']);
        Route::patch('/notifications/read', [Customer::class, 'readNotifications']);
        Route::post('/support-tickets', [Customer::class, 'ticket']);
        Route::post('/seller/store-applications', [Customer::class, 'application']);
    });
    Route::prefix('seller')->middleware('session.api:seller')->group(function () {
        Route::get('/dashboard', [Seller::class, 'dashboard']);
        Route::post('/products', [Seller::class, 'product']);
        Route::patch('/products/{id}', [Seller::class, 'product']);
        Route::delete('/products/{id}', [Seller::class, 'archive']);
        Route::patch('/inventory/{id}', [Seller::class, 'stock']);
        Route::patch('/orders/{id}/status', [Seller::class, 'status']);
        Route::patch('/store', [Seller::class, 'store']);
        Route::post('/uploads', [Seller::class, 'upload']);
        Route::get('/reports/sales', [Seller::class, 'report']);
    });
    Route::prefix('admin')->middleware('session.api:admin')->group(function () {
        Route::get('/dashboard', [Admin::class, 'dashboard']);
        Route::patch('/stores/{id}/status', [Admin::class, 'store']);
        Route::get('/stores/{id}/document', [Admin::class, 'document']);
        Route::patch('/users/{id}', [Admin::class, 'user']);
        Route::patch('/products/{id}', [Admin::class, 'product']);
        Route::patch('/commission', [Admin::class, 'commission']);
        Route::post('/categories', [Admin::class, 'category']);
        Route::patch('/categories/{id}', [Admin::class, 'category']);
        Route::post('/vouchers', [Admin::class, 'voucher']);
        Route::patch('/vouchers/{id}',[Admin::class, 'voucher']);
        Route::patch('/reviews/{id}',[Admin::class, 'review']);
        Route::patch('/tickets/{id}',[Admin::class, 'ticket']);
    });
});
