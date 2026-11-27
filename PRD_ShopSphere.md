# Product Requirements Document (PRD)

# ShopSphere --- Multi-Vendor E-Commerce Marketplace

**Versi:** 1.0\
**Tanggal:** 9 November 2026\
**Status:** Draft untuk validasi kebutuhan dan pengembangan

------------------------------------------------------------------------

## 1. Ringkasan Produk

ShopSphere adalah platform marketplace multi-vendor yang mempertemukan
pelanggan dengan banyak penjual dalam satu ekosistem transaksi.
Pelanggan dapat menemukan dan membandingkan produk, menggabungkan produk
dari beberapa toko ke dalam satu keranjang, melakukan pembayaran, serta
memantau pesanan. Penjual dapat mengelola toko, katalog, persediaan,
pesanan, dan pendapatan melalui dashboard khusus. Administrator
mengelola operasional marketplace, verifikasi penjual, kebijakan komisi,
transaksi, pengguna, dan pengaduan.

Produk dibangun dengan frontend **Next.js, TypeScript, Tailwind CSS**,
backend **PHP Laravel**, database **MySQL**, serta lingkungan deployment
berbasis **Docker dan Docker Compose**.

## 2. Tujuan Produk

1.  Menyediakan pengalaman belanja yang mudah, aman, dan konsisten
    meskipun pelanggan membeli dari beberapa toko.
2.  Memungkinkan penjual mengoperasikan toko secara mandiri tanpa
    mengakses data toko lain.
3.  Memastikan setiap transaksi multi-vendor dapat dipisahkan menjadi
    pesanan per toko untuk kebutuhan pemenuhan, pengiriman, komisi, dan
    pelaporan.
4.  Memberikan administrator kendali operasional dan visibilitas
    terhadap aktivitas marketplace.
5.  Menyediakan fondasi yang dapat dikembangkan untuk integrasi
    pembayaran, logistik, promosi, dan analitik.

## 3. Sasaran Pengguna dan Peran

  -----------------------------------------------------------------------
  Peran                   Tujuan utama            Hak akses utama
  ----------------------- ----------------------- -----------------------
  Pengunjung              Menemukan produk dan    Melihat katalog,
                          toko                    pencarian, detail
                                                  produk, dan halaman
                                                  toko

  Pelanggan               Membeli dan mengelola   Keranjang, checkout,
                          aktivitas belanja       pembayaran, pesanan,
                                                  ulasan, wishlist,
                                                  alamat

  Penjual                 Menjalankan toko dan    Profil toko, produk,
                          memenuhi pesanan        stok, pesanan toko,
                                                  pengiriman, laporan

  Administrator           Mengelola dan mengawasi Pengguna, toko, produk,
                          marketplace             komisi, transaksi,
                                                  laporan, pengaduan,
                                                  konfigurasi

  Customer Support        Membantu penyelesaian   Melihat tiket dan data
  (opsional)              masalah pelanggan       transaksi terbatas
                                                  sesuai izin
  -----------------------------------------------------------------------

Satu akun dapat memiliki peran pelanggan dan mengajukan aktivasi sebagai
penjual. Hak akses penjual baru aktif setelah proses verifikasi
disetujui administrator. Administrator tidak boleh mengubah data
operasional penjual tanpa jejak audit.

## 4. Ruang Lingkup Produk

### 4.1 Fitur dalam MVP

-   Registrasi, login, logout, dan pengelolaan profil.
-   Pengajuan dan verifikasi toko.
-   Katalog, kategori, pencarian, filter, pengurutan, dan halaman detail
    produk.
-   Wishlist dan ulasan produk.
-   Keranjang lintas toko.
-   Checkout dengan pemisahan pesanan per toko.
-   Pengelolaan alamat dan pilihan pengiriman.
-   Voucher/promo dengan aturan validasi.
-   Integrasi payment gateway melalui lapisan adapter.
-   Status pembayaran, pesanan, dan pengiriman.
-   Dashboard pelanggan, penjual, dan administrator.
-   Pengelolaan komisi dan pencatatan pendapatan penjual.
-   Notifikasi transaksi dasar.
-   Pelaporan dan audit aktivitas penting.

### 4.2 Di luar Ruang Lingkup MVP

Fitur berikut dapat dipertimbangkan untuk fase lanjutan:

-   Live shopping dan siaran langsung.
-   Chat real-time pelanggan--penjual.
-   Program loyalitas dan poin.
-   Langganan toko premium.
-   Iklan berbayar dan sponsored listing.
-   Rekomendasi produk berbasis machine learning.
-   Aplikasi mobile native.
-   Pengelolaan gudang multi-lokasi dan integrasi ERP.
-   Pembayaran cicilan atau paylater, kecuali disediakan oleh payment
    gateway dan disetujui sebagai kebutuhan bisnis.

## 5. Alur Bisnis Utama

### 5.1 Alur Aktivasi Penjual

1.  Pengguna login dan memilih menu **Buka Toko**.
2.  Pengguna mengisi nama toko, deskripsi, alamat operasional, kontak,
    dan data identitas/bisnis yang diwajibkan.
3.  Sistem memvalidasi kelengkapan dan format data.
4.  Pengajuan disimpan dengan status `PENDING_REVIEW`.
5.  Administrator meninjau dokumen dan informasi toko.
6.  Administrator menyetujui atau menolak pengajuan disertai alasan.
7.  Jika disetujui, status toko menjadi `ACTIVE` dan fitur dashboard
    penjual dibuka.
8.  Jika ditolak, pengguna dapat memperbaiki data dan mengajukan ulang.

### 5.2 Alur Belanja dan Checkout Multi-Vendor

1.  Pelanggan menambahkan produk dari satu atau beberapa toko ke
    keranjang.
2.  Sistem memvalidasi status produk, harga terkini, variasi, dan
    ketersediaan stok.
3.  Pelanggan memilih alamat pengiriman.
4.  Sistem mengelompokkan item berdasarkan toko.
5.  Sistem menghitung subtotal, ongkos kirim per kelompok toko, diskon,
    biaya layanan (jika berlaku), dan total pembayaran.
6.  Pelanggan memasukkan voucher dan memilih metode pembayaran.
7.  Sistem membuat satu **checkout/payment transaction** yang memiliki
    beberapa **seller order** di bawah satu **parent order**.
8.  Stok direservasi sesuai kebijakan reservasi yang ditetapkan.
9.  Pelanggan diarahkan ke payment gateway atau menggunakan metode
    pembayaran yang tersedia.
10. Callback/webhook payment gateway diverifikasi oleh backend.
11. Jika pembayaran berhasil, seluruh seller order yang memenuhi
    transaksi ditandai `PAID` dan penjual menerima notifikasi.
12. Jika pembayaran gagal/kedaluwarsa, sistem membatalkan atau
    melepaskan reservasi stok sesuai kebijakan.
13. Setiap penjual memproses dan mengirimkan barangnya masing-masing.
14. Pelanggan melacak status setiap seller order hingga selesai.

**Ketentuan penting:** satu checkout dapat menghasilkan beberapa
pengiriman dan nomor resi. Status parent order merupakan ringkasan dari
status seller order, bukan pengganti status masing-masing seller order.

### 5.3 Alur Pemenuhan Pesanan Penjual

1.  Penjual melihat pesanan baru pada dashboard.
2.  Penjual mengonfirmasi pesanan sesuai batas waktu operasional.
3.  Penjual menyiapkan barang dan memasukkan informasi pengiriman/resi.
4.  Sistem memperbarui status pesanan dan mengirim notifikasi kepada
    pelanggan.
5.  Status berubah menjadi `SHIPPED`, kemudian `DELIVERED` berdasarkan
    pembaruan kurir atau konfirmasi yang sah.
6.  Pesanan menjadi `COMPLETED` setelah diterima/selesai sesuai aturan
    marketplace.
7.  Sistem menghitung pendapatan bersih penjual setelah komisi dan
    penyesuaian lain.

## 6. Persyaratan Fungsional

Prioritas: **P0** = wajib untuk MVP; **P1** = penting setelah alur inti
stabil; **P2** = pengembangan lanjutan.

### 6.1 Akun, Autentikasi, dan Profil

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  AUTH-01                 Pengguna dapat          P0
                          mendaftar menggunakan   
                          nama, email, dan kata   
                          sandi.                  

  AUTH-02                 Sistem memvalidasi      P0
                          format email, keunikan  
                          email, dan kekuatan     
                          kata sandi.             

  AUTH-03                 Pengguna dapat login    P0
                          dan logout.             

  AUTH-04                 Sistem menyediakan      P0
                          verifikasi email dan    
                          alur lupa/reset kata    
                          sandi.                  

  AUTH-05                 Pengguna dapat mengubah P0
                          nama, nomor telepon,    
                          foto profil, dan        
                          informasi dasar.        

  AUTH-06                 Sistem menerapkan       P0
                          role-based access       
                          control untuk           
                          pelanggan, penjual, dan 
                          administrator.          

  AUTH-07                 Pengguna dapat melihat  P1
                          dan mengelola           
                          sesi/perangkat aktif    
                          jika fitur keamanan ini 
                          diaktifkan.             

  AUTH-08                 Sistem membatasi        P0
                          percobaan login dan     
                          aktivitas autentikasi   
                          yang mencurigakan.      
  -----------------------------------------------------------------------

### 6.2 Toko dan Verifikasi Penjual

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  STORE-01                Pengguna dapat          P0
                          mengajukan pembukaan    
                          toko.                   

  STORE-02                Pengajuan toko mencakup P0
                          nama unik, slug,        
                          deskripsi, logo,        
                          banner, alamat, kontak, 
                          dan dokumen verifikasi. 

  STORE-03                Penjual dapat melihat   P0
                          status pengajuan dan    
                          alasan penolakan.       

  STORE-04                Administrator dapat     P0
                          menyetujui, menolak,    
                          menangguhkan, atau      
                          mengaktifkan kembali    
                          toko.                   

  STORE-05                Sistem menyediakan      P0
                          halaman publik untuk    
                          setiap toko aktif.      

  STORE-06                Penjual dapat           P0
                          memperbarui profil toko 
                          sesuai batasan          
                          perubahan yang          
                          ditentukan.             

  STORE-07                Toko yang ditangguhkan  P0
                          tidak dapat menerima    
                          pesanan baru atau       
                          menerbitkan produk.     

  STORE-08                Sistem menyimpan        P0
                          riwayat keputusan       
                          verifikasi dan          
                          perubahan status toko.  
  -----------------------------------------------------------------------

### 6.3 Katalog dan Pengelolaan Produk

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  PROD-01                 Penjual dapat membuat,  P0
                          melihat, mengubah, dan  
                          mengarsipkan produk     
                          milik tokonya.          

  PROD-02                 Data produk mencakup    P0
                          nama, deskripsi,        
                          kategori, merek         
                          (opsional), foto,       
                          harga, berat, SKU, dan  
                          status publikasi.       

  PROD-03                 Produk dapat memiliki   P0
                          variasi seperti ukuran, 
                          warna, atau model.      

  PROD-04                 Setiap kombinasi        P0
                          variasi dapat memiliki  
                          SKU, harga, dan stok    
                          tersendiri.             

  PROD-05                 Penjual dapat mengatur  P0
                          stok dan menerima       
                          peringatan stok rendah. 

  PROD-06                 Produk dapat berstatus  P0
                          `DRAFT`, `ACTIVE`,      
                          `OUT_OF_STOCK`, atau    
                          `ARCHIVED`.             

  PROD-07                 Sistem mencegah         P0
                          publikasi produk yang   
                          tidak memenuhi          
                          kelengkapan data        
                          minimum.                

  PROD-08                 Administrator dapat     P0
                          menyembunyikan produk   
                          yang melanggar          
                          kebijakan marketplace.  

  PROD-09                 Sistem menyimpan        P0
                          snapshot nama, SKU,     
                          variasi, dan harga      
                          produk pada saat        
                          transaksi.              

  PROD-10                 Penjual dapat           P0
                          mengunggah beberapa     
                          foto produk dan         
                          menentukan foto utama.  

  PROD-11                 Sistem menyediakan      P2
                          impor/ekspor katalog    
                          massal.                 
  -----------------------------------------------------------------------

### 6.4 Kategori, Pencarian, dan Penemuan Produk

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  DISC-01                 Pengunjung dapat        P0
                          menjelajahi kategori    
                          dan subkategori.        

  DISC-02                 Pengguna dapat mencari  P0
                          produk berdasarkan nama 
                          dan kata kunci.         

  DISC-03                 Pengguna dapat          P0
                          memfilter berdasarkan   
                          kategori, rentang       
                          harga, rating, dan      
                          toko.                   

  DISC-04                 Pengguna dapat          P0
                          mengurutkan hasil       
                          berdasarkan relevansi,  
                          harga                   
                          terendah/tertinggi,     
                          produk terbaru, dan     
                          rating.                 

  DISC-05                 Halaman detail          P0
                          menampilkan informasi   
                          produk, variasi, stok,  
                          rating, ulasan, dan     
                          identitas toko.         

  DISC-06                 Sistem hanya            P0
                          menampilkan produk      
                          aktif dari toko aktif.  

  DISC-07                 Sistem menyediakan      P0
                          pagination atau         
                          infinite loading pada   
                          katalog.                

  DISC-08                 Sistem dapat            P1
                          menampilkan produk      
                          terkait atau            
                          rekomendasi sederhana   
                          berdasarkan kategori.   
  -----------------------------------------------------------------------

### 6.5 Wishlist dan Ulasan

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  REV-01                  Pelanggan yang login    P0
                          dapat menambahkan dan   
                          menghapus produk dari   
                          wishlist.               

  REV-02                  Wishlist tersimpan pada P0
                          akun dan dapat dibuka   
                          dari perangkat lain.    

  REV-03                  Pelanggan hanya dapat   P0
                          memberikan ulasan pada  
                          produk yang pernah      
                          dibeli dan telah        
                          memenuhi status         
                          kelayakan ulasan.       

  REV-04                  Ulasan terdiri atas     P0
                          rating 1--5, komentar,  
                          dan foto opsional.      

  REV-05                  Pelanggan dapat         P1
                          mengubah ulasan dalam   
                          periode yang            
                          ditentukan.             

  REV-06                  Administrator dapat     P0
                          menyembunyikan ulasan   
                          yang melanggar          
                          kebijakan dengan alasan 
                          dan audit trail.        

  REV-07                  Sistem menghitung       P0
                          rating rata-rata dan    
                          jumlah ulasan produk.   
  -----------------------------------------------------------------------

### 6.6 Keranjang Belanja

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  CART-01                 Pengguna dapat          P0
                          menambahkan produk dan  
                          variasi ke keranjang.   

  CART-02                 Pengguna dapat mengubah P0
                          kuantitas dan menghapus 
                          item.                   

  CART-03                 Keranjang dapat memuat  P0
                          produk dari beberapa    
                          toko.                   

  CART-04                 Sistem mengelompokkan   P0
                          item berdasarkan toko.  

  CART-05                 Sistem memvalidasi      P0
                          ulang harga, status     
                          produk, variasi, dan    
                          stok sebelum checkout.  

  CART-06                 Sistem memberi tahu     P0
                          pengguna jika item      
                          berubah harga, tidak    
                          aktif, atau stoknya     
                          tidak mencukupi.        

  CART-07                 Keranjang pelanggan     P0
                          yang login tersimpan    
                          lintas sesi.            

  CART-08                 Sistem tidak menganggap P0
                          penambahan ke keranjang 
                          sebagai reservasi stok. 
  -----------------------------------------------------------------------

### 6.7 Checkout, Alamat, dan Pengiriman

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  CHECK-01                Pelanggan dapat         P0
                          menyimpan beberapa      
                          alamat dan memilih      
                          alamat utama.           

  CHECK-02                Data alamat mencakup    P0
                          penerima, nomor         
                          telepon, provinsi,      
                          kota/kabupaten,         
                          kecamatan, kode pos,    
                          dan detail alamat.      

  CHECK-03                Sistem mengelompokkan   P0
                          checkout menjadi seller 
                          order berdasarkan toko. 

  CHECK-04                Sistem menghitung       P0
                          subtotal per toko dan   
                          total keseluruhan.      

  CHECK-05                Sistem menghitung       P0
                          ongkos kirim per toko   
                          berdasarkan alamat      
                          tujuan, berat/volume,   
                          dan layanan kurir yang  
                          tersedia.               

  CHECK-06                Pelanggan dapat memilih P0
                          layanan pengiriman yang 
                          tersedia untuk setiap   
                          toko.                   

  CHECK-07                Sistem menampilkan      P0
                          estimasi biaya dan      
                          waktu pengiriman dari   
                          penyedia logistik jika  
                          tersedia.               

  CHECK-08                Sistem menyimpan        P0
                          snapshot alamat,        
                          pilihan kurir, biaya    
                          kirim, dan detail item  
                          pada saat order dibuat. 

  CHECK-09                Sistem mencegah         P0
                          checkout jika stok atau 
                          harga tidak lagi valid. 

  CHECK-10                Sistem menampilkan      P0
                          ringkasan biaya secara  
                          transparan sebelum      
                          pembayaran.             

  CHECK-11                Sistem menangani        P0
                          pembatalan checkout     
                          yang belum dibayar dan  
                          pelepasan reservasi     
                          stok.                   
  -----------------------------------------------------------------------

### 6.8 Voucher dan Promosi

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  PROMO-01                Administrator dapat     P0
                          membuat, mengubah,      
                          menonaktifkan, dan      
                          menghapus voucher       
                          sesuai aturan.          

  PROMO-02                Voucher memiliki kode,  P0
                          periode aktif, jenis    
                          diskon, nilai diskon,   
                          minimum transaksi,      
                          batas maksimum diskon,  
                          kuota, dan batas        
                          penggunaan per          
                          pengguna.               

  PROMO-03                Voucher dapat berlaku   P1
                          untuk seluruh           
                          marketplace, toko       
                          tertentu, atau kategori 
                          tertentu.               

  PROMO-04                Sistem memvalidasi      P0
                          voucher sebelum order   
                          dibuat dan sebelum      
                          pembayaran diproses.    

  PROMO-05                Sistem menolak voucher  P0
                          kedaluwarsa, habis      
                          kuota, tidak sesuai     
                          cakupan, atau tidak     
                          memenuhi minimum        
                          transaksi.              

  PROMO-06                Sistem mencatat         P0
                          penggunaan voucher dan  
                          nilai diskon pada       
                          order.                  

  PROMO-07                Aturan kombinasi        P1
                          voucher marketplace dan 
                          voucher toko harus      
                          dikonfigurasi secara    
                          eksplisit.              
  -----------------------------------------------------------------------

### 6.9 Pembayaran

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  PAY-01                  Sistem menyediakan      P0
                          beberapa metode         
                          pembayaran yang         
                          didukung payment        
                          gateway.                

  PAY-02                  Sistem membuat payment  P0
                          intent/invoice untuk    
                          satu parent order.      

  PAY-03                  Sistem menampilkan      P0
                          instruksi pembayaran    
                          dan batas waktu         
                          pembayaran.             

  PAY-04                  Backend menerima        P0
                          callback/webhook dan    
                          memverifikasi keaslian  
                          notifikasi dari         
                          gateway.                

  PAY-05                  Pemrosesan webhook      P0
                          bersifat idempotent     
                          sehingga notifikasi     
                          berulang tidak          
                          menggandakan perubahan  
                          status.                 

  PAY-06                  Status pembayaran       P0
                          meliputi `PENDING`,     
                          `PAID`, `FAILED`,       
                          `EXPIRED`, dan          
                          `REFUNDED` sesuai       
                          dukungan gateway.       

  PAY-07                  Sistem mengubah status  P0
                          order hanya berdasarkan 
                          hasil pembayaran yang   
                          terverifikasi di        
                          backend.                

  PAY-08                  Sistem menyimpan ID     P0
                          transaksi gateway,      
                          nominal, metode, waktu, 
                          dan payload referensi   
                          yang aman untuk audit.  

  PAY-09                  Sistem menyediakan alur P1
                          refund penuh/parsial    
                          melalui proses yang     
                          terkontrol.             

  PAY-10                  Kunci rahasia gateway   P0
                          tidak pernah dikirim ke 
                          frontend atau disimpan  
                          dalam source code.      
  -----------------------------------------------------------------------

### 6.10 Pesanan dan Pelacakan

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  ORDER-01                Sistem membuat parent   P0
                          order dan seller order  
                          untuk setiap toko yang  
                          terlibat.               

  ORDER-02                Pelanggan dapat melihat P0
                          riwayat order dan       
                          detail setiap seller    
                          order.                  

  ORDER-03                Penjual hanya dapat     P0
                          melihat dan mengelola   
                          seller order milik      
                          tokonya.                

  ORDER-04                Status seller order     P0
                          mencakup                
                          `AWAITING_PAYMENT`,     
                          `PAID`, `PROCESSING`,   
                          `READY_TO_SHIP`,        
                          `SHIPPED`, `DELIVERED`, 
                          `COMPLETED`,            
                          `CANCELLED`, dan        
                          `REFUNDED` sesuai alur  
                          yang berlaku.           

  ORDER-05                Penjual dapat           P0
                          menerima/menolak        
                          pesanan dengan alasan   
                          sesuai kebijakan.       

  ORDER-06                Penjual dapat           P0
                          memasukkan kurir,       
                          layanan, nomor resi,    
                          dan waktu pengiriman.   

  ORDER-07                Pelanggan dapat melihat P0
                          riwayat perubahan       
                          status dan informasi    
                          pelacakan.              

  ORDER-08                Sistem menerima         P1
                          pembaruan tracking dari 
                          penyedia logistik jika  
                          integrasi tersedia.     

  ORDER-09                Pelanggan dapat         P0
                          mengonfirmasi           
                          penerimaan barang.      

  ORDER-10                Sistem dapat            P1
                          menyelesaikan order     
                          otomatis setelah        
                          periode tertentu jika   
                          kebijakan marketplace   
                          mengizinkan.            

  ORDER-11                Pembatalan setelah      P0
                          pembayaran mengikuti    
                          aturan status order dan 
                          memerlukan pencatatan   
                          alasan.                 

  ORDER-12                Sistem mendukung        P1
                          penanganan              
                          sengketa/keluhan order. 
  -----------------------------------------------------------------------

### 6.11 Dashboard Pelanggan

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  CUST-01                 Pelanggan dapat melihat P0
                          ringkasan pesanan       
                          berdasarkan status.     

  CUST-02                 Pelanggan dapat         P0
                          mengelola profil,       
                          alamat, wishlist, dan   
                          ulasan.                 

  CUST-03                 Pelanggan dapat         P0
                          mengakses detail        
                          pembayaran dan          
                          pelacakan.              

  CUST-04                 Pelanggan dapat         P1
                          mengajukan laporan atau 
                          bantuan terkait         
                          transaksi.              
  -----------------------------------------------------------------------

### 6.12 Dashboard Penjual

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  SELL-01                 Penjual melihat         P0
                          ringkasan penjualan,    
                          pesanan baru, produk    
                          aktif, dan stok rendah. 

  SELL-02                 Penjual mengelola       P0
                          katalog, variasi,       
                          harga, foto, dan stok.  

  SELL-03                 Penjual melihat dan     P0
                          memproses pesanan       
                          tokonya.                

  SELL-04                 Penjual mengelola       P0
                          informasi pengiriman    
                          dan resi.               

  SELL-05                 Penjual melihat         P0
                          ringkasan omzet,        
                          komisi, refund, dan     
                          estimasi pendapatan     
                          bersih.                 

  SELL-06                 Penjual dapat memfilter P0
                          laporan berdasarkan     
                          periode dan status.     

  SELL-07                 Penjual dapat mengunduh P1
                          laporan transaksi.      

  SELL-08                 Penjual tidak dapat     P0
                          mengakses data          
                          pelanggan atau          
                          transaksi milik toko    
                          lain kecuali data yang  
                          secara sah dibutuhkan   
                          dalam proses            
                          marketplace.            
  -----------------------------------------------------------------------

### 6.13 Dashboard Administrator

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  ADMIN-01                Administrator melihat   P0
                          ringkasan GMV, jumlah   
                          order, nilai transaksi, 
                          jumlah pelanggan, dan   
                          jumlah toko.            

  ADMIN-02                Administrator dapat     P0
                          mencari, melihat,       
                          mengubah status, dan    
                          membatasi akun          
                          pengguna.               

  ADMIN-03                Administrator dapat     P0
                          memverifikasi,          
                          menangguhkan, dan       
                          mengaktifkan toko.      

  ADMIN-04                Administrator dapat     P0
                          mengelola kategori dan  
                          atribut produk.         

  ADMIN-05                Administrator dapat     P0
                          meninjau dan            
                          menonaktifkan produk    
                          yang melanggar          
                          kebijakan.              

  ADMIN-06                Administrator dapat     P0
                          mengatur komisi         
                          marketplace secara      
                          global atau per toko    
                          sesuai kebijakan.       

  ADMIN-07                Administrator dapat     P0
                          melihat parent order,   
                          seller order,           
                          pembayaran, refund, dan 
                          status pengiriman.      

  ADMIN-08                Administrator dapat     P0
                          mengelola voucher dan   
                          promosi.                

  ADMIN-09                Administrator dapat     P1
                          menindaklanjuti laporan 
                          pelanggan dan sengketa. 

  ADMIN-10                Administrator dapat     P1
                          mengekspor laporan      
                          operasional dan         
                          keuangan.               

  ADMIN-11                Sistem mencatat         P0
                          aktivitas administrator 
                          pada audit log.         

  ADMIN-12                Sistem mendukung        P1
                          pengaturan konfigurasi  
                          marketplace tanpa       
                          perubahan kode untuk    
                          parameter yang memang   
                          dapat dikonfigurasi.    
  -----------------------------------------------------------------------

### 6.14 Komisi, Saldo, dan Pendapatan Penjual

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  FIN-01                  Sistem menghitung       P0
                          komisi berdasarkan      
                          persentase atau nominal 
                          tetap sesuai            
                          konfigurasi.            

  FIN-02                  Komisi dihitung pada    P0
                          tingkat seller order    
                          atau item sesuai        
                          kebijakan yang dipilih. 

  FIN-03                  Sistem menghitung       P0
                          pendapatan bersih       
                          penjual setelah komisi, 
                          diskon yang ditanggung  
                          penjual, refund, dan    
                          penyesuaian lain.       

  FIN-04                  Sistem mencatat setiap  P0
                          perubahan saldo/ledger  
                          sebagai entri terpisah  
                          dan tidak mengubah      
                          histori transaksi       
                          secara diam-diam.       

  FIN-05                  Sistem membedakan dana  P1
                          tertahan, dana          
                          tersedia, dan dana yang 
                          telah dibayarkan jika   
                          fitur payout            
                          diaktifkan.             

  FIN-06                  Administrator dapat     P1
                          melihat rekonsiliasi    
                          transaksi, komisi, dan  
                          payout.                 

  FIN-07                  Penjual dapat melihat   P0
                          rincian perhitungan     
                          pendapatan dan komisi.  
  -----------------------------------------------------------------------

### 6.15 Notifikasi

  -----------------------------------------------------------------------
  ID                      Kebutuhan fungsional    Prioritas
  ----------------------- ----------------------- -----------------------
  NOTIF-01                Sistem menyediakan      P0
                          notifikasi dalam        
                          aplikasi untuk          
                          peristiwa penting.      

  NOTIF-02                Pelanggan menerima      P0
                          notifikasi order        
                          dibuat, pembayaran      
                          berhasil/gagal, pesanan 
                          dikirim, dan pesanan    
                          selesai.                

  NOTIF-03                Penjual menerima        P0
                          notifikasi pesanan      
                          baru, pembatalan, dan   
                          perubahan penting pada  
                          order.                  

  NOTIF-04                Administrator menerima  P1
                          notifikasi pengajuan    
                          toko dan laporan yang   
                          memerlukan tindakan.    

  NOTIF-05                Sistem dapat mengirim   P1
                          email transaksional.    

  NOTIF-06                Pengguna dapat mengatur P2
                          preferensi notifikasi   
                          non-esensial.           
  -----------------------------------------------------------------------

## 7. Aturan Bisnis Kritis

1.  **Kepemilikan produk:** setiap produk harus terhubung ke tepat satu
    toko. Penjual hanya dapat mengubah produk milik tokonya.
2.  **Pemisahan order:** item dari toko berbeda harus dibuat menjadi
    seller order terpisah di bawah satu parent order.
3.  **Pembayaran:** untuk MVP, satu parent order dibayar sebagai satu
    transaksi. Jika kelak pembayaran per toko diperlukan, desain payment
    orchestration harus ditinjau ulang.
4.  **Ongkos kirim:** dihitung per seller order karena asal pengiriman
    dapat berbeda.
5.  **Snapshot transaksi:** harga, nama produk, SKU, variasi, alamat,
    ongkir, diskon, dan komisi yang relevan harus disimpan sebagai
    snapshot saat transaksi agar histori tidak berubah ketika data
    master diedit.
6.  **Stok:** penambahan item ke keranjang tidak mengunci stok.
    Reservasi stok dilakukan saat checkout/order dibuat dan memiliki
    masa berlaku.
7.  **Konsistensi stok:** perubahan stok harus menggunakan transaksi
    database dan penguncian yang sesuai untuk mencegah overselling.
8.  **Voucher:** aturan cakupan, minimum transaksi, kuota, stacking, dan
    pihak yang menanggung diskon harus eksplisit.
9.  **Komisi:** perubahan tarif komisi hanya berlaku untuk transaksi
    baru, kecuali administrator menjalankan penyesuaian yang tercatat.
10. **Ulasan:** hanya pembeli terverifikasi yang memenuhi syarat dapat
    memberikan ulasan.
11. **Refund:** refund harus memiliki referensi pembayaran, alasan,
    nominal, status, dan jejak audit.
12. **Akses data:** semua endpoint harus memeriksa role dan kepemilikan
    resource di backend, bukan hanya menyembunyikan menu di frontend.
13. **Penghapusan:** data transaksi dan ledger tidak dihapus permanen
    melalui operasi normal; gunakan status/arsip dan kebijakan retensi.
14. **Status parent order:** status parent order merupakan agregasi dari
    seller order. Sistem harus mendefinisikan aturan agregasinya secara
    konsisten, terutama untuk pesanan yang sebagian dikirim, dibatalkan,
    atau direfund.

## 8. Model Status Utama

### 8.1 Status Toko

`DRAFT` → `PENDING_REVIEW` → `ACTIVE`\
Alternatif: `REJECTED`, `SUSPENDED`, `CLOSED`

### 8.2 Status Produk

`DRAFT` → `ACTIVE` ↔ `OUT_OF_STOCK` → `ARCHIVED`

Produk juga dapat berstatus tersembunyi/nonaktif oleh administrator
karena pelanggaran kebijakan.

### 8.3 Status Pembayaran

`PENDING` → `PAID`\
Alternatif: `FAILED`, `EXPIRED`, `REFUNDED`, `PARTIALLY_REFUNDED`

### 8.4 Status Seller Order

`AWAITING_PAYMENT` → `PAID` → `PROCESSING` → `READY_TO_SHIP` → `SHIPPED`
→ `DELIVERED` → `COMPLETED`

Cabang alternatif: `CANCELLED`, `REFUND_REQUESTED`, `REFUNDED`, atau
`PARTIALLY_REFUNDED` sesuai aturan dan kondisi transaksi.

Status hanya boleh berubah melalui transisi yang diizinkan. Setiap
transisi menyimpan aktor, waktu, status sebelumnya, status baru, dan
alasan jika relevan.

## 9. Persyaratan Non-Fungsional

### 9.1 Keamanan

-   Password disimpan menggunakan hashing yang direkomendasikan Laravel.
-   Autentikasi API menggunakan mekanisme token/session yang sesuai
    dengan arsitektur frontend-backend.
-   Otorisasi menerapkan role dan resource ownership pada setiap
    endpoint.
-   Validasi input dilakukan di frontend dan backend; backend menjadi
    sumber validasi final.
-   Terapkan proteksi CSRF/XSS/SQL injection, rate limiting, dan
    kebijakan CORS yang ketat.
-   File upload memvalidasi MIME type, ukuran, ekstensi, dan nama file;
    file tidak dieksekusi sebagai kode.
-   Secret, kredensial database, dan API key disimpan melalui
    environment/secret manager.
-   Webhook payment gateway diverifikasi signature-nya dan diproses
    secara idempotent.
-   Aktivitas sensitif dicatat pada audit log.
-   Terapkan backup database terenkripsi dan prosedur pemulihan.

### 9.2 Kinerja dan Skalabilitas

-   Halaman katalog dan detail produk harus dioptimalkan untuk caching
    dan pagination.
-   Endpoint pencarian harus memiliki indeks database yang sesuai.
-   Proses berat seperti email, pemrosesan gambar, dan sinkronisasi
    status eksternal dijalankan melalui queue.
-   Sistem harus mendukung peningkatan kapasitas aplikasi secara
    horizontal jika trafik meningkat.
-   Target awal yang perlu diuji: 95% request API umum selesai dalam ≤
    800 ms pada beban uji yang disepakati, tidak termasuk layanan
    eksternal.
-   Checkout dan perubahan stok harus mengutamakan konsistensi data
    daripada respons parsial yang berisiko menciptakan transaksi tidak
    valid.

### 9.3 Ketersediaan dan Pemulihan

-   Target availability awal: 99,5% per bulan, di luar pemeliharaan
    terjadwal.
-   Backup otomatis dilakukan setiap hari; frekuensi dan retensi dapat
    ditingkatkan berdasarkan kebutuhan bisnis.
-   Prosedur restore harus diuji berkala.
-   Kegagalan payment gateway atau logistik tidak boleh menyebabkan data
    order hilang.

### 9.4 Aksesibilitas dan Responsivitas

-   Antarmuka responsif untuk desktop, tablet, dan ponsel.
-   Navigasi utama dapat digunakan dengan keyboard.
-   Form memiliki label dan pesan kesalahan yang jelas.
-   Kontras teks dan elemen interaktif mengikuti praktik aksesibilitas
    yang baik.

### 9.5 Maintainability

-   Frontend dan backend dipisahkan sebagai aplikasi yang berkomunikasi
    melalui API terdokumentasi.
-   Kode menggunakan standar linting/formatting dan struktur modular.
-   Migrasi database dikelola melalui Laravel migrations.
-   Fitur kritis memiliki automated test.
-   Log aplikasi tidak menyimpan password, token rahasia, atau data
    pembayaran sensitif.

## 10. Arsitektur Fungsional dan Batas Sistem

### 10.1 Frontend --- Next.js, TypeScript, Tailwind CSS

Area antarmuka: - Storefront publik: beranda, katalog, pencarian, detail
produk, halaman toko. - Customer area: akun, wishlist, keranjang,
checkout, alamat, pesanan, ulasan. - Seller portal: dashboard, produk,
stok, pesanan, laporan, profil toko. - Admin portal: dashboard,
pengguna, toko, katalog, transaksi, komisi, voucher, laporan, pengaduan.

Frontend bertanggung jawab atas presentasi, navigasi, state antarmuka,
dan validasi awal. Keputusan transaksi, harga final, stok, komisi, hak
akses, dan status pembayaran harus diputuskan backend.

### 10.2 Backend --- PHP Laravel

Modul/domain backend yang disarankan: - Identity & Access - Customer
Profile & Address - Seller & Store Verification - Catalog & Inventory -
Category & Search - Cart & Wishlist - Checkout & Order Management -
Shipping Integration - Promotion & Voucher - Payment Integration -
Commission & Seller Ledger - Review & Moderation - Notification - Admin
Operations & Audit Log - Reporting

Gunakan service layer/domain actions untuk alur kritis seperti checkout,
pembayaran, pembatalan, refund, dan perubahan stok. Integrasi eksternal
ditempatkan di adapter agar provider dapat diganti tanpa mengubah aturan
bisnis inti.

### 10.3 Database --- MySQL

Entitas inti yang disarankan: - `users`, `roles`, `user_roles` -
`customer_profiles`, `addresses` - `stores`, `store_documents`,
`store_status_histories` - `categories`, `products`, `product_images` -
`product_variants`, `inventory_stocks`, `inventory_movements` -
`wishlists`, `wishlist_items` - `carts`, `cart_items` - `parent_orders`,
`seller_orders`, `order_items` - `order_addresses`, `shipments`,
`shipment_events` - `payments`, `payment_events`, `refunds` -
`vouchers`, `voucher_redemptions` - `reviews`, `review_images` -
`commission_rules`, `commission_entries` - `seller_ledger_entries`,
`payouts` - `notifications`, `support_tickets` - `admin_audit_logs`

Relasi dan normalisasi final ditentukan saat desain database. Gunakan
foreign key, unique constraints, indeks, transaksi database, dan
strategi locking untuk menjaga integritas data.

### 10.4 Infrastructure --- Docker dan Docker Compose

Lingkungan lokal minimal menjalankan: - `frontend`: Next.js. -
`backend`: Laravel/PHP-FPM atau server aplikasi yang dipilih. -
`webserver`: reverse proxy seperti Nginx jika diperlukan. - `database`:
MySQL. - `queue-worker`: worker Laravel untuk pekerjaan asynchronous. -
`scheduler`: Laravel scheduler. - `cache`: Redis opsional tetapi
direkomendasikan untuk cache, queue, dan rate limiting. -
`mail-testing`: layanan email lokal untuk pengujian, opsional.

Konfigurasi development, staging, dan production harus dipisahkan. Data
persisten database dan file upload menggunakan volume/storage yang
sesuai. Jangan menyimpan secret di image Docker atau repository.

## 11. API Fungsional Tingkat Tinggi

Contoh kelompok endpoint REST API (bukan kontrak final):

  ------------------------------------------------------------------------------
  Area                                Contoh endpoint
  ----------------------------------- ------------------------------------------
  Auth                                `POST /api/auth/register`,
                                      `POST /api/auth/login`,
                                      `POST /api/auth/logout`

  Profile                             `GET /api/me`, `PATCH /api/me`,
                                      `GET /api/me/addresses`

  Stores                              `POST /api/seller/store-applications`,
                                      `GET /api/stores/{slug}`

  Products                            `GET /api/products`,
                                      `GET /api/products/{slug}`,
                                      `POST /api/seller/products`

  Cart                                `GET /api/cart`, `POST /api/cart/items`,
                                      `PATCH /api/cart/items/{id}`

  Wishlist                            `GET /api/wishlist`,
                                      `POST /api/wishlist/items`

  Checkout                            `POST /api/checkout/quote`,
                                      `POST /api/checkout`

  Payments                            `GET /api/payments/{id}`,
                                      `POST /api/webhooks/payments/{provider}`

  Orders                              `GET /api/orders`, `GET /api/orders/{id}`,
                                      `PATCH /api/seller/orders/{id}/status`

  Reviews                             `POST /api/products/{id}/reviews`,
                                      `GET /api/products/{id}/reviews`

  Seller reports                      `GET /api/seller/reports/sales`

  Admin                               `GET /api/admin/dashboard`,
                                      `PATCH /api/admin/stores/{id}/status`
  ------------------------------------------------------------------------------

Seluruh endpoint harus memiliki autentikasi dan otorisasi yang sesuai.
Endpoint checkout, pembayaran, refund, dan perubahan stok memerlukan
validasi tambahan, idempotency key bila relevan, serta audit log.

## 12. Kriteria Penerimaan MVP

MVP dinyatakan memenuhi kebutuhan inti apabila skenario berikut berhasil
diuji:

1.  Pengguna dapat mendaftar, memverifikasi email, login, dan mengelola
    profil.
2.  Pengguna dapat mengajukan toko dan administrator dapat
    menyetujui/menolak pengajuan.
3.  Penjual aktif dapat membuat produk dengan variasi dan stok.
4.  Pengunjung dapat mencari, memfilter, mengurutkan, dan melihat detail
    produk.
5.  Pelanggan dapat memasukkan produk dari minimal dua toko ke keranjang
    yang sama.
6.  Checkout menghasilkan satu parent order dan seller order terpisah
    untuk setiap toko.
7.  Ongkos kirim dihitung dan ditampilkan per seller order.
8.  Voucher yang valid dapat digunakan dan voucher yang tidak memenuhi
    syarat ditolak dengan alasan jelas.
9.  Pembayaran berhasil hanya ditetapkan setelah webhook terverifikasi.
10. Webhook duplikat tidak menggandakan pembayaran atau order.
11. Stok tidak menjadi negatif ketika terjadi checkout bersamaan pada
    stok terbatas.
12. Setiap penjual hanya dapat melihat produk, stok, dan seller order
    milik tokonya.
13. Pelanggan dapat melihat status pesanan dan informasi pengiriman
    setiap toko.
14. Komisi dan pendapatan bersih dihitung serta dapat ditelusuri per
    seller order.
15. Administrator dapat mengelola pengguna, toko, kategori, produk,
    komisi, dan transaksi.
16. Aktivitas administratif dan perubahan status penting tercatat dalam
    audit log.
17. Aplikasi dapat dijalankan pada lingkungan lokal melalui Docker
    Compose berdasarkan dokumentasi setup.

## 13. Skenario Uji Kritis

  -----------------------------------------------------------------------
  ID                      Skenario                Hasil yang diharapkan
  ----------------------- ----------------------- -----------------------
  TEST-01                 Pelanggan checkout      Satu parent order dan
                          produk dari tiga toko   tiga seller order
                                                  terbentuk

  TEST-02                 Stok berubah setelah    Checkout meminta
                          item masuk keranjang    pelanggan meninjau
                                                  perubahan

  TEST-03                 Dua pelanggan membeli   Hanya satu transaksi
                          unit terakhir secara    berhasil mereservasi
                          bersamaan               stok

  TEST-04                 Payment gateway         Status dan pencatatan
                          mengirim webhook dua    pembayaran hanya
                          kali                    diproses sekali

  TEST-05                 Penjual A mencoba       Akses ditolak oleh
                          membuka order milik     backend
                          Penjual B               

  TEST-06                 Voucher kedaluwarsa     Voucher ditolak dan
                          digunakan               total tidak mendapat
                                                  diskon

  TEST-07                 Satu seller order       Status masing-masing
                          dibatalkan, seller      order tetap independen;
                          order lain tetap        parent order dihitung
                          berjalan                sesuai aturan agregasi

  TEST-08                 Produk diedit setelah   Detail historis order
                          transaksi               tetap menggunakan
                                                  snapshot transaksi

  TEST-09                 Toko ditangguhkan saat  Produk tidak dapat
                          masih memiliki produk   dibeli dan toko tidak
                          aktif                   menerima order baru

  TEST-10                 Refund parsial          Nominal refund, ledger,
                          dilakukan               dan status order
                                                  tercatat konsisten
  -----------------------------------------------------------------------

## 14. Prioritas Rilis dan Tahapan Implementasi

### Tahap 1 --- Fondasi

-   Setup repository, Docker Compose, frontend, backend, dan MySQL.
-   Autentikasi, role, profil, alamat.
-   Struktur kategori, toko, verifikasi penjual.

### Tahap 2 --- Katalog dan Belanja

-   CRUD produk, variasi, foto, dan stok.
-   Storefront, pencarian, filter, detail produk.
-   Wishlist, ulasan, dan keranjang multi-vendor.

### Tahap 3 --- Transaksi

-   Checkout multi-vendor dan seller order.
-   Ongkos kirim, voucher, payment gateway.
-   Webhook, reservasi stok, status order, dan pelacakan.

### Tahap 4 --- Operasional Marketplace

-   Dashboard penjual dan administrator.
-   Komisi, ledger pendapatan, laporan, dan notifikasi.
-   Moderasi produk, toko, ulasan, dan pengaduan.

### Tahap 5 --- Stabilitas dan Peluncuran

-   Automated testing, security testing, performance testing.
-   Monitoring, backup, restore drill, dan audit.
-   UAT, perbaikan bug, dokumentasi, staging, dan production deployment.

## 15. Metrik Keberhasilan Produk

Metrik berikut menjadi baseline pengukuran setelah marketplace mulai
beroperasi:

-   **Activation:** persentase pengguna terdaftar yang menyelesaikan
    aktivitas pertama (misalnya wishlist atau pembelian).
-   **Seller activation:** persentase pengajuan toko yang disetujui dan
    menerbitkan produk pertama.
-   **Conversion rate:** persentase sesi pengunjung yang menghasilkan
    pembelian.
-   **Checkout completion rate:** persentase checkout yang berhasil
    dibayar.
-   **GMV:** total nilai barang yang terjual sebelum pengurangan
    komisi/refund sesuai definisi pelaporan.
-   **Order cancellation rate:** persentase seller order yang
    dibatalkan.
-   **Refund rate:** persentase nilai atau jumlah order yang direfund.
-   **Fulfillment time:** waktu dari pembayaran terkonfirmasi hingga
    pesanan diserahkan ke kurir.
-   **Search success:** persentase pencarian yang menghasilkan klik
    produk atau aktivitas lanjutan.
-   **Platform reliability:** availability, error rate, dan latency API.

Definisi formula, periode, serta sumber data setiap metrik perlu
distandardisasi sebelum dashboard analitik dipakai sebagai dasar
keputusan.

## 16. Asumsi dan Keputusan yang Harus Dikonfirmasi

PRD ini menggunakan asumsi awal berikut. Keputusan final perlu
disepakati sebelum implementasi modul transaksi:

1.  **Wilayah operasi:** Indonesia sebagai pasar awal.
2.  **Mata uang:** Rupiah (IDR).
3.  **Bahasa:** Bahasa Indonesia sebagai bahasa utama.
4.  **Pembayaran:** menggunakan payment gateway yang menyediakan metode
    pembayaran lokal; provider belum ditentukan.
5.  **Logistik:** integrasi agregator kurir atau API kurir langsung;
    provider belum ditentukan.
6.  **Model pembayaran multi-vendor:** pelanggan membayar satu parent
    order, lalu sistem membagi pencatatan pendapatan berdasarkan seller
    order.
7.  **Payout penjual:** mekanisme dan jadwal pencairan perlu ditetapkan;
    dapat ditangani manual pada MVP jika belum ada integrasi payout.
8.  **Komisi:** tarif global sebagai default, dengan opsi tarif khusus
    toko pada fase berikutnya.
9.  **Reservasi stok:** stok direservasi ketika order dibuat dan dilepas
    jika pembayaran gagal/kedaluwarsa.
10. **Retur dan refund:** kebijakan, jangka waktu pengajuan, bukti yang
    diperlukan, serta pihak yang menanggung biaya perlu ditetapkan.
11. **Pengiriman parsial:** satu seller order dapat memiliki satu
    pengiriman pada MVP; multi-package per seller order dapat menjadi
    fase lanjutan.
12. **Pajak dan biaya layanan:** aturan perhitungan dan pihak penanggung
    perlu dikonfirmasi sebelum peluncuran.

## 17. Risiko dan Mitigasi

  -----------------------------------------------------------------------
  Risiko                  Dampak                  Mitigasi
  ----------------------- ----------------------- -----------------------
  Overselling akibat      Pesanan tidak dapat     Atomic stock
  checkout bersamaan      dipenuhi                reservation, DB
                                                  transaction, locking,
                                                  dan expiry job

  Webhook pembayaran      Status pembayaran tidak Signature verification,
  palsu/berulang          akurat                  idempotency, dan
                                                  rekonsiliasi

  Kesalahan pemisahan     Salah hitung ongkir,    Parent order dan seller
  order multi-vendor      komisi, atau            order dengan relasi
                          fulfillment             serta snapshot yang
                                                  jelas

  Kebocoran data          Risiko keamanan dan     Policy/authorization di
  antarpenjual            privasi                 backend dan pengujian
                                                  akses lintas toko

  Perubahan harga setelah Sengketa transaksi      Snapshot harga dan
  order                                           detail item saat order
                                                  dibuat

  Integrasi kurir/payment Checkout atau tracking  Adapter, retry,
  gagal                   terganggu               timeout, queue, dan
                                                  status fallback

  Perhitungan komisi      Sengketa pendapatan     Ledger immutable,
  tidak konsisten                                 aturan komisi berversi,
                                                  dan rekonsiliasi

  Penyalahgunaan voucher  Kerugian finansial      Validasi server-side,
                                                  kuota atomik, batas
                                                  penggunaan, dan audit
  -----------------------------------------------------------------------

## 18. Definisi Selesai (Definition of Done)

Sebuah fitur dianggap selesai apabila: - Kebutuhan dan acceptance
criteria terpenuhi. - Validasi frontend dan backend tersedia. -
Otorisasi role serta kepemilikan data diuji. - Kondisi gagal, loading,
dan empty state ditangani. - Automated test untuk logika penting
lulus. - Dokumentasi API dan konfigurasi diperbarui. - Log tidak
membocorkan informasi sensitif. - Perubahan database disertai migration
dan strategi rollback. - Fitur telah melewati code review dan UAT sesuai
ruang lingkup.

------------------------------------------------------------------------

**Catatan:** Dokumen ini merupakan PRD fungsional awal. Sebelum
implementasi, keputusan yang paling penting untuk dikunci adalah alur
pembayaran dan payout multi-vendor, kebijakan retur/refund, aturan
voucher, serta integrasi kurir. Keputusan tersebut berpengaruh langsung
pada model data dan desain checkout.
