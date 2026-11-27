# API ShopSphere

Base URL lokal `http://localhost:8000/api`; browser memakai proxy same-origin `http://localhost:3100/api`.

JSON request menggunakan `Content-Type: application/json`, upload memakai multipart. Semua nilai uang adalah integer Rupiah. Respons validasi HTTP 422 berisi `message` dan `errors`; 401 belum masuk, 403 peran/Origin tidak diizinkan, 404 resource tidak dimiliki/tidak tersedia, 409 harga atau idempotency conflict, 429 rate limit. Pembuatan model dapat menghasilkan HTTP 201.

## Autentikasi

Login/registrasi memberikan cookie `shopsphere_session`, HttpOnly dan SameSite=Strict, berlaku tujuh hari. Backend hanya menyimpan SHA-256 token. Cookie tidak dibaca JavaScript. Mutasi berbasis cookie harus membawa `Origin: http://localhost:3100`. Client API internal juga dapat memakai `Authorization: Bearer <token>`; token tidak diterbitkan ke browser melalui JSON login. Pengguna nonaktif ditolak dan session dihapus saat reset password.

| Method | Path | Akses / input utama |
| --- | --- | --- |
| POST | `/auth/register` | `name,email,password,password_confirmation` |
| POST | `/auth/login` | `email,password` |
| POST | `/auth/logout` | Akun aktif |
| POST | `/auth/forgot-password` | `email` (respons generik) |
| POST | `/auth/reset-password` | `email,token,password,password_confirmation` |
| GET | `/auth/verify-email/{id}/{hash}` | URL bertanda tangan dan kedaluwarsa |
| POST | `/auth/resend-verification` | Akun aktif |
| GET / PATCH | `/me` | Profil; perubahan `name,phone,avatar` (HTTPS) |

## Katalog publik

| Method | Path | Keterangan |
| --- | --- | --- |
| GET | `/health` | Status API |
| GET | `/categories` | Kategori dan hitungan produk publik |
| GET | `/products` | Pagination 12; query `q,category,store,min_price,max_price,rating,sort,page` |
| GET | `/products/{slug}` | Produk aktif, variasi, stok, toko, kategori, ulasan |
| GET | `/stores` | Toko aktif |
| GET | `/stores/{slug}` | Profil toko aktif tanpa path dokumen privat |
| GET | `/media/{name}` | JPG/JPEG/PNG/WebP hasil upload publik |

`sort` menerima `recommended,price_asc,price_desc,newest,rating`. Produk hidden, nonaktif, atau dari toko nonaktif tidak ditampilkan.

## Pelanggan

| Method | Path | Input / keterangan |
| --- | --- | --- |
| GET / POST | `/me/addresses` | POST: `label,recipient,phone,province,city,district,postal_code,detail,is_default` |
| PATCH / DELETE | `/me/addresses/{id}` | Hanya alamat sendiri |
| GET | `/cart` | Item beserta variasi dan toko |
| POST | `/cart/items` | `variant_id,quantity` |
| PATCH / DELETE | `/cart/items/{id}` | PATCH: `quantity` 1–99 |
| GET | `/wishlist` | Wishlist akun |
| POST | `/wishlist/items` | Toggle `product_id` |
| POST | `/checkout/quote` | `address_id,shipping,voucher` |
| POST | `/checkout` | Quote + `method,expected_total`; header `Idempotency-Key` 8–80 karakter |
| GET | `/orders` | Parent order, seller orders, snapshot, pembayaran |
| GET | `/orders/{id}` | Hanya pesanan sendiri |
| POST | `/orders/{id}/cancel` | `reason`; pembayaran harus PENDING |
| POST | `/seller-orders/{id}/complete` | Hanya pemilik order; dari SHIPPED/DELIVERED |
| GET | `/payments/{id}` | Instruksi sandbox, hanya pemilik |
| POST | `/payments/{id}/simulate` | Hanya local/testing + sandbox + pemilik |
| POST | `/products/{id}/reviews` | `order_item_id,rating,comment`; pembelian COMPLETED |
| GET | `/notifications` | 50 notifikasi terbaru |
| PATCH | `/notifications/read` | Tandai dibaca |
| POST | `/support-tickets` | `subject,message,parent_order_id?` |
| POST | `/seller/store-applications` | Multipart `name,description,city,address,phone,document,logo?,banner?` |

Contoh payload checkout (jumlah dihitung ulang server):

```json
{
  "address_id": 1,
  "shipping": {"1": "regular", "2": "express"},
  "voucher": "SPHERE10",
  "method": "virtual_account",
  "expected_total": 1683000
}
```

Ambil `expected_total` dari respons quote terakhir. Metode: `virtual_account,qris,bank_transfer`. Layanan ongkir: `regular,express`. Checkout mengosongkan keranjang setelah snapshot berhasil. Ulangi permintaan yang sama dengan key sama bila respons jaringan terputus.

## Penjual (toko ACTIVE)

| Method | Path | Keterangan |
| --- | --- | --- |
| GET | `/seller/dashboard` | Statistik, produk, seller orders, ledger toko sendiri |
| POST | `/seller/products` | Nama/deskripsi/kategori/berat/status/images/variants; harga integer |
| PATCH / DELETE | `/seller/products/{id}` | Update / arsip; kepemilikan toko diperiksa |
| PATCH | `/seller/inventory/{id}` | `stock` tersedia, audit sebelum/sesudah |
| PATCH | `/seller/orders/{id}/status` | `status,tracking_number?`; transisi berurutan |
| PATCH | `/seller/orders/{id}/reject` | `reason`; refund sandbox pesanan PAID milik toko |
| PATCH | `/seller/store` | `description,city,address,phone` |
| POST | `/seller/uploads` | Multipart `image`, JPG/JPEG/PNG/WebP ≤5 MB |
| GET | `/seller/reports/sales` | `from,to,status,download=1` (CSV) |

Varian `id` wajib disertakan ketika mengedit varian lama. SKU harus unik. Varian yang pernah dibuat tetap dipertahankan demi referensi transaksi; arsipkan produk untuk menonaktifkan penjualan.

## Administrator

| Method | Path | Keterangan |
| --- | --- | --- |
| GET | `/admin/dashboard` | Statistik, pengguna, toko, transaksi, voucher, audit, laporan |
| PATCH | `/admin/stores/{id}/status` | `status,reason,commission_rate?` |
| GET | `/admin/stores/{id}/document` | Download privat; akses dicatat |
| PATCH | `/admin/users/{id}` | `active,reason`; admin tidak dapat dinonaktifkan di sini |
| PATCH | `/admin/products/{id}` | `hidden,reason` |
| PATCH | `/admin/reviews/{id}` | `hidden,reason`; rating dihitung ulang |
| POST / PATCH | `/admin/categories[/{id}]` | `name,icon` |
| POST / PATCH | `/admin/vouchers[/{id}]` | `code,type,value,min_spend,max_discount,quota,per_user,starts_at,ends_at,active` |
| PATCH | `/admin/commission` | `rate,reason` |
| PATCH | `/admin/tickets/{id}` | `status,reason` |
| PATCH | `/admin/seller-orders/{id}/refund` | `reason`; refund sandbox sebelum pengiriman |

## Webhook sandbox

`POST /webhooks/payments/sandbox` memakai header `X-Payment-Signature = HMAC-SHA256(raw_body, PAYMENT_WEBHOOK_SECRET)`. Kunci hanya berada di environment backend. Nilai amount wajib sama dengan pembayaran tersimpan. Provider sandbox ditolak di luar local/testing atau ketika sandbox dimatikan.

```json
{"event_id":"provider-event-unique","reference":"PAY-...","amount":1668000,"status":"PAID"}
```

Status event yang diterima: PAID, FAILED, EXPIRED. Event ID unik dicatat bersama hash payload. State pembayaran terminal tidak dibuka kembali. Pembayaran setelah batas reservasi tidak menghidupkan kembali stok yang dilepas. Integrasi gateway live harus menambahkan alur rekonsiliasi/refund untuk pembayaran terlambat nyata.
