# Keputusan implementasi dan cakupan

## Alur data

Browser → Next.js route proxy → Laravel API → MySQL. Frontend menyajikan tampilan dan validasi awal; Laravel menetapkan harga, stok, voucher, hak akses, status pesanan, komisi, dan pembayaran. Cookie HttpOnly tetap berada pada origin frontend. Dokumen penjual berada pada private storage; foto produk publik memakai endpoint media yang membatasi nama dan ekstensi.

## Transaksi dan stok

- Uang integer IDR; tidak menggunakan floating point untuk total.
- Keranjang tidak mereservasi stok. Semua mutasi keranjang dan checkout mengunci baris pengguna yang sama agar tidak saling menimpa.
- Checkout mengunci varian secara berurutan di dalam transaksi MySQL; stok tersedia dikurangi saat reservasi. DB unsigned menjadi lapisan integritas tambahan.
- Satu parent order/payment menghasilkan satu seller order per toko. Alamat, SKU, model, nama, foto, harga, ongkir, tarif komisi, dan diskon tersimpan sebagai snapshot.
- Quote divalidasi lagi saat commit. `expected_total` yang berbeda ditolak HTTP 409.
- Key checkout unik per pengguna; retry tidak membuat order tambahan.
- Voucher berlaku marketplace, tanpa stacking, ditanggung platform. Kuota pending juga dihitung; baris voucher dikunci saat penggunaan. Pembatalan melepas kuota. Diskon dialokasikan proporsional per toko, dengan sisa pembulatan pada toko terakhir.
- Voucher dikunci secara bisnis selama masa berlaku invoice 30 menit setelah checkout valid. Perubahan voucher tidak mengubah invoice yang sudah dibuat. Ini keputusan lokal yang perlu disepakati untuk PRD PROMO-04 sebelum integrasi gateway live.
- Scheduler tiap menit melepas stok untuk pembayaran kedaluwarsa. Pembatalan, kegagalan, dan expiry memakai release idempotent.

## Pesanan, komisi, refund

Transisi normal: AWAITING_PAYMENT → PAID → PROCESSING → READY_TO_SHIP → SHIPPED → COMPLETED. DELIVERED dapat disediakan adapter tracking; MVP memakai konfirmasi pelanggan dari SHIPPED. Pengiriman wajib mempunyai resi.

Parent mengikuti status tunggal jika semua seller order sama; status campuran pengiriman menjadi PARTIALLY_FULFILLED, campuran refund menjadi PARTIALLY_REFUNDED, status persiapan campuran menjadi PROCESSING. Detail seller order tetap menjadi acuan tiap pengiriman.

Komisi default 5%, override per toko diperbolehkan. Komisi dihitung dari subtotal produk tanpa ongkir; voucher marketplace ditanggung platform sehingga tidak mengurangi hak penjual. Snapshot tarif tidak berubah ketika admin mengubah tarif. Ledger dibuat ketika pelanggan menyelesaikan seller order, dengan entri SALE dan COMMISSION terpisah serta unique constraint untuk mencegah penggandaan.

Refund lokal merupakan pengembalian seluruh nilai satu seller order sebelum pengiriman. Nilai = subtotal + ongkir − alokasi diskon. Pembayaran parent dapat PARTIALLY_REFUNDED jika toko lain masih berjalan. Stok dan jumlah terjual diperbarui tepat sekali. Pesanan yang sudah dikirim/selesai ditangani melalui laporan; prosedur retur/refund lanjutan belum ditetapkan. Tidak ada uang nyata atau payout otomatis.

## Status cakupan PRD

| Area | Hasil lokal | Pekerjaan lanjutan |
| --- | --- | --- |
| AUTH | Akun, role/ownership, verifikasi email, reset, profil, rate limit | Kelola perangkat/sesi (P1), audit keamanan eksternal |
| STORE | Pengajuan/dokumen privat, logo/banner, review, suspend/activate, profil publik | Pengaturan branding lanjutan, kebijakan verifikasi produksi |
| PROD / DISC | CRUD, variasi/SKU, stok, foto, arsip, moderasi, filter/sort/pagination | Impor massal P2, optimasi SSR/cache/pencarian skala besar |
| CART / CHECK | Multi-vendor, quote, snapshot, transaksi, reservasi, idempotency | Tarif kurir live, pilihan provinsi/kota dari provider |
| PROMO / PAY | Voucher marketplace, HMAC, event idempotent, payment sandbox | Adapter live, cakupan toko/kategori P1, rekonsiliasi |
| ORDER / REV | Status, resi, history, konfirmasi, pembelian terverifikasi | Tracking otomatis P1, foto ulasan opsional, edit ulasan P1 |
| SELL / FIN | Dashboard, stok, laporan/CSV, komisi, ledger | Payout, dana tertahan/tersedia yang direkonsiliasi |
| ADMIN | User/store/category/product/review/voucher/commission/order/ticket/audit | Ekspor admin dan workflow sengketa P1, hapus voucher yang belum digunakan |
| NOTIF | Notifikasi in-app, verifikasi/reset via queue dan Mailpit | Template email transaksi live, retry alert/observability |
| Infrastructure | Docker Compose, MySQL volume, worker, scheduler, healthcheck | Server PHP produksi, monitoring, backup terenkripsi dan restore drill |

## Peluncuran produksi

`compose.yaml` sengaja hanya bind ke loopback untuk demonstrasi. Lingkungan staging/production harus mempunyai environment dan database sendiri. Siapkan SMTP, object storage dan kebijakan file, gateway/logistik resmi, webhook endpoint HTTPS, kunci acak terpisah, cookie Secure, server PHP production dan reverse proxy, pengamanan jaringan database, monitoring worker/scheduler, rate limit terdistribusi, backup/restore, serta retensi audit.

Jangan mempublikasikan image lokal yang berisi dev tooling sebagai deployment final. Jangan mengaktifkan tombol simulasi atau akun seed di produksi. Target performa dan availability pada PRD memerlukan load test serta operasi nyata; hasil unit/feature test tidak membuktikan target tersebut.
