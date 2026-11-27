<?php

use App\Models\Address;
use App\Models\CartItem;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Store;
use App\Models\User;
use App\Services\CheckoutService;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

// Run only against the disposable database supplied by compose.test.yaml.
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
set_exception_handler(function (Throwable $e) {
    fwrite(STDERR, $e->getMessage()."\n");
    exit(1);
});

if (config('database.default') !== 'mysql' || config('database.connections.mysql.database') !== 'shopsphere_test') {
    throw new RuntimeException('Requires disposable shopsphere_test MySQL database.');
}
if (! function_exists('pcntl_fork')) {
    throw new RuntimeException('pcntl is required.');
}
Artisan::call('migrate:fresh', ['--force' => true]);
$seller = User::create(['name' => 'Race seller', 'email' => 'seller@race.test', 'password' => 'Secure1234']);
$store = Store::create(['user_id' => $seller->id, 'name' => 'Race store', 'slug' => 'race-store', 'description' => 'Dedicated concurrency test store.', 'city' => 'Jakarta', 'address' => 'Test', 'phone' => '08000000', 'status' => 'ACTIVE']);
$cat = Category::create(['name' => 'Test', 'slug' => 'test', 'icon' => 'shirt']);
$p = Product::create(['store_id' => $store->id, 'category_id' => $cat->id, 'name' => 'Last unit', 'slug' => 'last-unit', 'description' => 'Last unit test', 'price' => 100000, 'weight' => 500, 'images' => ['/products/1.jpg'], 'status' => 'ACTIVE']);
$v = ProductVariant::create(['product_id' => $p->id, 'name' => 'Only', 'sku' => 'LAST-UNIT', 'price' => 100000, 'stock' => 1]);
$buyers = [];
for ($i = 0; $i < 2; $i++) {
    $u = User::create(['name' => 'Buyer '.$i, 'email' => 'buyer'.$i.'@race.test', 'password' => 'Secure1234']);
    $a = Address::create(['user_id' => $u->id, 'label' => 'Test', 'recipient' => 'Test', 'phone' => '08000000', 'province' => 'Jakarta', 'city' => 'Jakarta', 'district' => 'Test', 'postal_code' => '12345', 'detail' => 'Test']);
    CartItem::create(['user_id' => $u->id, 'product_variant_id' => $v->id, 'quantity' => 1, 'unit_price' => 100000]);
    $buyers[] = [$u->id, $a->id];
}
$folder = sys_get_temp_dir().'/shopsphere-race-'.bin2hex(random_bytes(6));
mkdir($folder);
$start = microtime(true) + 1;
$children = [];
DB::disconnect();
foreach ($buyers as $i => [$userId,$addressId]) {
    $pid = pcntl_fork();
    if ($pid === -1) {
        throw new RuntimeException('Fork failed.');
    }
    if ($pid === 0) {
        while (microtime(true) < $start) {
            usleep(1000);
        }try {
            DB::reconnect();
            $u = User::findOrFail($userId);
            app(CheckoutService::class)->create($u, ['address_id' => $addressId, 'method' => 'virtual_account', 'expected_total' => 112000], 'race-key-'.$i);
            $result = 'SUCCESS';
        } catch (ValidationException $e) {
            $result = 'OUT_OF_STOCK';
        } catch (Throwable $e) {
            $result = 'ERROR:'.$e->getMessage();
        }file_put_contents($folder.'/'.$i, $result);
        exit(0);
    }$children[] = $pid;
}
foreach ($children as $pid) {
    pcntl_waitpid($pid, $status);
}
DB::purge();
$results = [file_get_contents($folder.'/0'), file_get_contents($folder.'/1')];
sort($results);
$stock = ProductVariant::findOrFail($v->id)->stock;
$orders = Order::count();
foreach ([0, 1] as $i) {
    unlink($folder.'/'.$i);
}rmdir($folder);
if ($results !== ['OUT_OF_STOCK', 'SUCCESS'] || $stock !== 0 || $orders !== 1) {
    fwrite(STDERR, json_encode(compact('results', 'stock', 'orders'))."\n");
    exit(1);
}
echo "PASS: simultaneous MySQL checkouts => one success, one out-of-stock, stock=0, orders=1\n";
