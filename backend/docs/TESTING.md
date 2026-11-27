# Hasil verifikasi lokal

Tanggal pengujian: 9 November 2026.

| Pemeriksaan | Hasil |
| --- | --- |
| Next.js production build + TypeScript | Lulus |
| Laravel feature tests | 40 lulus, 115 assertions |
| MySQL checkout serentak | Lulus: satu SUCCESS, satu OUT_OF_STOCK, stok 0, satu parent order |
| Browser: login pelanggan | Lulus |
| Browser: keranjang dua toko | Lulus: Nusa Tech dan Langkah Studio |
| Browser: quote + voucher | Lulus: subtotal Rp1.688.000, ongkir Rp30.000, diskon Rp50.000, total Rp1.668.000 |
| Browser: checkout + signed payment simulation | Lulus: satu parent, dua seller orders, status PAID |
| Browser: portal penjual | Ringkasan statistik dan produk berhasil ditampilkan |
| Browser: portal administrator | Tabel verifikasi toko berhasil ditampilkan dengan dokumen privat tidak diekspos |
| Browser: responsif | Desktop 1280×900 dan ponsel 390×844 diperiksa; lebar dokumen tidak melampaui viewport |
| Browser: pencarian ponsel | Kata kunci kopi menghasilkan satu produk yang sesuai |
| Docker runtime | Frontend, backend, MySQL, worker, scheduler, dan Mailpit berjalan; health/API/aset memberi HTTP 200 |

Feature tests memakai SQLite in-memory, dengan pengaman yang menghentikan test jika konfigurasi mengarah ke database aplikasi. PHPUnit mengatur ENV dan SERVER untuk menghindari environment Docker menimpa database pengujian. Database aplikasi tidak boleh dipakai oleh RefreshDatabase.

Concurrency test menggunakan stack `compose.test.yaml`, MySQL di tmpfs, nama database wajib `shopsphere_test`, serta dua proses PHP terpisah yang mulai bersamaan. Ini menguji row locking MySQL, bukan hanya pemeriksaan stok secara berurutan.

Cakupan test meliputi registrasi/hash, verifikasi URL, CSRF Origin, role escalation, ownership, katalog aktif, filter, cart, quote/checkout/snapshot/idempotency, voucher/kuota, stok, webhook signature/amount/duplikat/kedaluwarsa, fulfillment, ledger, review terverifikasi, moderasi/audit, reset sesi, refund/discount allocation, upload tidak valid, dan rate limit yang terpisah.

Belum dilakukan: audit keamanan pihak ketiga, load test p95, uji uptime, gateway/logistik live, real transfer/refund/payout, restore drill backup terenkripsi, UAT pelanggan bisnis, dan sertifikasi aksesibilitas. Browser QA merupakan pemeriksaan interaktif lokal, bukan suite E2E otomatis tersimpan.
