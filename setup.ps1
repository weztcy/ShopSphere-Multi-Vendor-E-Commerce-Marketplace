$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not (Test-Path -LiteralPath '.env')) {
    function New-Secret { $bytes = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes); return ([BitConverter]::ToString($bytes)).Replace('-','').ToLowerInvariant() }
    $keyBytes = New-Object byte[] 32
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($keyBytes)
    $settings = @(("APP_KEY=base64:" + [Convert]::ToBase64String($keyBytes)), ("DB_PASSWORD=" + (New-Secret)), ("MYSQL_ROOT_PASSWORD=" + (New-Secret)), ("PAYMENT_WEBHOOK_SECRET=" + (New-Secret)), ("DEMO_PASSWORD=ShopSphere" + (New-Secret).Substring(0,12) + "9"))
    [IO.File]::WriteAllLines((Join-Path $PSScriptRoot '.env'), $settings)
}
docker compose up -d --build database backend mail-testing
if ($LASTEXITCODE -ne 0) { throw 'Docker gagal memulai backend.' }
docker compose exec -T backend php artisan migrate --force
if ($LASTEXITCODE -ne 0) { throw 'Migrasi gagal.' }
docker compose exec -T backend php artisan db:seed --force
if ($LASTEXITCODE -ne 0) { throw 'Seed gagal.' }
docker compose up -d --build
if ($LASTEXITCODE -ne 0) { throw 'Docker gagal memulai frontend.' }
if (-not (Test-Path -LiteralPath 'AKUN_DEMO.md')) {
    $passwordLine = Get-Content -LiteralPath '.env' | Where-Object { $_ -like 'DEMO_PASSWORD=*' } | Select-Object -First 1
    $demoPassword = $passwordLine.Substring('DEMO_PASSWORD='.Length)
    $guide = @('# Akun demo lokal ShopSphere', '', 'Website: http://localhost:3100', '', 'Pelanggan: customer@shopsphere.test', 'Penjual: nusa-tech@shopsphere.test', 'Admin: admin@shopsphere.test', '', ('Kata sandi semua akun seed: ' + $demoPassword), '', 'Hanya untuk data demo lokal. Jangan gunakan kredensial demo pada produksi.')
    [IO.File]::WriteAllLines((Join-Path $PSScriptRoot 'AKUN_DEMO.md'), $guide)
}
Write-Host 'ShopSphere: http://localhost:3100'
Write-Host 'Email lokal: http://localhost:8025'
Write-Host 'Akun: customer@shopsphere.test, nusa-tech@shopsphere.test, admin@shopsphere.test'
Write-Host 'Password demo tersimpan pada DEMO_PASSWORD di .env lokal.'
