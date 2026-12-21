<p align="center">
  <a href="https://sizisnur.sroft.my.id" target="_blank">
    <img src="https://github.com/AsyrafRF/SiZisNur-Proto/blob/6416aaa8d71a077878c70d6b83ed64da6200b2ba/assets/sizisnur-logo-mark.png" width="90" alt="SiZisNur Logo">
  </a>
</p>

<p align="center">
  <em>Platform ZIS untuk masjid dan komunitas perumahan.</em>
</p>

<p align="center">
  <a href="https://github.com/AsyrafRF/SiZisNur-Proto">
    <img src="https://img.shields.io/badge/Project-Prototype-blue" alt="Project Status">
  </a>
  <img src="https://img.shields.io/badge/Development-In%20Progress-orange" alt="Development Status">
  <img src="https://img.shields.io/badge/Platform-Web-green" alt="Platform">
  <img src="https://img.shields.io/badge/Domain-ZIS-purple" alt="ZIS Platform">
  <img src="https://img.shields.io/badge/License-GPL--3.0-blue?logo=gnu&logoColor=white" alt="GNU GPL v3.0">
</p>

# SiZisNur — Prototype Platform Pengelolaan Zakat, Infak & Sedekah

**<kbd>Jenis aplikasi</kbd>**\
Prototype interaktif untuk alur pengelolaan zakat, infak, dan sedekah (ZIS).  

**<kbd>Teknologi</kbd>**\
HTML, CSS, Vanilla JavaScript, SPA client-side dengan History API router, penyimpanan browser `localStorage`, service worker untuk cache shell, dan generator QR lokal.  

**<kbd>Status</kbd>**\
Bahan evaluasi stakeholder. Bukan aplikasi transaksi zakat produksi dan belum boleh dipakai untuk mengelola uang, beras, atau data warga yang sebenarnya.

**<kbd>Istilah antarmuka</kbd>**\
Kata **Lembaga** digunakan untuk organisasi pengelola ZIS yang terdaftar, misalnya masjid atau komunitas. Nama teknis internal seperti `tenantId` dan `db.tenants` tetap dipakai demi kompatibilitas data. Lihat *[docs/GLOSARIUM_TERMINOLOGI.md](/docs/GLOSARIUM_TERMINOLOGI.md)*.

## 1. Konteks dan tujuan pembaruan

SiZisNur adalah aplikasi web <kbd>simulasi (prototype)</kbd> pengelolaan zakat, infak, dan sedekah (ZIS) untuk masjid dan komunitas perumahan yang memudahkan warga menghitung kewajiban, merencanakan pembayaran lewat akun mandiri atau formulir publik, lalu membawa struk QR untuk diverifikasi di meja panitia. Di sisi pengelola, aplikasi ini memisahkan tugas tujuh peran—mulai dari Admin, Muzakki, Operator, Amil, Bendahara, Relawan, hingga Pengurus—untuk mencatat penerimaan uang maupun beras, mencocokkan setoran dan koreksi, menyalurkan bantuan ke penerima yang layak dengan pemindaian QR, memantau ringkasan transparansi lewat Portal Publik, serta mengunduh laporan arsip, _**meski seluruh datanya masih tersimpan sementara di browser sebagai bahan evaluasi sebelum digunakan secara nyata**_.

Project awal merupakan prototype web statis SiZisNur dengan contoh lembaga, dashboard, penerimaan zakat, data Muzakki dan Mustahik, setoran Bendahara, penyaluran, laporan, serta acuan angka workbook 1447H/2026M (Masjid An-Nur VPA & Marbella 2 Batam). Revisi 12–13 November 2026 mengubah pembagian actor menjadi tujuh peran dan menyelaraskan alur dari persiapan data sampai laporan akhir.

Pembaruan ini mempertahankan modul dan angka workbook yang sudah ada, lalu menambahkan alur mandiri Muzakki, transaksi Pending yang diverifikasi Amil, serah terima kas multi-tahap, koreksi terkendali, batch distribusi, panduan tiap role, dukungan, laporan operasional umum, dan evaluasi keputusan yang masih memerlukan persetujuan stakeholder. Revisi 13 November mengembalikan kalkulasi otomatis ke form transaksi Muzakki, Operator, dan Amil serta menambahkan pemisahan kelebihan pembayaran dan konfirmasi sebelum simpan. Revisi 14 November menambahkan aktor **Admin SiZisNur** sebagai pengelola root platform yang terpisah dari tujuh role lembaga, memperluas Portal Publik untuk seluruh lembaga aktif, menambahkan verifikasi QR publik dengan kamera, serta menyediakan **Pengaturan Prototype** untuk ekspor/impor, reset, penghapusan data simulasi, dan pemeriksaan integritas.

## 2. Catatan pembaruan landing page

Riwayat pengembangan tersedia pada halaman khusus [Riwayat Pembaruan](/changelog) yang membaca entri secara langsung dari [`CHANGELOG.md`](/CHANGELOG.md) dan menyajikannya dalam timeline vertikal. Halaman [Segera Hadir](/coming-soon) juga berdiri sebagai dokumen statis terpisah dari renderer SPA.

Landing page V5 mempertahankan komposisi utama dari landing page V3: ilustrasi dashboard di area hero, strip ringkasan, kartu layanan, kartu fitur, diagram langkah, visual tujuh peran, ilustrasi multi-lembaga, CTA, dan footer. Pembaruan 29 November 2026 memisahkan konten Tentang/Kolaborasi dan Kontak menjadi halaman khusus, menempatkan tautan halaman informasi serta Kebijakan Privasi di footer, dan merapikan navbar utama agar responsif dengan active state dan menu mobile. Alur transaksi, autentikasi, dukungan, serta business logic modul operasional tidak diubah oleh pembaruan tampilan ini.

## 3. Tema dan keterbacaan alert

Alert kontekstual dan toast menggunakan token warna terpusat untuk tema terang dan gelap. Warna teks tidak lagi bergantung pada warna teks global halaman, sehingga peringatan berwarna kuning dan pesan kesalahan tetap terbaca saat dark mode aktif. Perbaikan berlaku lintas halaman, termasuk dashboard, formulir, modal, panduan, laporan, dan halaman evaluasi. Preferensi tema tetap dapat diubah melalui tombol **Tema**. Pembaruan 6 Desember 2026 juga menyelaraskan card RW/RT, badge jumlah RT, tombol pengelolaan wilayah pada layar sempit, status tautan akun, serta panel interaktif Formulir Publik dengan token tema yang sama; preview dokumen/QR cetak tetap menggunakan bidang putih.

## 4. Halaman error dan penanganan koneksi

Prototype menyediakan halaman **400, 401, 403, 404, 429, 500, 503**, serta **Offline / No Connection** dengan identitas visual SiZisNur dan dukungan light/dark mode. Halaman dapat dipreview melalui query `?error=400` (ganti kode sesuai kebutuhan) atau dipanggil melalui `window.__SIZISNUR_ERROR_PAGES.show(503)` untuk integrasi penanganan respons di masa depan. Penolakan akses internal tetap memakai aturan role `can()` yang sama; perubahan hanya pada feedback UI.

Project ini belum memiliki backend, sehingga halaman tersebut belum menetapkan status HTTP production. Server/API/hosting nantinya tetap harus mengirim status 400/401/403/404/429/500/503 yang benar, menegakkan autentikasi, RBAC, tenant isolation dan rate limit di server, serta mempertahankan idempotensi transaksi. Detail pemetaan dan batas integrasi ada pada `docs/ERROR_PAGES.md`.

## 5. Paginasi daftar data

Seluruh tabel data yang menggunakan komponen tabel bersama menampilkan maksimal 10 baris per halaman. Aturan ini berlaku pada daftar Mustahik, Muzakki, lembaga yang terhubung pada akun Muzakki, transaksi, rekonsiliasi, jurnal, koreksi, batch, distribusi, notifikasi, audit, laporan, dan tabel di dalam modal. Tabel berisi 10 baris atau kurang tetap ditampilkan tanpa kontrol halaman. Pencarian dan filter bekerja pada keseluruhan hasil, sedangkan CSV/XLSX dan cetak/PDF laporan tidak dibatasi oleh halaman yang sedang terlihat.

## 6. Cara menjalankan

1. Ekstrak ZIP project.
2. Buka `index.html` di browser modern. Untuk cache offline dan izin kamera, jalankan melalui HTTPS atau server lokal.
3. Alternatif server lokal tanpa dependency tambahan:

   ```bash
   python -m http.server 8000
   ```

   Buka `http://localhost:8000/`.
4. Pilih **Masuk / Coba Demo**. Layar awal memisahkan **Login sebagai Muzakki** dan **Login sebagai Panitia**. Pendaftaran Muzakki tersedia dari link di halaman login Muzakki; pendaftaran pada jalur Panitia adalah pengajuan lembaga, bukan pembuatan akun petugas.
5. Untuk melewati simulasi login, buka **Akses Demo Langsung** yang berada pada halaman terpisah. Pilih akun/role yang ingin diuji.
6. Untuk menyiapkan ulang simulasi, masuk sebagai **Admin SiZisNur** (`root@sizisnur.demo`) lalu buka tab **Pengaturan Prototype**. Di sana tersedia ekspor/impor cadangan JSON, reset default ke Dataset Masjid An-Nur, hapus semua data, pilihan Dataset Multi-Lembaga, dan pemeriksaan integritas. Hapus data menyisakan hanya akun Root; reset serta pergantian dataset memerlukan frasa konfirmasi.

Catatan: klaim histori transaksi Walk-in ke akun baru belum diaktifkan. Penautan harus menunggu verifikasi satu kanal kontak yang dipilih (email atau nomor WhatsApp) agar data tidak dapat diambil hanya dengan memasukkan kontak milik orang lain.

Profil lembaga untuk pemilihan Muzakki menampilkan ID publik unik, nama dan logo lembaga, alamat dan wilayah, peta simulasi, serta carousel foto yang dikelola Admin melalui **Profil Lembaga**. Logo lembaga memakai URL gambar karena prototype belum memiliki backend untuk upload file. Petunjuk pengaturan, format URL foto, pola ID, dan batasan peta ada di `docs/PROFIL_LEMBAGA_PETA_GALERI_ID.md`.

Menu **Akun & Keamanan** juga menyediakan foto profil berbasis URL dan penghapusan akun dengan penonaktifan terkontrol. Penghapusan Panitia non-Admin memerlukan persetujuan Admin Lembaga yang sama; catatan transaksi/audit tetap dipertahankan. Batas lokal prototype, dampak per role, dan skenario penggunaan dijelaskan dalam `docs/LOGIN_REGISTER_DAN_AKSES_DEMO.md`.

Navigasi akun Muzakki dipisahkan menjadi tiga halaman: **Dashboard Zakat Saya** untuk ringkasan dan riwayat pribadi, **Layanan Mandiri** untuk profil/keluarga/kalkulator zakat, serta **Rencana Bayar Zakat** untuk memulai perencanaan pembayaran dan memperoleh QR transaksi Pending. Dashboard tidak lagi menampung panel layanan mandiri berbentuk dropdown.

Petunjuk pengaturan dan autentikasi simulasi tersedia pada *[docs/PENGATURAN_PROTOTYPE.md](/docs/PENGATURAN_PROTOTYPE.md)* dan *[docs/LOGIN_REGISTER_DAN_AKSES_DEMO.md](/docs/LOGIN_REGISTER_DAN_AKSES_DEMO.md)*. Keputusan arsitektur WhatsApp Gateway GOWA, kontrak Reverse OTP dua tahap (GET read-only lalu POST Konfirmasi), kebijakan `retry_after` pada respons 200/429, serta jalur notifikasi terdokumentasi pada *[docs/WHATSAPP_GOWA_INTEGRATION.md](/docs/WHATSAPP_GOWA_INTEGRATION.md)*, *[docs/CENTRA_NOTIFIKASI_OTOMATIS.md](/docs/CENTRA_NOTIFIKASI_OTOMATIS.md)*, *[docs/KANAL_PESAN_SIMULASI.md](/docs/KANAL_PESAN_SIMULASI.md)*, dan *[docs/VERIFIKASI_AKUN_SIMULASI.md](/docs/VERIFIKASI_AKUN_SIMULASI.md)*. Petunjuk detail penyatuan form dan format transaksi ada pada *[docs/INPUT_TRANSAKSI_TERPADU.md](/docs/INPUT_TRANSAKSI_TERPADU.md)*. Project dijalankan sebagai aplikasi web dari folder project melalui HTTPS atau server lokal; distribusi HTML satu file tidak lagi disediakan.

## Arsitektur aplikasi dan batas modul

Aplikasi tetap berupa **Modular Monolith** berbasis Vanilla JavaScript dan static hosting. `index.html` adalah composition root yang memuat core, modul domain, adapter presentasi, modul fitur, lalu router. Pemisahan dibuat berdasarkan tanggung jawab, tetapi runtime, penyimpanan lokal, dan siklus hidup aplikasi tetap satu kesatuan agar kompatibel dengan prototype saat ini.

- **Core / infrastructure — `js/app.js`:** inisialisasi database schema V5, state sesi, persistensi `localStorage`, event global, dan facade kompatibilitas `window.__SiZisNurBridge`.
- **Domain wilayah — `js/domains/tenant-territories.js`:** aturan dan migrasi Master Daerah/RW/RT, referensi tenant, pemetaan wilayah penilaian, dan sinkronisasi domisili. Modul menerima core bridge melalui factory dan memperbarui referensi database saat terjadi penggantian database lintas-tab.
- **Domain transaksi — `js/domains/transaction-calculator.js`:** kalkulasi kewajiban, estimasi form, normalisasi input multi-rincian, validasi minimum pembayaran, dan pembagian kelebihan. Formatter/parser, periode, daftar kategori, batas rincian, serta getter kebijakan diinjeksi; domain tidak mengakses DOM atau database. Orkestrasi simpan transaksi tetap pada V5.
- **Presentation adapter — `js/presentation/territory-forms.js`:** markup pilihan wilayah/domisili dan sinkronisasi kontrol form. Modul ini menggunakan layanan domain yang diinjeksi; tidak memiliki database atau aturan bisnis sendiri.
- **Feature/application modules:** autentikasi, validasi identitas, intake publik, portal publik, administrasi platform, pengaturan prototype, kontak/tiket, serta halaman publik dipisahkan ke file fitur masing-masing.
- **Composition/compatibility — `js/revision-v5.js`:** masih menjadi host renderer dan orkestrasi utama V5 untuk banyak alur operasional. Domain wilayah dan kalkulator transaksi telah diekstrak tanpa menggeser urutan migrasi atau mengubah aturan bisnis; ekstraksi domain/fitur V5 yang tersisa dilakukan bertahap agar dependensi legacy dan kontrak UI tidak berubah.

Urutan dependency runtime: `index.html → app.js → tenant-territories domain → transaction-calculator domain → territory-forms adapter → revision-v5 composition`. Domain tidak boleh mengimpor atau memanggil renderer/DOM; adapter presentasi tidak boleh mengubah koleksi database atau menentukan kebijakan. Komunikasi lintas modul yang sudah digunakan aplikasi tetap lewat bridge/factory untuk menjaga kompatibilitas.

Refactor ini tidak mengubah stylesheet, aset visual, struktur tampilan/komponen HTML, route, schema V5, key/format persistensi, role, kalkulasi, maupun aturan transaksi. Service Worker mencache modul domain dan adapter baru serta menggunakan nama cache baru agar browser tidak mempertahankan shell lama. Belum ada klaim benchmark bahwa runtime menjadi lebih cepat; langkah ini mengurangi coupling dan memudahkan pemuatan/maintenance per modul tanpa menambah dependency framework.

## Rute URL dan navigasi client-side

Prototype tetap memakai SPA Vanilla JavaScript yang sudah ada. `js/router.js` hanya menjadi lapisan pemetaan URL ke `state.page`; renderer, autentikasi, pemeriksaan akses per role, serta alur bisnis modul tidak diganti. Perpindahan halaman memakai History API (`pushState` / `replaceState`) sehingga tidak memuat ulang dokumen, sedangkan tombol Back/Forward browser mengembalikan halaman berdasarkan URL.

Rute halaman publik antara lain `/`, `/tentang-kami`, `/kebijakan-privasi`, `/publik`, `/publik/:tenantId`, `/masuk`, `/pesan-demo` (Kanal Pesan Demo), dan `/formulir-publik?portal=:token`. Area kerja menggunakan pola `/app/...`, misalnya `/app/ringkasan`, `/app/penerimaan-verifikasi`, `/app/laporan-statistik`, `/app/profil-lembaga`, `/app/zakat-saya` untuk Muzakki, dan `/app/pemeliharaan` sebagai halaman maintenance bersama. Daftar lengkap dan cara menambah rute ada di `docs/CLIENT_SIDE_ROUTING.md`.

Agar URL dalam dapat dibuka langsung atau dimuat ulang, project menyertakan rewrite SPA untuk Netlify dan Vercel. Hosting statis lain perlu mengarahkan URL rute aplikasi yang tidak menunjuk berkas fisik kembali ke `index.html`. Project ini ditujukan untuk dipublikasikan pada root domain/origin; ketika diuji lokal, jalankan server pada folder project seperti instruksi di atas.

Halaman riwayat pembaruan dan Segera Hadir adalah dokumen statis terpisah di `/changelog/index.html` dan `/coming-soon/index.html`, bukan state halaman SPA. Halaman Coming Soon diakses melalui `/coming-soon`; konfigurasi hosting mengecualikan kedua folder statis dari fallback SPA dan mengarahkan alias `/changelog/index.html`, `/changelog/`, `/coming-soon/index.html`, serta `/coming-soon/` ke URL kanonis masing-masing.

## 7. Pelacakan Shift Amil otomatis

Amil membuka pelayanan melalui tombol **Mulai Shift** pada halaman **Penerimaan & Verifikasi**. Sistem membuat catatan shift dengan waktu mulai dan menghubungkan transaksi pada saat pembayaran disahkan Amil (status `Paid`) melalui `shiftId` yang sudah digunakan pada serah-terima Bendahara. Transaksi Pending/batal tidak dihitung sebagai transaksi yang diterima. Total uang dan beras dihitung dari rincian transaksi serta koreksi yang telah disetujui.

Menu **Pelacakan Shift Amil** tersedia untuk Amil, Admin Lembaga, dan Pengurus. Amil hanya melihat shift miliknya; Admin dan Pengurus dapat melihat seluruh shift di lembaga aktif, memfilter Amil/tanggal/status, mengurutkan waktu/durasi/jumlah transaksi/total penerimaan, membuka rincian transaksi, serta mengunduh CSV atau XLSX sesuai filter. Shift dibuat otomatis lewat tombol mulai yang ada; tidak ada form penjadwalan atau pencatatan shift manual. Logout, pergantian akun, dan keluar dari area akun menutup shift melalui logika aplikasi. Penutupan saat tab/browser ditutup bergantung pada event `pagehide` browser.

Fitur pembagian, penjadwalan, dan pembayaran insentif Amil tidak disediakan pada versi ini. Data lama pada koleksi `schedule` atau arsip workbook, bila ada, dipertahankan hanya agar kompatibilitas dan catatan historis tidak terputus; data tersebut tidak menjadi alur operasional baru.

**Batas penting:** aplikasi masih berupa prototype browser berbasis `localStorage`, tanpa backend. Penutupan saat logout dan pembatasan role berjalan di sisi klien pada browser yang sama; penutupan tab bersifat best-effort dan tidak menjamin lintas perangkat. Produksi harus menerapkan penutupan shift di endpoint logout/server, transaksi dan laporan berbasis database server, serta RBAC dan isolasi tenant server-side. Detail teknis tersedia pada *[docs/IMPLEMENTASI_TRACKING_SHIFT_AMIL.md](/docs/IMPLEMENTASI_TRACKING_SHIFT_AMIL.md)*.

Verifikasi kode: `node tests/amil-shifts.test.cjs` menguji alur shift dan `node tests/rule-config-history.test.cjs` menguji versi tarif per lembaga. Jalankan `npm test` untuk regresi, `npm run check:js` untuk sintaks runtime, atau `npm run verify` untuk rangkaian lengkap (sintaks, batas arsitektur, dan seluruh regresi). Perintah npm memakai Node.js built-in tanpa dependency eksternal; helper DOM mock browser tersedia pada `tests/helpers/dom.cjs`.

## Tarif & konfigurasi perhitungan per Lembaga

Menu **Tarif & Rumus** pada role Admin Lembaga kini menggunakan alur versi kebijakan. Tampilan awal read-only; tekan **Ubah** untuk menyusun perubahan. Tombol **Simpan tarif dan parameter lembaga** tidak langsung menerapkan nilai, tetapi menampilkan modal yang membandingkan nilai saat ini dengan nilai baru. Penerapan baru dilakukan setelah konfirmasi.

Tombol **Riwayat** menampilkan versi tarif/parameter per Lembaga beserta detail dan waktu penerapan. Replikasi hanya memuat nilai lama sebagai rancangan; Admin wajib memperbarui **Sumber/keputusan aturan** dan **SK wilayah terbaru** sebelum mengonfirmasi kebijakan baru. Setiap penyimpanan menambahkan versi append-only dan tidak menimpa catatan sebelumnya. Perubahan dipakai untuk perhitungan berikutnya, bukan untuk menghitung ulang transaksi historis.

Data versi disimpan pada `db.ruleHistory` bersama database `localStorage` prototype. Pada database lama, versi **Snapshot konfigurasi awal** mencatat nilai yang sedang aktif saat menu pertama kali dibuka; riwayat kebijakan yang lebih lama dan tidak pernah disimpan tidak dapat dipulihkan. Versi setelah snapshot ikut dalam ekspor database penuh, tetapi bukan jaminan immutable atau audit server-side.

## 8. Pengaturan Prototype

Aktor Admin SiZisNur memiliki tab **Pengaturan Prototype** untuk mengekspor dan mengimpor cadangan JSON database V5, reset ke seed terbaru (profil, akun, Muzakki, dan Mustahik dipertahankan; workspace operasional dimulai kosong), menghapus semua data simulasi, memeriksa relasi dasar, mengembalikan tema, dan keluar dari sesi root. Reset dan hapus data menggunakan frasa konfirmasi. Hapus semua data akan mengosongkan Mustahik; akun Admin SiZisNur tetap dipertahankan agar konsol root dapat diakses kembali. Lihat *[docs/PENGATURAN_PROTOTYPE.md](/docs/PENGATURAN_PROTOTYPE.md)* untuk format cadangan, batas impor, perlindungan data, dan cara menjalankan.

**Catatan Mustahik:** array Mustahik tidak diubah dalam pembaruan akun contoh dan reset mengambil kembali seed yang dipertahankan. Catatan implementasi workbook pada project menyebut record individual yang ada sebagai data sintetis non-identifying untuk mereproduksi agregat workbook terverifikasi; workbook Excel sumber tidak disertakan di dalam arsip ini.

## 9. Kalkulasi otomatis transaksi zakat

Form transaksi **Muzakki (Layanan Mandiri)**, input konter **Operator/Amil**, dan **Formulir Publik** memakai satu pembangun formulir, mesin kalkulasi, validasi, konfirmasi kelebihan, model rincian transaksi, dan renderer struk yang sama. Satu pembayar dapat menginput maksimal **7 kombinasi rincian** dalam satu nomor transaksi dan satu QR: Zakat Fitrah uang, Zakat Fitrah beras, Zakat Maal, Zakat Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Setiap kombinasi hanya dapat dipilih satu kali; Fitrah dapat muncul dua kali hanya bila medianya berbeda (uang dan beras). Pilihan baris baru menyesuaikan kombinasi yang belum digunakan, dan baris tetap dapat dihapus. Media beras hanya tersedia untuk Zakat Fitrah. Kewajiban yang terhitung wajib dibayar sekurang-kurangnya sesuai estimasi; pembayaran lebih dialihkan menjadi Infak/Sedekah pada media yang sama melalui konfirmasi. Total uang dan beras dihitung terpisah, dan jumlah jiwa Fitrah tetap disinkronkan dengan tanggungan serta ditolak bila jumlah rincian media melebihi target.

| Jenis | Logika estimasi di prototype | Parameter lembaga yang dapat diatur Admin |
|---|---|---|
| Zakat fitrah | Jumlah jiwa × tarif uang per jiwa atau kilogram beras per jiwa | Tarif uang dan beras per jiwa |
| Zakat maal | 2,5% dari agregat harta bersih jika telah mencapai nisab emas dan haul satu tahun untuk harta yang mensyaratkannya | Nisab gram emas, harga emas per gram, kadar zakat |
| Zakat profesi | 2,5% dari penghasilan bulanan bila mencapai nisab bulanan; tersedia opsi akumulasi penghasilan satu tahun bila penghasilan tidak mencapai nisab bulanan | Nisab profesi bulanan (Rupiah) dan kadar zakat |
| Fidyah | Jumlah hari puasa yang ditinggalkan × tarif per hari | Tarif fidyah per hari |
| Kafarat | Jumlah kasus × jumlah porsi berdasarkan jenis kasus (10 untuk sumpah; 60 untuk kasus tertentu setelah tahapan sebelumnya tidak mampu) × biaya makan per orang | Biaya makan per orang; nilai awal 0 agar Admin wajib mengesahkan tarif lembaga |
| Infak/sedekah | Sukarela; tidak diberi nilai kewajiban otomatis | Tidak ada kewajiban minimum |

Nilai tarif fitrah lembaga yang telah tersimpan tetap dipertahankan (misalnya Rp45.000 pada lembaga contoh An-Nur dan Rp50.000 pada lembaga Al-Hikmah); migrasi tidak menimpa keputusan lokal. Nilai awal fidyah mengikuti referensi BAZNAS RI 1447 H/2026 M sebesar Rp65.000/hari, tetapi Admin dapat mengubahnya untuk lembaga. Parameter maal awal menggunakan nisab 85 gram emas dan kadar 2,5%; harga Rp1.078.608,56/gram adalah nilai awal simulasi yang diturunkan dari ambang penghasilan 2026, bukan klaim harga pasar emas terkini. Admin wajib mengganti harga acuan tersebut sesuai sumber harga emas dan keputusan lembaga sebelum hasil maal dipakai untuk transaksi nyata. Nisab profesi bulanan memakai angka BAZNAS 2026 Rp7.640.144 secara terpisah (akumulasi tahunan Rp91.681.728) agar acuan 14 karat untuk pendapatan tidak tercampur dengan harga emas yang dipakai untuk kalkulasi maal. Admin dapat memperbarui kedua parameter tersebut.

**Pembayaran minimum dan kelebihan:** setiap rincian dengan kewajiban terhitung positif wajib dibayar sekurang-kurangnya sesuai estimasi; kurang bayar ditolak sebelum transaksi disimpan. Pembayaran lebih hanya dapat dilanjutkan dengan mengalihkan selisih menjadi Infak/Sedekah pada media yang sama melalui checkbox persetujuan atau dialog konfirmasi. Aturan berlaku untuk Fitrah, Maal, Profesi, Fidyah, dan Kafarat. Tidak tersedia pilihan mempertahankan kelebihan pada kategori asal. Bila hasil kewajiban bernilai nol, sistem tidak menetapkan minimum atau membuat alokasi kelebihan otomatis.

**Wilayah, format nominal, dan bukti:** Pada input identitas Operator/Amil dan Formulir Publik, pilihan **Warga daerah** menampilkan RW dan RT yang bersumber dari Master Wilayah lembaga; pilihan **Non-daerah** menyembunyikan dan tidak menyimpan RW/RT lembaga. Input nominal Rupiah memakai pemisah ribuan titik (contoh `1.250.000`), sedangkan beras memakai koma desimal (contoh `2,5 kg`). Konfirmasi kelebihan memakai dialog bersama di semua jalur. Struk digital, cetak/PDF, gambar PNG, dan thermal 80 mm mengambil renderer transaksi yang sama, menampilkan setiap baris jenis/media, jumlah jiwa/hari/kasus bila relevan, dasar harta untuk Maal/Profesi, serta total uang dan beras. Layout thermal memakai aturan halaman otomatis di bagian head dokumen cetak yang mengikuti ukuran media driver, area konten 74 mm, dan pratinjau roll yang dipusatkan pada jendela khusus; tombol thermal memakai renderer transaksi bersama.

**Atribusi Sumber Input:** seluruh daftar, detail, struk, verifikasi, riwayat, dan laporan transaksi menampilkan `Amil (INISIAL)`, `Konter (INISIAL)`, `Mandiri (INISIAL)`, atau `Publik (INISIAL)` sesuai kanal pencatatan dan nama pelakunya. Inisial mengambil huruf awal setiap bagian nama. Metadata `sourceLabel` terpisah dari enum teknis `source`; enum yang dipakai business logic tidak diubah. Transaksi lama yang tidak memiliki informasi asal/pelaku memadai ditandai `Sumber lama (—)` agar identitas pencatat tidak ditebak.

### Tanggungan keluarga pada identitas Muzakki — keputusan stakeholder 3 Desember 2026

Input identitas Muzakki per Lembaga pada **Data Muzakki/registrasi konter**, **Input Transaksi Konter** untuk identitas baru, dan **Formulir Publik** menyediakan **Tanggungan keluarga (opsional)**. Pengisi dapat mencatat nama lengkap + hubungan setiap anggota, atau memilih **jumlah saja** tanpa menyimpan nama untuk menjaga privasi. Data tersimpan pada `persons[].familyDependents` dan ringkasannya tampil pada direktori identitas Muzakki.

Jumlah yang disimpan menjadi target total jiwa Zakat Fitrah pada transaksi. Untuk transaksi yang memisahkan Fitrah uang dan beras, jumlah jiwa disinkronkan sebagai total lintas semua baris Fitrah, bukan disalin penuh ke tiap baris. Rincian media Fitrah yang melebihi target jiwa ditolak. Bila tanggungan tidak diisi, transaksi menggunakan nilai awal 1 jiwa tanpa membuat data keluarga pada identitas.

**Akun Muzakki mandiri dikecualikan dari form tambahan ini.** Registrasi akun global tetap hanya meminta data akun; pengguna mengelola keluarga dari **Layanan Mandiri → Data keluarga tanggungan**. Jumlah dari menu tersebut menjadi nilai awal transaksi mandiri dan datanya dicerminkan ke person pada seluruh membership lembaga akun tersebut. Keputusan fungsional ini telah disahkan stakeholder; aspek privasi, retensi, hak akses dan pengamanan produksi tetap perlu ditetapkan sebelum go-live. Lihat `*[docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md](/docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md)*.

Kafarat tidak dipatok dengan satu nominal universal: kalkulasi bergantung pada jenis kasus dan tahapan yang relevan. Untuk kafarat sumpah, opsi memberi makan 10 orang dapat dihitung. Untuk kasus yang bertahap (misalnya hubungan suami-istri pada siang Ramadan atau zihar), sistem tidak menghitung opsi makan 60 orang kecuali pengguna secara eksplisit mengonfirmasi bahwa tahapan sebelumnya tidak mampu ditunaikan. Jika Admin belum mengatur biaya makan per orang, UI menampilkan peringatan dan tidak menghitung nominal otomatis. Semua hasil adalah estimasi bantu; penetapan kewajiban, haul, komponen harta, kasus kafarat dan tarif lokal tetap perlu disahkan oleh otoritas syariah/BAZNAS yang berwenang. Kalkulasi maal saat ini menggunakan satu nilai harta bersih agregat, bukan kalkulator lengkap untuk seluruh objek zakat (misalnya pertanian, peternakan, atau ragam usaha).

Rujukan resmi yang digunakan untuk nilai awal: [BAZNAS RI — zakat fitrah dan fidyah 1447 H/2026 M](https://baznas.go.id/news-show/Ramadan_2026,_BAZNAS_RI_Tetapkan_Zakat_Fitrah_Rp50_Ribu/3708), [nisab dan kadar zakat penghasilan 2026](https://www.baznas.go.id/zakatpenghasilan), [kalkulator zakat BAZNAS](https://baznas.go.id/kalkulatorzakat), dan [penjelasan kafarat BAZNAS](https://baznas.go.id/artikel-show/Mengenal-Arti-Kafarat/232). Tarif tetap dapat disesuaikan Admin lembaga sesuai ketetapan wilayah.

## 10. Matriks actor dan tanggung jawab

| Actor | Fokus | Kewenangan prototype |
|---|---|---|
| **Admin** | Sistem dan master data | Mengelola akun dan role, profil lembaga, tarif, periode, pengaturan, Data Muzakki (termasuk tanggungan keluarga opsional bernama/jumlah saja), serta input dan verifikasi kelayakan Mustahik. Dapat membaca seluruh transaksi dari semua sumber pada lembaga aktif melalui halaman Penerimaan & Verifikasi (read-only), tanpa input atau pengesahan transaksi. Tidak dapat mengedit atau menghapus transaksi yang sudah diverifikasi. |
| **Muzakki** | Self-service | Registrasi akun demo global dengan nama lengkap, nomor WhatsApp, email, dan alamat tanpa form tanggungan. Setelah login, pilih satu atau beberapa Lembaga; kelola profil, wilayah, Data keluarga tanggungan, kalkulator, transaksi, QR, riwayat, dan bukti dari menu layanan mandiri. |
| **Operator** | Walk-in front-office | Input identitas dan transaksi konter berstatus `Pending`; input identitas menyediakan tanggungan keluarga opsional (nama + hubungan atau jumlah saja) yang disinkronkan ke total jiwa Fitrah. Menerbitkan struk QR dan mengarahkan Muzakki ke Amil; tidak dapat menerima atau mengesahkan pembayaran. |
| **Amil** | Kasir, akad, verifikasi shift | Buka/tutup shift, scan QR, periksa rincian transaksi, pandu akad, konfirmasi penerimaan uang/beras, sahkan pembayaran, dan terbitkan BSZ. Amil dapat memakai fungsi input Operator bila tidak tersedia petugas Operator terpisah, termasuk pendataan tanggungan opsional. |
| **Bendahara** | Kas, rekonsiliasi dan distribusi | Menerima berita acara dari shift yang ditutup, memeriksa uang dan beras fisik, rekonsiliasi rekening, meninjau koreksi, membentuk jurnal, menyiapkan alokasi dan batch Relawan. |
| **Relawan** | Distribusi lapangan | Tampilan mobile-first, pilih batch tugas, scan QR Mustahik atau cari kode, lalu catat penerimaan satu kali untuk penerima yang ditugaskan. |
| **Pengurus** | Oversight | Membaca seluruh transaksi dari semua sumber pada lembaga aktif, laporan dan data operasional, memantau arus kas, berita acara dan audit, serta menyetujui atau menolak program penyaluran. Pada halaman transaksi, aksesnya read-only. Persetujuan program adalah satu-satunya tindakan operasional yang diberikan selain akses baca. |

### Cakupan data transaksi berdasarkan actor

Pembacaan daftar transaksi dan rincian transaksi menggunakan identitas actor pada record, bukan sekadar nama sumber yang tampil:

- **Admin dan Pengurus:** seluruh transaksi dari semua sumber di lembaga aktif, dalam mode baca saja.
- **Operator:** hanya transaksi yang dicatat oleh akun tersebut (`recordedBy` atau `operatorId`). Persetujuan Amil atas transaksi Operator tidak memindahkan kepemilikan input.
- **Amil:** gabungan transaksi yang dicatat sendiri dan transaksi yang disahkan/ditangani sendiri (`handledBy`, `verifiedBy`, atau atribut persetujuan terkait). QR transaksi Pending dari sumber lain tetap dapat dipindai secara eksplisit; transaksi baru masuk ke daftar Amil setelah pengesahan tersimpan.
- **Bendahara:** rincian transaksi yang terkait dengan berita acara setoran yang dibuat atau ditangani akun Bendahara tersebut. Antrean shift tertutup yang belum memiliki berita acara tetap bersifat lintas Amil agar Bendahara dapat mengambil tugas serah-terima. Saldo dan agregat jurnal yang menjadi dasar alokasi tetap merupakan ringkasan keuangan lembaga, bukan daftar transaksi pihak lain.
- **Relawan:** hanya batch dan distribusi yang ditugaskan/dikerjakan oleh akun tersebut. Data transaksi baru dapat ditautkan ke Relawan bila ada relasi eksplisit `transactionId`/`transactionIds` pada batch atau distribusi; prototype tidak membuat relasi transaksi–penyaluran secara asumtif.

`sourceLabel` tetap ditampilkan sebagai informasi sumber (misalnya Amil, Konter, Mandiri, atau Publik), tetapi penyaringan memakai ID pengguna agar inisial/nama yang sama tidak mencampur akun. Record historis yang tidak memiliki ID pencatat/pengesah yang dapat diverifikasi tidak ditebak dari teks label; record tersebut tetap dapat ditinjau Admin/Pengurus sampai atribusinya dibenahi secara sah. Struk, ekspor dan detail yang dibuka dari daftar mengikuti aturan akses yang sama.

**Admin SiZisNur (root/platform) bukan role kedelapan lembaga dan tidak tergabung dalam `db.users`.** Akunnya disimpan dalam koleksi terpisah `db.platformAdmins`, memiliki `scope: platform`, dan tidak mempunyai `tenantId`. Konsol root mengelola registrasi dan status lembaga, tinjauan pengajuan lembaga, metadata lembaga, status akun pengguna lintas lembaga, pengaturan global, pengumuman, mode pemeliharaan, serta audit platform. Admin lembaga tetap bertanggung jawab atas tarif zakat, periode, data Muzakki/Mustahik, transaksi, dan kas lembaganya.

Pengaturan akses pada prototype berlaku di lapisan UI JavaScript. Itu bukan pengganti otorisasi server. Pemisahan tugas harus ditegakkan lagi pada API dan basis data saat pengembangan backend.

### Akun demo root platform

- **Nama/role:** Admin SiZisNur
- **Email demo:** `root@sizisnur.demo`
- **ID internal:** `PA-SIZISNUR-ROOT`
- **Cara masuk:** pilih tile **Admin SiZisNur** pada halaman **Akses Demo Langsung**. Akun root tidak diterima pada jalur Login Panitia.
- **Konsol:** Ringkasan, Lembaga Terdaftar, Pengajuan Lembaga, Akun Pengguna Lembaga, **Tiket Bantuan**, Pengaturan Sistem Root, Audit Platform, dan Profil Akun Root.

Admin SiZisNur dapat membuat lembaga beserta akun Admin awal dan aturan/periode draf, mengaktifkan/menangguhkan lembaga, meninjau pengajuan publik, mengubah metadata lembaga, mengaktifkan/nonaktifkan akun lembaga, serta menangani **Tiket Bantuan** lintas lembaga. Tiket menyimpan asal Lembaga dan identitas pelapor; root dapat membalas langsung dan mengubah status, sedangkan pengguna Lembaga dapat membaca jawaban serta membalas kembali. Lembaga yang ditangguhkan tetap diblokir oleh status lembaga; ketika mode pemeliharaan aktif, Panitia dan Muzakki dengan konteks Lembaga diarahkan ke halaman SPA `/app/pemeliharaan`, sedangkan landing page, halaman publik, dan konsol root tetap dapat diakses. Pengajuan publik yang masuk tetap berstatus **menunggu** sampai ditinjau dari konsol root.

Catatan review alur sistem dan keputusan desain tiket support tersedia pada [`docs/REVIEW_ALUR_DAN_TIKET_SUPPORT_2026-11-25.md`](docs/REVIEW_ALUR_DAN_TIKET_SUPPORT_2026-11-25.md).

## 11. Alur end-to-end yang diimplementasikan

### A. Persiapan

Admin menyiapkan periode, tarif, parameter, identitas lembaga, dan data Mustahik. Form Mustahik mempertahankan rumus penilaian pada workbook dan tidak mengubah otomatis anomali sumber.

### B. Penghimpunan

Pada jalur mandiri, Muzakki membuat akun lebih dahulu dengan nama lengkap, alamat, dan minimal salah satu kontak aktif yang valid (email atau nomor WhatsApp); kontak kedua opsional. Jika keduanya diisi, pengguna memilih satu kanal untuk setiap proses verifikasi. Email memakai kode OTP enam digit dalam pop-up pesan sementara dengan tombol salin satu klik dan waktu tampil 20 detik. WhatsApp memakai pola Reverse OTP: kode muncul pada halaman verifikasi dan pengguna mengirim kode melalui chat dari nomor yang sama; pada prototype, interaksi berjalan melalui Kanal Pesan Demo. Nomor untuk verifikasi harus terdaftar di WhatsApp; SMS tidak didukung. Pendaftaran awal tidak memilih lembaga atau mengisi tanggungan. Setelah login, ia memilih lembaga dari menu Layanan Mandiri; sistem baru membuat data Muzakki dan membership lembaga setelah tahap tersebut selesai. Data keluarga dikelola melalui menu **Data keluarga tanggungan** dan dicerminkan ke person pada membership lembaga yang terhubung. Pada jalur konter dan publik, tanggungan dapat diisi langsung secara opsional pada form identitas melalui nama + hubungan atau jumlah saja. Jumlah tersimpan menjadi acuan total jiwa Fitrah pada transaksi.

Selanjutnya Muzakki mandiri atau Operator konter dapat membuat transaksi dengan status `Pending`. Keduanya mendapat QR dan struk rencana. Akun Muzakki dapat terhubung ke banyak lembaga, tetapi hanya satu transaksi aktif per lembaga pada satu periode. Setiap token mengandung lembaga asal dan hanya dapat diperiksa pada lembaga tersebut.

Amil wajib membuka shift. Setelah scan QR, layar verifikasi menampilkan identitas Muzakki, rincian uang/beras, identitas Amil, dan pengingat akad. Amil baru dapat mengesahkan setelah mengonfirmasi penerimaan fisik dan akad. Struk dapat diunduh sebagai PNG, dicetak atau disimpan sebagai PDF melalui browser, dan dicetak dengan layout thermal 80 mm.

QR `Pending` berlaku maksimal 2 jam sejak transaksi dibuat atau sampai periode ditutup, mana yang lebih dahulu. Muzakki wajib membawa atau menunjukkan QR ke meja Amil agar rincian, akad, dan pembayaran diverifikasi sebelum tenggat. Setelah batas lewat, QR tidak berlaku dan rencana baru perlu dibuat. Email dan WhatsApp dicatat sebagai kanal simulasi, bukan pengiriman eksternal aktif.

### C. Rekonsiliasi Bendahara

Bendahara hanya dapat membuat berita acara dari transaksi pada shift Amil yang sudah ditutup. Tahap pertama mencocokkan uang dan beras fisik. Tahap kedua mencocokkan mutasi rekening atau catatan saldo logistik. Selisih harus disertai catatan dan diselesaikan sebelum dana dihitung sebagai saldo rekonsiliasi untuk alokasi fleksibel.

Koreksi tidak menimpa transaksi sumber. Amil/Operator mengusulkan **nominal tujuan per kategori dan media** (uang; beras hanya untuk Zakat Fitrah) beserta alasan. Total seluruh kategori wajib sama dengan total efektif transaksi. Bendahara memeriksa delta tiap kategori sebelum menyetujui/menolak; satu transaksi hanya boleh memiliki satu permintaan yang masih menunggu dan pemohon dapat menarik permintaan miliknya sebelum diputuskan. Persetujuan memperbarui nominal harapan berita acara, mempertahankan bukti kas/rekening lama, dan mencatat delta kategori secara terpisah. Jurnal dasar tetap dipisahkan dari jurnal delta agregat agar tidak terduplikasi, sedangkan **buku sumber dana per kategori** menghitung penerimaan dari transaksi yang setoran Bendaharanya berstatus `terverifikasi`. Enam kategori (Fitrah, Maal, Profesi, Fidyah, Kafarat, Infak/Sedekah) tetap memiliki saldo masing-masing; hanya Fitrah (pada Ramadhan), Fidyah, dan Kafarat yang menjadi sumber alokasi internal sesuai kebijakan asnaf. Koreksi yang mengurangi kategori menahan alokasi aktif yang terdampak sampai diverifikasi Bendahara dan ditinjau Pengurus dari akun berbeda, dengan saldo kategori yang cukup. Koreksi historis total-only tidak ditebak: harus dipetakan Bendahara atau saldo alokasi ditahan. Detail status, migrasi, aturan, dan skenario uji ada pada [`docs/KOREKSI_TERKENDALI_DAN_REKONSILIASI.md`](docs/KOREKSI_TERKENDALI_DAN_REKONSILIASI.md) serta [`docs/KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md`](docs/KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md).

### D. Persetujuan dan distribusi

Bendahara menyiapkan alokasi dari saldo yang sudah direkonsiliasi, atau dari perhitungan Tahap 1 dan Tahap 2 workbook. Draf diajukan kepada Pengurus untuk disetujui atau ditolak. Alokasi yang disetujui dapat dibagi menjadi batch pertama, kedua, dan seterusnya. Bendahara menetapkan Relawan dan daftar penerima. Relawan hanya dapat mengonfirmasi penerima dalam batch yang ditugaskan.

### E. Pelaporan dan audit

Dashboard menyediakan grafik penerimaan per kategori dengan filter media Uang/Beras dan status Diterima (disahkan Amil), Terverifikasi (rekonsiliasi Bendahara), serta Tersalurkan, disertai ringkasan uang/beras. Halaman Jurnal dan Laporan Keuangan juga menyajikan buku sumber dana per kategori untuk seluruh enam jenis penerimaan dari setoran terverifikasi; saldo Maal, Profesi, dan Infak/Sedekah tetap terpisah meski penyalurannya di luar alokasi internal. Laporan dapat difilter menurut periode dan jenis laporan serta diekspor ke CSV, XLSX, atau PDF melalui fungsi cetak browser. Laporan operasional umum dapat diekspor ke CSV, XLSX, atau PDF untuk pemeriksaan internal lembaga. Log audit demo memakai rantai hash SHA-256 untuk membantu mendeteksi perubahan yang tidak konsisten. Periode yang sudah berstatus `arsip` juga menyediakan **Unduh arsip XLSX** dari menu Periode Zakat Admin Lembaga. Workbook berisi koleksi yang terhubung melalui `periodId`, relasi shift/koreksi/jurnal/antrean sinkronisasi yang eksplisit, rincian transaksi/alokasi/setoran, riwayat aturan (baseline terakhir sebelum periode dan perubahan selama periode), serta identitas referensi dalam tenant yang sama. Log audit dan notifikasi identitas disaring menurut rentang tanggal periode. Proses unduh tidak mengubah data. File merupakan ekspor penyimpanan lokal prototype, bukan backup cloud atau laporan yang telah diaudit.

## 12. Modul tambahan

- **Master wilayah per lembaga:** setiap lembaga memiliki satu Daerah induk dan hierarki RW → RT yang dikelola Admin pada menu Profil Lembaga. Dataset default hanya memuat Masjid An-Nur / Perumahan VPA - Marbella 2, RW 10 dengan RT 01–06. Preset Multi-Lembaga juga memuat Masjid Al-Hikmah / Kompleks Buana Citra, RW 1 (RT 01–10) dan RW 2 (RT 01–05). Tenant baru mendapat Daerah induk otomatis; Admin-nya mengatur RW/RT sendiri. Formulir identitas Muzakki dan Mustahik menggunakan pilihan Warga daerah atau Non-daerah; warga memilih RW dan RT dari master, bukan mengetik bebas. Status domisili dan ID Daerah/RW/RT disimpan pada identitas per lembaga dan dapat direkap pada menu Muzakki serta Laporan.
- **Preset dataset prototype:** Dataset Masjid An-Nur adalah default dengan profil lembaga, akun lembaga, Muzakki, 129 Mustahik sintetis, tarif/aturan, master wilayah, dan acuan workbook 1447H; workspace operasionalnya kosong. Dataset Multi-Lembaga memuat profil An-Nur dan Al-Hikmah beserta akun dan data induk yang tersedia, tanpa pengajuan contoh atau data workspace. Kedua preset tidak memiliki periode aktif/draf, transaksi, setoran, alokasi, maupun penyaluran bawaan. Buat periode melalui menu Periode Zakat sebelum memulai transaksi atau menerbitkan tautan publik. Hapus semua data menyisakan hanya akun Admin SiZisNur (Root), tanpa membuat ulang akun tenant yatim pada reload. Jika belum ada lembaga, halaman Muzakki menjelaskan kondisi tersebut; aplikasi dan Master Wilayah tetap tersedia untuk lembaga baru. Hak akses menu mengikuti matriks role V5.
- **Modul Input Transaksi Terpadu:** satu komponen input, kalkulasi, validasi, pengalihan kelebihan, dan struk digunakan oleh Operator/Amil, Muzakki, serta Formulir Publik. Maksimal 7 kombinasi rincian unik per pembayar (Fitrah uang/beras dihitung sebagai dua pilihan), pembayaran di bawah kewajiban ditolak, dan kelebihan kewajiban terhitung dialihkan menjadi Infak/Sedekah. Total uang/beras terpisah, sinkronisasi jiwa Fitrah tetap mengikuti tanggungan, dan baris dapat dihapus. Lihat [`docs/INPUT_TRANSAKSI_TERPADU.md`](/docs/INPUT_TRANSAKSI_TERPADU.md) dan [`docs/KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md`](/docs/KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md).
- **Portal Zakat Publik & Pendataan Mandiri (evaluasi simulasi):** Admin, Amil, dan Operator dapat menerbitkan tautan/QR per lembaga dan periode, membagikan tautan melalui WhatsApp, serta mencetak banner. Warga dapat mengisi identitas dan rencana zakat tanpa akun; email OTP dan WhatsApp Reverse OTP masih disimulasikan browser, pencarian transaksi dibatasi tenant/periode, dan transaksi Pending wajib diverifikasi di meja Amil maksimal 2 jam sejak dibuat (atau sampai periode ditutup, mana yang lebih dahulu). QR kedaluwarsa tidak dapat digunakan dan rencana transaksi perlu dibuat ulang. Transaksi Pending juga dapat dibuka buktinya dan dibatalkan bila belum diproses. Fitur ini berjalan pada localStorage satu browser, belum mengirim WhatsApp melalui GOWA atau menyinkronkan perangkat. Jangan gunakan data nyata; lihat [`docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md`](/docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md) untuk alur, batas simulasi, dan checklist keamanan produksi.
- **Kanal Pesan Demo (evaluasi):** halaman `/pesan-demo` dapat dibuka dari Login → Akses Demo Langsung. Email dan WhatsApp menampilkan pesan sistem sesuai kontak penerima yang memiliki job/challenge; Email OTP dapat dimasukkan dan WhatsApp Reverse OTP dikirim dari kontak simulasi untuk diproses oleh state machine yang sama, dan balasan pengguna tersimpan pada record simulasi yang terlihat di Notifikasi Admin. Inbox ini tidak mengirim provider sungguhan atau mengubah status delivery; pop-up Email OTP dan kanal chat Reverse OTP tetap terhubung ke proses asal. Lihat [`docs/KANAL_PESAN_SIMULASI.md`](docs/KANAL_PESAN_SIMULASI.md).
- **Autentikasi dan keamanan akun (simulasi):** login Muzakki/Panitia tetap terpisah. Setiap proses memilih tepat satu kanal email atau WhatsApp; bila dua kontak tersedia, modal pilihan tampil sebelum challenge dibuat. Email memakai OTP enam digit di pop-up pesan sementara yang menyediakan salin satu klik dan tertutup otomatis setelah 20 detik; WhatsApp memakai Reverse OTP user-initiated: kode ditampilkan di halaman dan dikirim pengguna lewat chat. Prototype memvalidasi kontak lokal; produksi wajib memvalidasi sender metadata pada webhook GOWA. TTL challenge 5 menit, maksimal 5 percobaan, maksimal 3 kali kirim ulang; cooldown WA mengikuti `retry_after` backend. Google, Facebook, dan Microsoft memakai simulasi persetujuan OAuth2 PocketBase tanpa koneksi/provider/token sungguhan. Nomor verifikasi wajib terdaftar WhatsApp; SMS tidak didukung. Lihat [`docs/LOGIN_REGISTER_DAN_AKSES_DEMO.md`](/docs/LOGIN_REGISTER_DAN_AKSES_DEMO.md), [`docs/VERIFIKASI_AKUN_SIMULASI.md`](/docs/VERIFIKASI_AKUN_SIMULASI.md), dan [`docs/VALIDASI_IDENTITAS_DAN_AKUN_KEAMANAN.md`](/docs/VALIDASI_IDENTITAS_DAN_AKUN_KEAMANAN.md).
- **Panduan role:** halaman Panduan & Bantuan menampilkan langkah dan diagram alur sesuai peran. Amil juga memiliki halaman ketentuan, dalil, niat, doa, dan pengingat akad.
- **Support & feedback:** laporan bantuan, saran, bug, dan dugaan masalah keamanan tersimpan di database browser lokal. Pengiriman ke sistem monitoring eksternal memerlukan endpoint.
- **Offline-first prototype:** service worker menyimpan shell aplikasi. Perubahan data masuk antrean sinkronisasi lokal. Pengiriman baru dicoba jika `window.SIZISNUR_API_BASE` disediakan. Tanpa backend yang sesuai, tidak ada sinkronisasi cloud.
- **Validasi identitas per Lembaga:** nama sama/mirip pada Muzakki, Mustahik, Panitia dan Formulir Publik memunculkan konfirmasi orang yang sama/berbeda dengan detail kontak/alamat tersamarkan. Jika orang berbeda, nama panggilan harus unik hanya untuk kombinasi nama lengkap yang sama di tenant itu; nama panggilan boleh dipakai ulang oleh nama lengkap lain. Akun Muzakki global baru diperiksa saat join tenant. Perubahan person yang berpotensi merge record dihentikan demi menjaga relasi transaksi/kartu. Lihat *[`docs/VALIDASI_IDENTITAS_DAN_AKUN_KEAMANAN.md`](/docs/VALIDASI_IDENTITAS_DAN_AKUN_KEAMANAN.md)* untuk alur dan batasnya.
- **Produksi Portal Publik:** sebelum layanan digunakan warga sungguhan, backend harus menyediakan token Reverse OTP ter-hash, tenant isolation, provider email dan GOWA WhatsApp API Gateway, POST konfirmasi one-time, cooldown/rate-limit/anti-bot, pencocokan identitas yang aman, transaksi atomik/idempotent, otorisasi state machine pembatalan, QR bertanda tangan, enkripsi, audit server, retensi privasi, monitoring, backup, dan penetration test. Checklist lengkap ada pada [`docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md`](/docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md); jangan menganggap prototype sudah memenuhi kontrol tersebut.
- **Ruang evaluasi prototype:** menginventarisasi aturan bisnis, kebijakan keuangan, syariah, integrasi dan keamanan yang belum disepakati.

## 13. Batasan dan keamanan yang wajib dipahami

1. Belum ada backend produksi, PostgreSQL, provider email aktif, GOWA gateway server-side, webhook Reverse OTP/notifikasi, OAuth2 PocketBase aktif, MFA, rate limit server-side, anti-enumeration, otorisasi server-side, enkripsi data-at-rest, backup terjadwal, atau isolasi lembaga tingkat server. Prototype memiliki login email/password, hash PBKDF2 browser, simulasi OTP email, dan simulasi Reverse OTP WhatsApp; challenge/status lokal bukan bukti kepemilikan kontak. Tidak ada SMS OTP dan kode tidak dikirim ke provider. Simulasi Google/Facebook/Microsoft hanya meniru persetujuan OAuth2 PocketBase di sisi klien. Kredensial serta sesi dapat dimodifikasi pemilik perangkat. Ini bukan autentikasi produksi atau batas keamanan yang dapat dipercaya. Jangan mempublikasikan build demo dengan data nyata. Sebelum produksi, autentikasi root harus memakai kredensial terpisah, MFA wajib, otorisasi backend khusus platform, pembatasan jaringan/perangkat sesuai risiko, rate limit, pencatatan audit server append-only, serta proses pemulihan akun yang diawasi. Jangan masukkan NIK, nomor rekening, alamat rumah nyata, data keluarga nyata, atau transaksi aktual.
2. `localStorage` dapat dibaca dan diubah oleh pengguna perangkat. Hash audit SHA-256 pada browser bukan bukti immutable, bukan tanda tangan digital, dan bukan pengganti audit server append-only.
3. Master wilayah administratif menggunakan relasi `areas` → `rws` → `rts`; identitas menyimpan `domicileStatus`, `areaId`, `rwId`, dan `rtId`, sedangkan snapshot keanggotaan lembaga menyimpan atribut domisili lembaga yang sama. Validasi relasi dijalankan di sisi aplikasi prototype, tetapi API produksi tetap wajib memverifikasi kepemilikan lembaga dan parent-child di server. Antrean sinkronisasi hanya menyiapkan event dan record untuk endpoint yang belum disediakan. API produksi harus mengautentikasi pengguna, memeriksa lembaga di server, menggunakan HTTPS, menerapkan idempotensi, validasi skema, penanganan konflik, dan mengembalikan `acknowledgedEventIds` sebelum event terkait dihapus dari antrean.
4. Cache service worker hanya mencakup application shell. Offline belum menjamin semua proses kamera, data lintas perangkat, autentikasi, atau penyelesaian konflik. Operasi keuangan offline untuk rilis memerlukan desain transaksi lokal, enkripsi, idempotency key, kontrol perangkat, dan uji pemulihan.
5. Kamera QR memerlukan HTTPS dan izin perangkat yang kompatibel. Input token manual tetap tersedia sebagai fallback. Cetak PDF memakai dialog print browser dan bukan berkas PDF yang dihasilkan oleh server.
6. Notifikasi email/WhatsApp tidak benar-benar terkirim. Integrasi eksternal belum tersedia karena backend dan endpoint layanan belum disediakan.
7. Jurnal, neraca dan laporan perubahan dana merupakan model simulasi. Bagan akun, pemisahan dana zakat/infak/sedekah/fidyah/kafarat, pengakuan persediaan beras, pajak/biaya, dan standar pelaporan harus ditetapkan bersama Bendahara, Pengurus, penasihat akuntansi, pihak berwenang, serta auditor.
8. Tarif zakat, nisab, lafaz akad, doa, formula distribusi, dan kebijakan mustahik perlu disahkan oleh pihak berwenang dan pembimbing agama. Teks akad hanya pengingat UI dan tidak mengesahkan ibadah. Atribut Daerah/RW/RT administratif pada identitas Mustahik tetap terpisah dari `mustahik.region` (kolom H wilayah penilaian survei). Namun, opsi H kini bersumber dari Master Daerah/RW/RT tenant aktif dan disimpan sebagai ID wilayah: kosong = 0, Non-[Daerah] tenant = 50, dan [Daerah] + RT tenant = 100. Perubahan ini tidak otomatis mengubah domisili administratif warga.
9. Revisi ini bukan audit hukum. Sebelum rilis, lakukan kajian atas UU 23/2011 tentang Pengelolaan Zakat, PP 14/2014, UU 27/2022 tentang Pelindungan Data Pribadi, peraturan turunannya, kebijakan pengelolaan zakat yang berlaku, dan ketentuan daerah yang relevan. Konsultasikan dengan penasihat hukum dan pihak berwenang.

## 14. Rujukan kebutuhan dan keputusan yang belum selesai

Lihat *[`docs/VALIDASI_IDENTITAS_DAN_AKUN_KEAMANAN.md`](/docs/VALIDASI_IDENTITAS_DAN_AKUN_KEAMANAN.md)* untuk aturan pencocokan identitas, pengelolaan akun, dan batas OAuth; *[`docs/CAKUPAN_FITUR.md`](/docs/CAKUPAN_FITUR.md)* untuk pemetaan fitur, *[`docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md`](/docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md)* untuk keputusan dan implementasi tanggungan keluarga, *[`docs/INPUT_TRANSAKSI_TERPADU.md`](/docs/INPUT_TRANSAKSI_TERPADU.md)* untuk detail identitas dan kalkulator, *[`docs/SKENARIO_UAT.md`](/docs/SKENARIO_UAT.md)* untuk langkah verifikasi, *[`docs/QA_HASIL_PENGUJIAN.md`](/docs/QA_HASIL_PENGUJIAN.md)* untuk hasil tes, *[`docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md`](/docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md)* untuk Portal Zakat Publik dan standar keamanan produksi, *[`docs/IMPLEMENTASI_WORKBOOK_1447H.md`](/docs/IMPLEMENTASI_WORKBOOK_1447H.md)* untuk rumus dan angka workbook, dan menu **Evaluasi Prototype** untuk daftar pertanyaan yang masih memerlukan keputusan stakeholder.

Kebijakan prototype saat ini menetapkan batas verifikasi transaksi Pending maksimal 2 jam sejak transaksi dibuat atau sampai periode ditutup, mana yang lebih dahulu. Keputusan stakeholder tentang satu transaksi berisi maksimal tujuh kombinasi rincian unik dan perlakuan pembayaran kurang/lebih telah diterapkan serta dicatat pada *[`docs/KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md`](/docs/KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md)*. Keputusan lain yang masih perlu ditetapkan antara lain dasar prioritas Mustahik, formula alokasi fleksibel, saldo agregat workbook Tahap 2, format notifikasi email/WhatsApp dan kebutuhan integrasi eksternal.

## 15. Build dan pengujian

```bash
npm run check:js
npm run check:architecture
npm test
npm run verify
node tests/error-pages.test.cjs
node --test tests/*.test.cjs
node tests/workbook-rules.test.cjs
node tests/dataset-role-reset.test.cjs
node tests/prototype-settings.test.cjs
node tests/authentication.test.cjs
node tests/role-guides.test.cjs
node tests/dark-alerts.test.cjs
node tests/dark-ui-theme.test.cjs
node tests/pagination.test.cjs
node tests/tenant-territories.test.cjs
node tests/transaction-calculator.test.cjs
node tests/transaction-actor-scope.test.cjs
node tests/platform-admin.test.cjs
node tests/muzakki-dashboard.test.cjs
node tests/muzakki-registration.test.cjs
node tests/dashboard-analytics.test.cjs
node tests/dashboard-status.test.cjs
node tests/public-portal.test.cjs
node tests/public-intake.test.cjs
```

Pengujian otomatis memeriksa aturan workbook 1447H, komposisi dataset Mustahik sintetis, prioritas skor Fakir/Miskin atas jalur Asnaf Q, validasi nominal terhadap kategori penghasilan, sinkronisasi domisili dari kolom H, preset Dataset Masjid An-Nur dan Multi-Lembaga, hapus semua data yang hanya menyisakan Root, larangan pembuatan ulang akun tenant yatim, alert Muzakki saat belum ada lembaga, master Daerah/RW/RT untuk tenant baru, matriks menu seluruh role, autentikasi simulasi, hash audit, alokasi, validasi relasi lintas lembaga, serta kontras warna alert/toast dan komponen UI global pada light dan dark mode. Tes `error-pages.test.cjs` memeriksa seluruh halaman error dan integrasi status koneksi. Tes tersebut bukan pengganti pengujian browser multi-perangkat, penetration test, uji aksesibilitas, uji beban, maupun UAT resmi bersama stakeholder.

## Tentang, kontak, dan tiket situs publik

Konten Tentang & Hubungi Kami serta Kebijakan Privasi tersedia sebagai halaman terpisah dari landing page dan dapat dibuka melalui tautan pada footer. Navbar utama landing page hanya menampilkan navigasi fitur/produk; pada perangkat mobile, navigasi berubah menjadi menu dropdown responsif.

Identitas mitra, daftar kanal kontak, alur form publik ke inbox root, batas prototype, serta persiapan go-live dijelaskan dalam [`docs/IDENTITAS_KOLABORASI_DAN_KONTAK.md`](docs/IDENTITAS_KOLABORASI_DAN_KONTAK.md). Alur konsol root tetap didokumentasikan di [`docs/ADMIN_SIZISNUR_ROOT.md`](docs/ADMIN_SIZISNUR_ROOT.md).

## 16. Struktur folder

```text
index.html
package.json
scripts/check-js.cjs
css/style.css
js/app.js
js/domains/tenant-territories.js
js/domains/transaction-calculator.js
js/presentation/territory-forms.js
js/revision-v5.js
js/platform-admin.js
js/site-contact.js
js/public-portal.js
js/public-intake.js
js/qrcode.js
js/qr-image.js
assets/
docs/
  ADMIN_SIZISNUR_ROOT.md
  IDENTITAS_KOLABORASI_DAN_KONTAK.md
  CAKUPAN_FITUR.md
  DEPLOY_NETLIFY_VERCEL.md
  IMPLEMENTASI_WORKBOOK_1447H.md
  QA_HASIL_PENGUJIAN.md
  REBRANDING_DAN_LANDING_PAGE.md
  SKENARIO_UAT.md
  THIRD_PARTY.md
manifest.webmanifest
service-worker.js
tests/workbook-rules.test.cjs
tests/public-intake.test.cjs
tests/dataset-role-reset.test.cjs
tests/prototype-settings.test.cjs
tests/authentication.test.cjs
tests/transaction-calculator.test.cjs
tests/tenant-territories.test.cjs
CHANGELOG_V3.md
README.md
```

## Portal Publik multi-lembaga dan verifikasi QR

- Buka **Portal Publik** dari landing page atau layar masuk; login lembaga tidak diperlukan.
- Direktori menampilkan lembaga dengan status `aktif` dan opsi tampil publik diaktifkan. Admin SiZisNur dapat mengatur visibilitas melalui **Lembaga Terdaftar → Detail → Tampilkan lembaga pada Portal Publik**.
- Setiap lembaga menampilkan angka agregat penghimpunan dan penyaluran. Nama Muzakki/Mustahik, kontak, alamat rumah, identitas petugas, dan nominal transaksi individual tidak ditampilkan.
- Untuk memeriksa struk fisik, gunakan **Scan QR dengan kamera**, **Unggah gambar QR**, atau masukkan nomor seri/token secara manual. Hasil valid berarti pembayaran telah disahkan Amil; hasil Pending masih belum tervalidasi.
- Unggah gambar mendukung PNG/JPG/WebP/AVIF maksimal 10 MB dan diproses lokal di browser. Pembacaan kamera maupun gambar memerlukan dukungan `BarcodeDetector`; pada browser yang belum mendukung API ini, gunakan input manual.
- Untuk penjelasan aturan status, privasi, dan batasan produksi, baca [`docs/PORTAL_PUBLIK_TRANSPARANSI_DAN_QR.md`](/docs/PORTAL_PUBLIK_TRANSPARANSI_DAN_QR.md).

## 17. Struk thermal 80 mm

- Cetak Thermal 80 mm menggunakan pratinjau roll terpusat dan layout satu kolom bergaya POS dengan font monospace, header tengah, metadata label/nilai sejajar, separator ASCII, rincian pembayaran ringkas, total uang/beras rata kanan, serta QR 28 mm.
- Data yang tercetak tetap sama dengan struk digital/PDF, termasuk seluruh baris multi-jenis/multi-media, status, token QR, dan disclaimer simulasi.
- PDF biasa tidak diubah. Thermal memakai dialog cetak browser dan CSS; ini bukan pengiriman perintah ESC/POS mentah. Pada Edge pilih printer thermal, paper size 80 mm roll, skala 100%/Actual size, dan matikan header/footer. Ukuran media, densitas dan cutter tetap mengikuti driver printer.
- Detail: [`docs/INPUT_TRANSAKSI_TERPADU.md`](/docs/INPUT_TRANSAKSI_TERPADU.md), bagian **Struk yang seragam**.

## 18. Teknologi prototype saat ini

| Komponen        | Implementasi                                    |
| --------------- | ----------------------------------------------- |
| Frontend        | HTML, CSS, Vanilla JS                   |
| Arsitektur      | Script modular berbasis IIFE dan global bridge  |
| Penyimpanan     | `localStorage`                                  |
| Autentikasi     | Simulasi browser-side, PBKDF2                   |
| QR Code         | Generator JavaScript lokal; pembaca gambar memakai `BarcodeDetector` browser dan file diproses lokal |
| PWA             | Manifest dan Service Worker                     |
| Sinkronisasi    | Struktur antrean lokal dan kontrak API opsional |
| PDF             | Browser print dialog                            |
| Ekspor          | CSV dan XLSX melalui browser                    |
| Deployment demo | Netlify / Vercel static hosting                 |

Secara teknis, `index.html` memuat berbagai modul secara berurutan. `app.js` bertindak sebagai inti aplikasi dan `revision-v5.js` mengimplementasikan banyak aturan domain utama. Modul lain menangani autentikasi, portal publik, pengaturan, dan fungsi platform root.

Database demo mempunyai key `sizisnur_demo_database_v5` dengan entitas seperti:

`tenants`, `users`, `persons`, `accounts`, `muzakkiMemberships`, `periods`, `rules`, `ruleHistory`, `transactions`, `shiftSessions`, `deposits`, `corrections`, `journalEntries`, `mustahiks`, `allocations`, `batches`, `distributions`, `audit`, `supportTickets`, dan koleksi platform.

Model data ini merupakan referensi yang cukup baik untuk merancang schema database produksi.

## 19. Identitas Muzakki, kartu QR per lembaga, dan pencarian konter — 1 Desember 2026

Data akun Muzakki tetap bersifat global. Kartu Muzakki baru dibuat ketika identitas terdaftar sebagai anggota pada suatu Lembaga: melalui input konter (termasuk pendaftaran orang baru), Formulir Publik setelah satu kanal verifikasi pilihan berhasil, atau ketika akun mandiri bergabung ke Lembaga. Akun yang bergabung ke beberapa Lembaga memiliki membership, person, kode kartu, dan QR yang berbeda untuk masing-masing Lembaga. Pendaftaran akun global saja tidak menerbitkan kartu.

Pada **Input transaksi konter**, pemilih **Identitas terdaftar (opsional)** dan pencarian mencakup person Muzakki serta Mustahik pada Lembaga aktif. Mustahik yang sudah terverifikasi hanya dapat dicatat untuk Fidyah, Kafarat, dan Infak/Sedekah; kategori Zakat Fitrah/Maal/Profesi tidak ditampilkan dan tetap ditolak saat submit. Daftar transaksi dipisahkan menjadi Muzakki dan Mufdi/Munfiq berdasarkan komposisi kategori. QR kartu Muzakki tetap dapat dipindai melalui kamera, gambar yang diunggah, atau token manual dan hanya diterima pada Lembaga penerbit. Formulir publik juga menyediakan pemindaian QR kartu melalui kamera/gambar, tetapi verifikasi satu kanal kontak tetap wajib; scan kartu tidak menjadi bypass verifikasi.

Admin Lembaga dapat membuka kartu dari halaman Data Muzakki, sedangkan akun Muzakki dapat melihat kartu membership lembaga aktif dari Layanan Mandiri. Kartu dapat diunduh sebagai PNG atau dicetak/disimpan ke PDF dari dialog cetak browser. Pendaftaran baru menyiapkan simulasi pesan WhatsApp dan/atau email yang menampilkan kartu QR. Prototype tidak mengirim pesan atau lampiran ke provider eksternal; seluruh simulasi dan data kartu masih berada di browser.

Nomor HP dan email yang diisi pada identitas person harus unik per Lembaga (normalisasi nomor dan kapitalisasi email diterapkan). Kontak yang sama masih mungkin dipakai untuk membership pada Lembaga lain, yang akan menerbitkan kartu berbeda. Aturan ini belum menjadi kebijakan final untuk keluarga yang berbagi kontak atau wali; hal tersebut berbeda dari keputusan fungsi tanggungan keluarga opsional yang telah disahkan pada 3 Desember 2026. Lihat [`docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md`](/docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md), [`docs/INPUT_TRANSAKSI_TERPADU.md`](/docs/INPUT_TRANSAKSI_TERPADU.md), [`docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md`](/docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md), [`docs/REVIEW_ALUR_DAN_TIKET_SUPPORT_2026-11-25.md`](/docs/REVIEW_ALUR_DAN_TIKET_SUPPORT_2026-11-25.md), dan [`docs/LEGAL_READINESS.md`](/docs/LEGAL_READINESS.md).

## 20. Aturan kontak identitas pada konter, akun mandiri, dan formulir publik — 4 Desember 2026

Pada **Data Muzakki**, Admin/Operator/Amil dapat mencatat warga walk-in; pada **Input Transaksi Konter**, akses tetap mengikuti role Operator/Amil yang sudah berlaku. Identitas baru dapat dicatat tanpa email maupun nomor HP. Kedua kontak bersifat opsional; bila diisi, email dan HP harus sesuai format serta unik di dalam lembaga aktif. Field nomor HP membersihkan karakter alfabet saat diketik/ditempel dan validasi submit tetap menolak nomor yang tidak valid. Kartu identitas lokal tetap dapat dibuat tanpa tujuan pengiriman pesan.

Jika transaksi konter mengubah data **Muzakki terdaftar**, aplikasi menampilkan konfirmasi tambahan yang merangkum perubahan data dan meminta petugas memastikan koreksi telah dikonfirmasi langsung kepada warga. Membatalkan dialog menghentikan simpan transaksi dan perubahan identitas. Gerbang ini hanya pada jalur konter dan tidak mengubah hak akses per role.

Sebaliknya, **registrasi akun Muzakki mandiri** dan **Formulir Publik** mewajibkan minimal satu kontak pribadi yang aktif dan valid: email atau nomor WhatsApp. Semua kontak yang diisi tetap divalidasi formatnya, tetapi hanya satu kanal yang diverifikasi pada satu proses. Jika email dan WhatsApp sama-sama diisi, modal pilihan tampil terlebih dahulu; kanal yang tidak dipilih tidak membuat challenge. Email menggunakan pop-up kode OTP enam digit; WhatsApp menggunakan Reverse OTP: pengguna mengirim kode enam digit dari halaman verifikasi melalui chat. Pada build prototype, kedua kanal tetap simulasi lokal dan belum mengirim pesan provider sungguhan. Pada input konter, nomor HP/WhatsApp tetap boleh diisi tanpa OTP dan dikonfirmasi langsung oleh petugas. Lihat [`docs/LOGIN_REGISTER_DAN_AKSES_DEMO.md`](/docs/LOGIN_REGISTER_DAN_AKSES_DEMO.md), [`docs/VERIFIKASI_AKUN_SIMULASI.md`](/docs/VERIFIKASI_AKUN_SIMULASI.md), [`docs/INPUT_TRANSAKSI_TERPADU.md`](/docs/INPUT_TRANSAKSI_TERPADU.md), serta [`docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md`](/docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md).


## Kebijakan password dan login sosial

Password baru pada seluruh alur pembuatan, penggantian, dan pemulihan wajib minimal 12 karakter serta mengandung huruf besar, huruf kecil, angka, dan simbol. Form menyediakan indikator kekuatan progresif dan pemeriksaan konfirmasi. Google, Facebook, dan Microsoft menampilkan simulasi persetujuan OAuth2 PocketBase tanpa koneksi aktual. Untuk verifikasi kontak, hanya email OTP atau WhatsApp Reverse OTP yang tersedia; SMS tidak didukung. Lihat [`docs/PASSWORD_DAN_LOGIN_SOSIAL.md`](docs/PASSWORD_DAN_LOGIN_SOSIAL.md).


## 21. Klasifikasi periode Ramadhan dan kebijakan distribusi ZIS

Admin Lembaga wajib memilih klasifikasi periode **Ramadhan** atau **di luar Ramadhan** ketika membuat draf. Klasifikasi memberi label khusus pada periode Ramadhan dan mengatur ketersediaan Fitrah. Zakat Fitrah hanya dapat dicatat dan disalurkan pada periode Ramadhan serta dapat diterima semua delapan asnaf; Fidyah dan Kafarat tersedia di semua periode tetapi hanya dapat disalurkan kepada Fakir/Miskin. Zakat Maal, Zakat Profesi, dan Infak/Sedekah tetap tercatat dan diarsipkan, tanpa alokasi atau batch distribusi internal. Saldo Fitrah, Fidyah, dan Kafarat dipisah per kategori sumber dana.

Lihat [`docs/KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md`](docs/KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md) untuk matriks aturan, migrasi periode historis, validasi tiap tahap, dan batas penggunaan prototype.
