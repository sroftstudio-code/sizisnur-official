# Client-side routing SiZisNur

## Tujuan dan batas perubahan

SiZisNur tetap menggunakan SPA Vanilla JavaScript. Router baru (`js/router.js`) adalah lapisan pemetaan URL ke `window.__SiZisNurBridge.state.page`; ia tidak mengganti renderer `render()`, komponen halaman V5, penyimpanan `localStorage`, autentikasi, pemeriksaan role, atau business logic transaksi.

Navigasi UI yang sudah ada tetap menjalankan handler sebelumnya. Router mengamati hasil transisi halaman melalui extension hook renderer. `history.pushState()` dipakai ketika halaman/subview berubah, sedangkan render ulang untuk modal, tabel, filter, dan pembaruan data tidak menambah riwayat. `popstate` membaca kembali URL dan merender halaman melalui SPA yang sama.

## Rute yang tersedia

| State halaman | URL kanonis |
| --- | --- |
| `landing` | `/` |
| `site-contact` | `/tentang-kami` |
| `privacy-policy` | `/kebijakan-privasi` |
| `public` | `/publik` |
| Detail Portal Publik | `/publik/:tenantId` |
| `public-intake` | `/formulir-publik?portal=:token` |
| `login` | `/masuk?view=:authView` |
| `platform-admin` | `/platform` |
| `maintenance` | `/app/pemeliharaan` |
| `dashboard` | `/app/ringkasan` |
| `account` | `/app/akun-keamanan` |
| `my-zis` | `/app/zakat-saya` |
| `muzakki-services` | `/app/layanan-mandiri` |
| `pay-plan` | `/app/rencana-bayar` |
| `schedule` | `/app/shift-amil` |
| `transactions` | `/app/penerimaan-verifikasi` |
| `deposits` | `/app/serah-terima-rekonsiliasi` |
| `ledger` | `/app/jurnal-keuangan` |
| `corrections` | `/app/koreksi-terkendali` |
| `muzakki` | `/app/data-muzakki` |
| `mustahik` | `/app/mustahik-kelayakan` |
| `allocation` | `/app/alokasi-persetujuan` |
| `distribution` | `/app/batch-penyaluran` |
| `reports` | `/app/laporan-statistik` |
| `workbook` | `/app/acuan-workbook-1447h` |
| `notifications` | `/app/notifikasi` |
| `public-intake-manager` | `/app/formulir-publik-admin` |
| `audit` | `/app/audit-arsip` |
| `tenant` | `/app/profil-lembaga` |
| `users` | `/app/akun-peran` |
| `periods` | `/app/periode-zakat` |
| `settings` | `/app/tarif-rumus` |
| `amil-guide` | `/app/panduan-amil` |
| `prototype` | `/app/evaluasi-prototype` |
| `help` | `/app/panduan-bantuan` |
| Halaman error | `/error/:code` |

Subview autentikasi dipertahankan pada satu halaman login melalui parameter `view`, misalnya `/masuk?view=demo` atau `/masuk?view=register-muzakki`. Token formulir publik selalu dibaca dari parameter `portal`, meskipun tautan lama dibuat pada path berbeda; URL kemudian dinormalisasi menjadi `/formulir-publik?portal=...`.

## Halaman statis di luar SPA

`/changelog/index.html` dan `/coming-soon/index.html` adalah halaman HTML mandiri dengan stylesheet serta script masing-masing; kedua halaman ini bukan nilai `state.page` dan sengaja tidak didaftarkan pada `ROUTES`. Tautan ke dokumen statis harus memakai URL bersih `/changelog` atau `/coming-soon` (bukan path `index.html` maupun trailing slash); konfigurasi hosting mengecualikan kedua folder dari rewrite catch-all SPA dan mengalihkan variasi URL lainnya secara kanonis. Navigasi ke dokumen ini memakai perpindahan dokumen browser (Back/Forward tetap bekerja secara native); setelah kembali ke aplikasi, navigasi halaman aplikasi kembali dikelola SPA router.

Jangan menambahkan route untuk halaman statis Coming Soon atau changelog ke `ROUTES` kecuali halaman tersebut benar-benar dipindahkan ke renderer SPA dan lifecycle masing-masing diintegrasikan. Halaman maintenance berbeda: state `maintenance` memang bagian SPA agar bisa dipakai lintas role operasional.

## Menambah rute

1. Tambahkan state halaman yang sudah didukung aplikasi ke registry `ROUTES` di bagian atas `js/router.js`, dengan `path` unik dan `title` halaman.
2. Pastikan halaman tetap didaftarkan oleh renderer existing (dan pemeriksaan `A.can(page)` tetap menjadi sumber otorisasi untuk halaman privat).
3. Tambahkan/ubah test direct URL, transisi halaman, dan akses role pada `tests/client-router.test.cjs`.
4. Jalankan `node --test tests/*.test.cjs` dan periksa direct-open/refresh pada URL baru di browser.

Jangan menambahkan handler transaksi atau aturan bisnis ke router. Router hanya menghubungkan alamat dengan state halaman; aksi domain tetap tinggal di modul yang sudah memilikinya.

## API programatik

Setelah semua modul SPA dimuat, registry tersedia sebagai `window.__SIZISNUR_ROUTER`:

```js
window.__SIZISNUR_ROUTER.navigate('reports')
window.__SIZISNUR_ROUTER.navigate('login', { view: 'demo' })
window.__SIZISNUR_ROUTER.resolve('/app/laporan-statistik')
window.__SIZISNUR_ROUTER.current()
```

`navigate()` menerima key state halaman yang terdaftar. Untuk perpindahan yang dilakukan aplikasi, utamakan handler/navigasi existing agar penutupan shift, penyimpanan draft, dan aksi pendukung lain tetap dijalankan.

## Back/Forward, akses, dan 404

- Navigasi antarhalaman memakai `pushState`; inisialisasi URL dan normalisasi akses memakai `replaceState`.
- `popstate` merender route yang dituju tanpa meminta ulang dokumen dan memulihkan posisi scroll jika nilai untuk entri tersebut tersedia; selebihnya browser tetap dapat menjalankan pemulihan scroll native.
- Perpindahan dari Portal Publik atau formulir publik menghentikan stream kamera yang aktif; listener `pagehide` formulir publik juga membersihkan kamera saat dokumen benar-benar ditinggalkan.
- Direct URL privat tetap melewati `A.can(page)`. Pengecualian hanya state `maintenance`, yang dapat dibuka aktor dengan konteks Lembaga aktif karena halaman ini bukan modul bisnis yang dibatasi per role. Pengunjung tanpa sesi menerima 401; route maintenance tanpa konteks Lembaga tidak diberikan. Otorisasi modul lain tetap mengikuti `A.can(page)`.
- URL yang tidak terdaftar diarahkan ke halaman 404 terkelola melalui state error existing (`error-page`); rute status juga dapat dibuka sebagai `/error/400`, `/error/401`, `/error/403`, `/error/404`, `/error/429`, `/error/500`, `/error/503`, atau `/error/offline`.
- Link anchor landing (`#fitur`, `#alur`, dan lainnya) tetap menggunakan perilaku hash/native browser dan tidak dianggap sebagai pergantian halaman.
- URL formulir publik berisi token QR tetap diperlakukan sebagai rute khusus; token tidak dipindah ke state history tambahan yang tidak perlu.

## Hosting dan direct-link

`index.html` memakai `<base href="/">` karena project dipublikasikan dari root origin sesuai panduan deployment. `serve.json`, `netlify.toml`, dan `vercel.json` mengecualikan `/changelog` serta `/coming-soon` dari fallback SPA; URL SPA lainnya diarahkan ke `index.html`, sedangkan aset statis tetap disajikan langsung oleh hosting. Pada platform lain, siapkan fallback rewrite setara.

Service Worker menyimpan `js/router.js` di application shell dan cache version dinaikkan agar klien memperbarui file router. Offline deep-link memakai fallback shell `index.html`; seperti bagian prototype lain, ini tidak menggantikan backend atau kontrol akses server.
