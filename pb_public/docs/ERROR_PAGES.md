# Halaman Error SiZisNur

## Cakupan dan integrasi prototype

Halaman error berada pada `js/error-pages.js` dengan styling terisolasi di bagian akhir `css/style.css`. Modul ini dimuat setelah modul render aplikasi (`site-pages.js`) agar dapat membungkus render terakhir tanpa mengambil alih layout, autentikasi, data, atau alur operasional. Kedelapan variasi yang tersedia adalah:

| Kondisi | Label tampilan | Tujuan UX |
|---|---|---|
| Bad Request | 400 | Permintaan atau format input tidak dapat diproses |
| Unauthorized | 401 | Pengguna perlu melakukan autentikasi kembali |
| Forbidden | 403 | Pengguna terautentikasi tetapi tidak memiliki izin |
| Not Found | 404 | Halaman atau resource tidak ditemukan |
| Too Many Requests | 429 | Permintaan perlu diberi jeda |
| Internal Server Error | 500 | Gangguan internal tanpa membocorkan detail teknis |
| Service Unavailable | 503 | Layanan sementara tidak tersedia/pemeliharaan |
| Offline / No Connection | OFFLINE | Browser tidak memiliki koneksi internet |

Halaman menggunakan logo, aksen hijau SiZisNur, tipografi aplikasi, dan preferensi `sizisnur_theme` untuk mengikuti light/dark mode. Layout responsif, elemen tombol dapat diakses keyboard, status koneksi offline diperbarui melalui event `online`/`offline`, serta pesan teknis internal tidak ditampilkan kepada pengguna.

**Pembedaan dari mode pemeliharaan platform:** mode global yang diatur Admin SiZisNur root menggunakan state SPA `maintenance` pada `/app/pemeliharaan` untuk halaman operasional Panitia dan Muzakki dengan konteks Lembaga. Mode tersebut bukan preview 503 dan tidak mengganti definisi HTTP 503 pada tabel di atas. Landing page dan halaman publik tetap dapat diakses; status lembaga yang ditangguhkan tetap menggunakan layar blokir akses lembaga tersendiri.

### Preview manual

Jalankan aplikasi melalui HTTPS atau server lokal, lalu tambahkan query `error` ke URL:

```text
?error=400
?error=401
?error=403
?error=404
?error=429
?error=500
?error=503
?error=offline
```

Alias `no-connection` juga dikenali. Query lain yang sudah ada tetap dipertahankan ketika pengguna meninggalkan halaman preview. Query ini hanya alat preview; bukan mekanisme untuk menetapkan status HTTP di server.

### Integrasi dari kode aplikasi

Modul menyediakan API browser `window.__SIZISNUR_ERROR_PAGES.show(status)`. Contoh pemakaian untuk integrasi endpoint di masa depan:

```js
// Panggil hanya setelah respons endpoint diperiksa.
if (response.status === 401) window.__SIZISNUR_ERROR_PAGES?.show(401)
if (response.status === 403) window.__SIZISNUR_ERROR_PAGES?.show(403)
if (response.status === 429) window.__SIZISNUR_ERROR_PAGES?.show(429)
if (response.status === 503) window.__SIZISNUR_ERROR_PAGES?.show(503)
```

Saat navigasi internal ditolak oleh aturan `can()` yang sudah ada, aplikasi mempertahankan keputusan yang sama dan hanya menampilkan 401 (belum ada sesi) atau 403 (sesi aktif tanpa izin). Tindakan masuk kembali memakai fungsi logout yang sudah ada agar perilaku penutupan shift Amil tetap dijalankan. Draft modal disimpan melalui hook yang sama sebelum halaman error dibuka.

## Ketentuan penting untuk production

**Halaman visual di browser tidak dapat menetapkan status HTTP.** Project saat ini merupakan SPA statis tanpa backend; API, server web, reverse proxy, CDN, atau platform hosting pada production harus mengembalikan status HTTP yang sebenarnya dan memilih template error ini pada layer server/edge. Jangan mengalihkan semua URL tidak dikenal ke `index.html` dengan status `200` bila targetnya adalah perilaku HTTP 404 yang benar. URL preview `?error=...` tidak menggantikan konfigurasi tersebut.

Pemetaan yang disarankan:

- **400:** request malformed, parameter wajib tidak valid, atau payload tidak sesuai kontrak. Kesalahan validasi form yang dapat diperbaiki sebaiknya tetap ditampilkan dekat field terkait, bukan selalu menjadi halaman penuh.
- **401:** autentikasi tidak ada/tidak valid/kedaluwarsa. API mengembalikan 401; UI mengarahkan pengguna untuk login ulang dan mempertahankan tujuan kembali yang aman. Hindari redirect loop.
- **403:** identitas sudah dikenali tetapi tidak berhak mengakses resource/aksi. Server wajib memeriksa RBAC dan tenant scope; menyembunyikan tombol UI bukan kontrol keamanan.
- **404:** resource atau route memang tidak tersedia. Untuk resource privat, backend harus mempertimbangkan kebijakan anti-enumeration sebelum membedakan 403 dan 404.
- **429:** rate limit ditegakkan server-side. Kirim header `Retry-After` bila tersedia, tampilkan waktu tunggu secara konsisten, dan jangan mendorong pengulangan transaksi.
- **500:** tampilkan pesan generik. Stack trace, SQL, credential, token, payload sensitif, dan detail infrastruktur hanya masuk ke log server yang terlindungi serta memiliki correlation/request ID.
- **503:** layanan sedang maintenance atau dependensi belum tersedia. Gunakan `Retry-After` jika dapat ditentukan dan status pemeliharaan yang dikelola server.
- **Offline:** bukan status HTTP. Deteksi konektivitas browser hanya petunjuk; kegagalan DNS, TLS, API, atau backend juga harus ditangani berdasarkan kegagalan request. Pertahankan antrean sinkronisasi dan draft; jangan menganggap data sudah tersimpan atau tersinkron hanya karena shell berhasil dibuka dari cache.

Untuk endpoint transaksi keuangan, setiap retry di production harus memakai idempotency key dan aturan state transition di server. Halaman error tidak boleh membuat ulang transaksi, mengubah status transaksi, membersihkan `syncQueue`, menutup periode, atau mengubah saldo. Pembatasan role, kepemilikan tenant, dan otorisasi operasi tetap wajib ditegakkan backend.

## Verifikasi

Jalankan:

```bash
node tests/error-pages.test.cjs
node --test tests/*.test.cjs
```

Tes khusus memeriksa delapan tampilan, pemetaan kode, query preview, pembaruan status online/offline, aksi retry/login/beranda, penyimpanan draft, fallback 500 yang tidak membocorkan pesan runtime, dan keberadaan script pada shell cache. Uji visual browser pada perangkat mobile, mode gelap, navigasi keyboard, screen reader, serta pengembalian status HTTP tetap menjadi bagian UAT deployment/production.
