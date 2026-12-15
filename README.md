# sizisnur-official
Platform Layanan Sistem Informasi Pengelolaan Zakat, Infaq &amp; Sedekah tingkat Masjid &amp; Perumahan

SPA Vanilla JS + Pocketbase + B2 Blackblaze (Single-Binary Monolith + Edge Offloading)

Arsitektur SIZISNUR menerapkan pola `Single-Binary Monolith + Edge Offloading`, di mana hampir seluruh pemrosesan antarmuka dan kriptografi (seperti pembacaan/pembuatan QR Code) dipindahkan ke perangkat pengguna (_client-side_), sementara server hanya menangani logika inti, autentikasi, dan penyimpanan data terstruktur.

## 1. Pemetaan Lapisan Arsitektur Aplikasi

### **1. Lapisan Jaringan & Keamanan (Caddy Reverse Proxy)**
- **Peran**: Menjadi pintu gerbang utama HTTPS (`subdomain.domain.ext`), mengelola sertifikat SSL Let's Encrypt otomatis, melakukan kompresi Gzip/Zstd, dan meneruskan trafik internal ke PocketBase (`127.0.0.1:8090`).

### **2. Lapisan Presentasi / Frontend (Vanilla JS SPA + PWA di `pb_public/`)**
- **Peran**: Seluruh tampilan, _client-side routing_ (`router.js`), kalkulator zakat, pemindai QR (`jsqr.js`), generator kuitansi QR (`qrcode.js`), dan tema _dark mode_ dieksekusi langsung oleh CPU dan RAM _browser_ perangkat pengguna (HP/Laptop).
- **Efisiensi Bandwidth**: Dilengkapi `service-worker.js` dan aset gambar modern (`.avif` dan `.webp`), sehingga setelah kunjungan pertama, aset statis tersimpan di cache HP pengguna dan tidak lagi membebani jaringan server.

### **3. Lapisan Logika Backend & Database (PocketBase + Embedded SQLite WAL)**
- **Peran**: Menangani REST API, aturan akses berbasis peran (*RBAC*: Muzaki, Amil, Mustahik, Pengurus Yayasan, Admin), _custom hooks_ (`pb_hooks/main.pb.js`), serta manajemen sesi.
- **Database**: Menggunakan **SQLite dalam mode WAL** (_Write-Ahead Logging_) yang menyatu dalam satu proses memori yang sama dengan PocketBase—menghilangkan kebutuhan RAM terpisah seperti PostgreSQL atau MySQL.

### **4. Lapisan Integrasi Eksternal (Backblaze B2 & OAuth2 Providers)**
- **Storage S3 (Backblaze B2)**: File unggahan seperti image logo lembaga atau foto galeri lembaga maupun photo profile pengguna dikirim ke PocketBase lalu diteruskan ke Backblaze B2 melalui protokol S3 API. Disk VPS yang digunakan tetap bersih.
- **OAuth2 (Google, Facebook, Microsoft)**: Proses verifikasi identitas pengguna ditangani oleh server raksasa penyedia OAuth2; server yang digunakan hanya memvalidasi token balikannya.

## 2. Rincian Konsumsi Beban Sumber Daya per Komponen (pada VPS 1 vCPU / 1 GB RAM / 20 GB NVMe)

| Komponen Sistem	| Beban RAM (Idle -> Puncak Ramadan) | Beban CPU | Beban Disk (20 GB NVMe) | Keterangan Teknis |
| --- | --- | --- | --- | --- |
| OS Ubuntu 24.04 + UFW + Fail2Ban | ~280–320 MB | 1% – 2% | ~2,8 GB | Beban dasar sistem operasi & pertahanan jaringan. |
| Caddy Web Server | ~25–45 MB | < 1% – 3% | ~45 MB | Sangat hemat memori karena berbasis Go; beban CPU naik sesaat hanya saat kompresi aset pertama kali. |
| PocketBase (Go + SQLite WAL)	| ~40–120 MB | 1% – 15% | ~50 MB (binary + DB) | Kueri baca (_read_) ratusan jamaah nyaris tanpa beban; CPU naik singkat saat banyak transaksi tulis (_write_) serentak.
| Backblaze B2 Upload Relay | +20–80 MB (sementara) | 2% – 10% | 0 MB (disimpan di B2) | RAM terpakai sesaat sebagai _buffer_ di memori ketika beberapa user mengunggah image bersamaan. |
| OAuth2 (Google, FB, Microsoft) | ~5–15 MB | < 1% | ~0 MB | Hanya melakukan _HTTPS handshake_ ringan berdurasi milidetik saat user klik tombol login sosial. |
| Total Terpakai vs. Kapasitas VPS | ~370–580 MB (_dari 1.024 MB + 1 GB Swap_) | ~5% – 30% (_dari 1 vCPU_) | ~3,0 GB (_dari 20 GB_)	| **Masih tersisa ~440–650 MB RAM bebas** bahkan saat trafik puncak penghujung Ramadan. |

## 3. Titik Kritis yang Perlu Diperhatikan (Bottleneck & Optimasi)

### **1. Ukuran File JS Utama (`revision-v5.js` sebesar ~647 KB & `app.js` ~135 KB):**
- Tanpa kompresi, total muatan JavaScript awal mencapai sekitar **1,1** MB per pengguna baru. Pastikan Caddy mengaktifkan kompresi `encode zstd gzip` pada `Caddyfile` agar ukuran transfernya menyusut drastis menjadi sekitar **220–260 KB**, sehingga halaman terbuka instan di jaringan seluler jamaah dan beban bandwidth VPS berkurang 75%.

### **2. File Non-Produksi di Dalam pb_public/:**
- Di dalam arsip yang ada terdapat folder `pb_public/tests/` (~420 KB) dan `pb_public/docs/` (~450 KB). Menghapus folder `tests/` sebelum atau sesudah deploy akan menjaga kebersihan server dan mencegah publik mengakses file pengujian.

### **3. Lonjakan Upload Image di Malam Takbiran:**
- Karena RAM VPS adalah 1 GB, jika 20 orang mengunggah foto kamera mentah berukuran 5 MB secara bersamaan (total 100 MB _buffer_ memori), RAM bisa melonjak tajam. Dengan mengandalkan **Swap 1 GB** (karena kebijakan VPS hanya mengizinkan 1 GB maksimal) dan memastikan fitur kompresi gambar di sisi _frontend_ aktif, server tetap akan berdiri stabil tanpa _crash_ (_Out of Memory_).

---

<p align="center">
  built with sincerity by <a href="https://github.com/SroftStudio"><strong>SroftStudio</strong></a> ✨
</p>
