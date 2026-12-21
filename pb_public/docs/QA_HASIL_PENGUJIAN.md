# Lampiran struk transaksi ber-QR, dynamic template, dan throttled queue — 20 Desember 2026

- Memperluas pusat notifikasi agar template pesan dapat dirender per tenant, penerima, jenis event, dan kanal (Email/WhatsApp), termasuk placeholder identitas penerima, referensi transaksi/kartu/periode, serta footer kontak layanan yang diambil dari profil lembaga. Tenant dapat memberi override template per jenis event dan override khusus kanal.
- Menyertakan lampiran struk untuk event transaksi pada kedua job kanal. Lampiran dirender dari sumber struk V5 yang sama dan memakai token QR transaksi kanonis `SIZISNUR|tenantId|transactionId|serial`; validasi ekspor mengikat transaksi ke tenant dan penerima. Kanal Pesan Demo menampilkan isi struk/QR dan menyediakan ekspor PNG atau cetak/simpan PDF.
- Pembuatan job struk ditolak bila transaksi belum berstatus dibayar/diterima/terverifikasi, tenant atau penerima tidak cocok, atau renderer/QR tidak tersedia. Job Email dan WhatsApp menggunakan referensi dan token QR yang sama; gerbang consent WhatsApp tetap berlaku.
- Menambahkan worker simulasi WhatsApp dengan FIFO, batch maksimum satu job per siklus, jeda global tetap 60 detik, maksimum 50 job/hari/tenant, dan jeda minimum 30 menit per penerima. Status yang dicatat tetap `simulasi-terkirim`, bukan konfirmasi delivery GOWA.
- Uji regresi menambah cakupan untuk template dinamis dan footer tenant, lampiran QR identik pada inbox Email/WhatsApp, ekspor yang terikat ke penerima/transaksi, fail-closed untuk transaksi tidak sah/renderer QR hilang, dan batas batch/jeda global.
- Verifikasi akhir: `npm run verify` — pemeriksaan sintaks **29 file JavaScript runtime lulus**, tes arsitektur **1/1 lulus**, dan regresi penuh **114/114 test lulus, 0 gagal**.
- Batas verifikasi: ini adalah lampiran dan worker simulasi browser lokal. Belum ada binary media yang diunggah ke GOWA atau provider Email, MIME attachment, delivery receipt provider, backend worker persisten, retry provider, atau scheduler server-side. Untuk produksi perlu backend membuat/menyimpan file struk secara otoritatif, lalu mengirimnya sebagai media WhatsApp/dokumen Email melalui provider; jangan menyatakan terkirim sebelum provider mengonfirmasi.

---

# Catatan revisi WhatsApp — 20 Desember 2026

Peninjauan ulang terhadap `discussion/wa-flow.md`, pusat notifikasi, state machine autentikasi, Portal Publik, dan Kanal Pesan Demo menghasilkan perubahan berikut:

- Mengganti alur WhatsApp aktif untuk verifikasi akun/identitas menjadi Reverse OTP / Out-of-Band: kode ditampilkan di halaman, pengguna mengirimnya melalui chat simulasi, dan validasi memeriksa kode + nomor kontak pengirim. Tidak ada OTP outbound.
- Menambahkan Consent-Based Delivery dan Two-Factor Handshake Kartu Mustahik: status survei tidak otomatis mengirim kartu; `START` → `YA` → link satu kali + kode Admin melalui jalur terpisah → penerbitan kartu dan antrean terjadwal. `TIDAK`, `STOP`, expiry, lockout, perubahan nomor/status, dan replay ditangani.
- Mempertahankan fallback Email/lokal sebagai jalur Email-only tanpa job WhatsApp.
- Menjaga guardrail WhatsApp: maksimal 50 job/hari/tenant, jeda tetap minimum 30 menit/penerima, jadwal deterministik `Asia/Jakarta`, consent/revoke spesifik kartu, dan status `simulasi-terkirim` yang tidak menyatakan delivery provider.
- Menambah module handshake, rute konfirmasi, pengecualian cache token, dokumentasi arsitektur, dan regression tests. Perhitungan transaksi, aturan pembayaran, membership, role/tenant, dan formula survei tidak diubah.
- Verifikasi akhir: `npm run verify` — pemeriksaan sintaks **29 file JavaScript runtime lulus**, tes arsitektur **1/1 lulus**, dan regresi penuh **110/110 test lulus, 0 gagal**. Tes mencakup Reverse OTP akun/Portal Publik, interaksi kanal pesan, consent/handshake Mustahik, pencabutan `STOP`, antrean terjadwal, dan isolasi Email-only.

Catatan batas: repository ini frontend local-first; belum ada PocketBase backend aktif, instance GOWA, device pairing, provider Email, worker, atau webhook. Pengujian hanya membuktikan perilaku simulasi lokal. Uji integrasi dan keamanan produksi tetap pekerjaan terpisah.

---

# Hasil QA SiZisNur Prototype

## Ekstraksi modular setoran dan rekonsiliasi setelah koreksi — 20 Desember 2026

- Menelusuri roadmap, urutan script, schema V5, koreksi transaksi, relasi berita acara, status Tahap 1/Tahap 2, posting jurnal, audit, serta tenant scope. Perbandingan dilakukan terhadap implementasi awal di arsip sebelum perubahan; ekstraksi dibatasi pada sinkronisasi berita acara setelah koreksi.
- `js/domains/deposits/reconciliation-policy.js` diuji untuk lima hasil status/tahap (belum ada bukti fisik, selisih fisik, kas diterima, selisih rekening, dan terverifikasi) beserta toleransi nominal `0.001`.
- `js/infrastructure/repositories/deposit-repository-v5.js` diuji untuk isolasi tenant, urutan transaksi sesuai `transactionIds`, agregasi nilai efektif, dan penggantian object database agar adapter tidak memakai referensi usang.
- `js/application/deposits/sync-after-correction.js` diuji untuk pembaruan nominal harapan, histori koreksi, metadata actor/waktu, preservasi bukti kas/rekening, sinkronisasi status transaksi yang diizinkan, dan pemanggilan port jurnal/audit. `tests/correction-reconciliation.test.cjs` tetap menjadi uji regresi integrasi.
- `npm run verify` — syntax check **28 file JavaScript runtime lulus**, tes arsitektur **1/1 lulus**, dan regresi penuh **102/102 test lulus dari 51 file test, 0 gagal**. Cache Service Worker: `sizisnur-shell-20261220-deposit-modules-v1`.
- Batas verifikasi: tidak ada browser/device smoke test, UAT stakeholder, benchmark performa, memory profile, atau audit keamanan production. Handler dan renderer Tahap 1/2, workflow persetujuan koreksi, dan posting jurnal tetap bagian V5; tidak ada perubahan desain maupun schema.

## Kanal pesan simulasi pengguna — 19 Desember 2026

- Meninjau kembali source ZIP, komposisi `index.html`, urutan modul, schema V5/localStorage, router SPA, state machine OTP dan Magic Link, event notifikasi transaksi/kartu/pengingat, consent WhatsApp, scope tenant, preview Admin, serta regression suite sebelum mengubah alur. Perubahan dibatasi pada lapisan inbox, metadata status baca/balasan simulasi, route publik, dokumentasi, cache shell, dan pengujian; tidak mengubah kalkulasi/transaksi, status pembayaran, membership, role, atau lifecycle kartu.
- Menambahkan halaman Email/WhatsApp demo untuk kontak yang benar-benar memiliki job/challenge, input OTP yang diteruskan ke verifikasi asal, Magic Link dua tahap, balasan pengguna, serta tampilan kartu digital dari markup lampiran job. Pop-up verifikasi existing tetap dipanggil dari alur asal.
- Status dibaca/balasan di job notifikasi disimpan pada record `simulation` yang sama dan dibaca oleh Notifikasi Admin. Challenge autentikasi menggunakan `mailboxReadAt`/`mailboxReplies`; rahasia OTP/token/link tetap disamarkan pada preview Admin. Interaksi inbox tidak mengubah status provider/antrean dan tidak mengirim Email/WhatsApp sungguhan.
- `npm run verify` — pemeriksaan sintaks **25 file runtime JavaScript lulus**, tes arsitektur **1/1 lulus**, dan regresi penuh **101/101 test lulus, 0 gagal**. Tes baru mencakup penerima aktual, OTP dengan kode salah/benar, Magic Link buka-versus-POST, consent WhatsApp, status baca/balasan Admin, lampiran kartu, rute publik, dan cache Service Worker.
- Batas verifikasi: seluruh fitur adalah simulasi lokal browser pada storage yang sama. Tidak ada provider, backend, webhook, sinkronisasi lintas perangkat, audit keamanan produksi, atau pengujian pengguna/stakeholder yang dilakukan.

## Pusat Notifikasi Otomatis dan batas integrasi GOWA — 18 Desember 2026

- Meninjau ulang komposisi aplikasi, urutan script, storage V5, router SPA, alur registrasi/login/pemulihan/kontak, Portal Zakat Publik, antrean notifikasi, isolasi tenant, serta tes karakterisasi sebelum mengubah jalur WhatsApp. Aturan transaksi, kalkulasi, role, membership, kartu Muzakki, dan pencocokan identitas tetap dipertahankan.
- Mengganti keputusan provider WhatsApp menjadi GOWA melalui backend SiZisNur. PWA hanya memakai adapter `js/whatsapp-magic-link.js` dan endpoint aplikasi; Basic Auth, token API, serta device secret GOWA tidak ditaruh di browser. Istilah dan jalur integrasi provider WhatsApp sebelumnya dibersihkan dari source serta dokumentasi aktif.
- Mengimplementasikan dua tahap Magic Link: request link, lalu GET read-only untuk membuka halaman konfirmasi. Token baru dibawa pada URL fragment dan disimpan sementara di memori; GET/preview tidak menghabiskan token. Hanya klik **Konfirmasi** yang mengirim POST ke endpoint confirm, dengan token sekali pakai pada kontrak backend.
- Memastikan respons HTTP 200 dan 429 sama-sama dibaca melalui `retry_after` (detik). Tombol **Kirim Link WA** dikunci dan countdown berjalan mengikuti nilai server; simulasi lokal menyediakan respons demonstrasi. Cooldown UI bukan pengganti rate limit backend.
- Memisahkan state machine autentikasi OTP/Magic Link dari pusat notifikasi umum. Admin hanya memantau antrean event, preview, dan pembatalan sebelum proses kirim. Event transaksi zakat Paid serta penerbitan/permintaan kartu membentuk job per kanal; Mustahik Email-only. Persetujuan WhatsApp transaksional diberikan secara opsional oleh pengguna dan disimpan pada membership/person.
- Menambahkan/memperbarui dokumentasi arsitektur, keputusan pihak ketiga, verifikasi akun, cakupan fitur, UAT, README, Changelog, serta batas integrasi produksi. Cache Service Worker aktif pada saat perubahan: `sizisnur-shell-20261219-message-center-v1` (pembaruan kanal pesan simulasi pengguna).
- Verifikasi akhir: `npm run verify` — pemeriksaan sintaks **23 file runtime JavaScript lulus**, tes arsitektur **1/1 lulus**, dan regresi penuh `npm test` **81/81 test lulus dari 48 file test, 0 gagal**.
- Batas verifikasi: arsip ini tetap frontend prototype tanpa backend SiZisNur, GOWA instance/perangkat pairing, atau kredensial provider. Pengiriman WhatsApp aktual dan implementasi endpoint backend belum dilakukan. Pusat notifikasi baru hanya membentuk antrean lokal dan preview; worker, provider Email, backend GOWA, callback delivery, dan scheduler persisten belum tersedia. Tidak ada pengiriman eksternal yang dilakukan oleh Repo ini. Uji perangkat nyata, rate limit server-side, dan pengujian keamanan produksi belum dilakukan.

## Refactor Modular Monolith dan Clean Architecture bertahap — 15 Desember 2026

- Memetakan ulang entry point, urutan script, storage schema V5, factory bridge, migrasi wilayah/domisili, dan harness regresi sebelum refactor.
- Memindahkan aturan Master Wilayah/Area/RW/RT, pemetaan skor wilayah penilaian, sinkronisasi domisili, dan migrasi terkait dari renderer V5 ke `js/domains/tenant-territories.js`. Initializer tetap dipanggil pada titik migrasi V5 semula.
- Memindahkan markup field Mustahik, markup domisili, dan sinkronisasi kontrol RW/RT ke `js/presentation/territory-forms.js`. Domain tidak lagi mengakses DOM; adapter tidak memiliki/mengubah database.
- Mengekstrak kalkulasi zakat, estimasi form, normalisasi rincian multi-jenis, validasi pembayaran minimum, dan alokasi kelebihan ke `js/domains/transaction-calculator.js`. Dependensi formatter/parser, periode, kategori, batas rincian, dan kebijakan diinjeksi; workflow persistensi tetap pada V5.
- Menambahkan kontrak pemuatan modul ke `index.html`, memperbarui cache Service Worker, menyelaraskan harness test dengan urutan domain wilayah → domain transaksi → presentation → V5, serta menambahkan `package.json`, `scripts/check-js.cjs`, dan `docs/ARCHITECTURE.md`.
- Tidak mengubah stylesheet/aset, markup visual di halaman, route, role, schema/format data V5, kalkulasi transaksi, atau kebijakan bisnis. Tidak ada benchmark performa browser yang diklaim.
- Verifikasi akhir: `npm run verify` — **lulus**. Pemeriksaan sintaks mencakup 22 file runtime JavaScript; test batas arsitektur **1/1 lulus**; regresi penuh `npm test` **78/78 test lulus, 0 gagal**.
- Cache Service Worker aktif: `sizisnur-shell-20261215-modular-monolith-v2`. Perbandingan arsip memastikan seluruh 20 file CSS/aset visual tetap identik dengan source upload.
- Batas verifikasi: tidak dilakukan benchmark browser, memory profiling, uji beban, UAT stakeholder, atau audit keamanan production. `revision-v5.js` tetap menjadi host renderer/orkestrasi besar untuk mencegah ekstraksi massal mengubah kontrak legacy.

## Foto profil URL dan penghapusan akun — 15 Desember 2026

- Meninjau kembali struktur SPA, storage schema V5, role/tenant, komponen Akun & Keamanan, manajemen akun Panitia, audit, transaksi, membership Muzakki, dan shift Amil sebelum menambahkan fitur. Tidak mengganti storage key, kalkulasi, atau workflow transaksi/keuangan.
- `tests/account-profile-deletion.test.cjs` menguji penyimpanan URL foto `http`/`https`, fallback inisial, penolakan skema selain HTTP(S), konfirmasi penghapusan foto, persetujuan/pembatalan/penolakan antrean Panitia, isolasi tenant, konfirmasi kedua Admin, preservasi transaksi/setoran/person/membership, penonaktifan akun Muzakki, proteksi Admin aktif terakhir, dan pengecualian root.
- Regresi lengkap: `node --test tests/*.test.cjs` — **78/78 test lulus dari 47 file test, 0 gagal**. `node --check` pada JavaScript terkait dan Service Worker — **lulus**. Cache Service Worker sebelum refactor: `sizisnur-shell-20261215-account-profile-deletion-v1` (diganti saat refactor Modular Monolith).
- Belum dilakukan uji browser/perangkat nyata atau backend/API karena fitur masih memakai `localStorage`; antrean persetujuan hanya tersedia pada database prototype/browser yang sama dan tidak mengirim notifikasi sungguhan. Kebijakan retensi dan penghapusan backend tetap harus ditetapkan sebelum go-live.

## Verifikasi akun satu kanal, pesan sementara, dan OAuth simulasi — 14 Desember 2026

- Meninjau jalur registrasi/login/pemulihan akun, Akun & Keamanan, Formulir Publik, pengajuan lembaga, akun Admin awal, notifikasi, dan pengecualian Input Konter. Pemilihan/verifikasi kanal diseragamkan tanpa mengubah alur transaksi, role, membership, isolasi tenant, atau validasi domain lain.
- Satu proses kontak hanya membuat satu challenge. Jika email dan WhatsApp tersedia, modal meminta satu pilihan sebelum challenge dibuat. Login berikutnya cukup memiliki satu kontak terverifikasi; kontak kedua tetap opsional dan dapat diverifikasi secara terpisah.
- Email menampilkan kode OTP enam digit dalam pop-up pesan sementara, tombol salin satu klik, dan auto-dismiss 20 detik. WhatsApp memakai GOWA Magic Link dua tahap; tombol Kirim Link WA mengikuti `retry_after` pada HTTP 200 dan 429, Buka tautan hanya menampilkan halaman, dan tombol Konfirmasi mengirim POST. TTL challenge 5 menit, maksimum 5 percobaan dan 3 kali kirim ulang tetap dijaga; cooldown WhatsApp berasal dari backend, sedangkan 30 detik adalah aturan simulasi email.
- Google, Facebook, dan Microsoft memakai layar persetujuan OAuth2 PocketBase simulasi tanpa redirect/provider/token/server aktual. SMS tidak menjadi kanal OTP; SMS tidak digunakan sebagai kanal notifikasi pada alur yang didukung. Input Konter tetap tanpa OTP dan petugas mengonfirmasi langsung secara tatap muka.
- `tests/verification-simulation.test.cjs` menguji OTP email serta modal Magic Link dua tahap: Buka tautan tidak mengonfirmasi, sedangkan tombol Konfirmasi memanggil callback POST. `tests/whatsapp-magic-link.test.cjs` menguji respons 200/429 dengan `retry_after`, countdown, confirm POST, token sekali pakai, consent notifikasi, dan batas backend-only GOWA. `tests/authentication.test.cjs` dan `tests/public-intake.test.cjs` menguji state machine dan alur bisnis setelah verifikasi.
- Verifikasi akhir: `node --test tests/*.test.cjs` — **71/71 test lulus dari 45 file test, 0 gagal**. Pemeriksaan sintaks seluruh `js/*.js` serta `service-worker.js` — **lulus**. Cache Service Worker pada perubahan ini: `sizisnur-shell-20261216-gowa-magic-link-v1`.
- Uji browser/perangkat nyata, pesan provider, OAuth2 PocketBase aktual, serta delivery GOWA aktual belum dilakukan karena memang berada di luar lingkup frontend prototype.

## Koreksi per kategori dan buku sumber dana terpisah — 11 Desember 2026

- `node --test tests/*.test.cjs` — **43/43 test lulus dari 41 file test** setelah integrasi koreksi per kategori.
- `tests/correction-reconciliation.test.cjs` — menguji target dan delta per kategori, tie-out ke total efektif, transfer saldo Fidyah/Kafarat, subbuku tenant-wide dari setoran `terverifikasi`, koreksi historis yang perlu dipetakan, hold alokasi, review Bendahara/Pengurus dengan akun berbeda, serta validasi asnaf sepanjang penyaluran.
- `tests/ramadan-fund-policy.test.cjs` — tetap memastikan Zakat Fitrah hanya di Ramadhan, media beras khusus Fitrah, Fitrah untuk delapan asnaf, dan Fidyah/Kafarat hanya Fakir/Miskin.
- Pemeriksaan sintaks `node --check` terhadap seluruh `js/*.js` dan `service-worker.js` — lulus.
- Cache Service Worker: `sizisnur-shell-20261211-category-correction-v2`.
- Uji dilakukan pada source prototype dan harness Node.js. Pemeriksaan visual/browser nyata, validasi backend, dan audit akuntansi eksternal tetap diperlukan sebelum penggunaan produksi.

## Riwayat QA sebelum koreksi per kategori

### Koreksi Terkendali dan sinkronisasi rekonsiliasi Bendahara — 11 Desember 2026

- Menguji persetujuan koreksi sebelum Tahap 1: nominal harapan berita acara berubah, angka kas fisik tidak dibuat otomatis, tahap 1 menghitung dengan nominal efektif terbaru, dan tahap 2 hanya selesai bila mutasi rekening cocok.
- Menguji persetujuan setelah setoran terverifikasi: bukti kas dan rekening lama tetap tersimpan, setoran kembali ke Tahap 1 atau Tahap 2 yang terdampak, dan verifikasi ulang tidak menggandakan jurnal dasar.
- Menguji jurnal dasar nilai transaksi sumber dan jurnal delta uang/beras sebagai entri terpisah, termasuk normalisasi jurnal dasar lama hanya ketika jurnal koreksi pendamping membuktikan selisihnya.
- Menguji satu pengajuan aktif per transaksi, penolakan tanpa dampak finansial dan alasan penolakan wajib, pembatalan oleh pemohon sebelum keputusan, alasan pembatalan wajib, tampilan delta agregat di struk, dan larangan Amil lain membatalkan pengajuan.
- Verifikasi akhir: `node --test tests/*.test.cjs` — **43/43 test lulus dari 41 file test, 0 gagal**. Pemeriksaan `for f in js/*.js service-worker.js; do node --check "$f"; done` — **Lulus**. Regresi khusus: `tests/correction-reconciliation.test.cjs`.



## Penyelarasan harness pengujian terhadap DOM aplikasi — 11 Desember 2026

- Review regresi dilakukan terhadap alur aktual SiZisNur V5: shell workspace tujuh role lembaga, konsol root yang terpisah, database schema V5 di `localStorage`, isolasi tenant, transaksi Pending/Paid dan verifikasi Amil, serah-terima Bendahara, shift otomatis, periode/distribusi, layanan Muzakki, serta portal publik. Batas prototype tanpa backend tetap dipertahankan.
- Penyebab kegagalan awal mayoritas berada pada mock browser: beberapa test hanya menyediakan `classList.toggle()`, sedangkan renderer terkini memakai operasi DOMTokenList `add`, `remove`, `toggle`, dan `contains`. Helper bersama `tests/helpers/dom.cjs` kini menyediakan classList stateful dengan kontrak tersebut dan dipakai oleh 30 file test.
- Assertion integrasi halaman error yang sebelumnya bergantung pada satu format source/minifikasi diperbarui agar memeriksa kontrak akses yang relevan: navigasi privat tetap melalui pemeriksaan role dan penolakan diarahkan ke 401/403.
- Tidak ada perubahan pada `js/`, schema, seed, alur transaksi, kalkulasi, aturan tenant, atau business logic. Perubahan difokuskan pada harness dan assertion test agar mengikuti implementasi aktif, bukan memaksa aplikasi kembali ke asumsi test lama.
- Verifikasi akhir: `node --test tests/*.test.cjs` — **42/42 test lulus dari 40 file test, 0 gagal**. Pemeriksaan `node --check` untuk seluruh file `js/*.js` dan `service-worker.js` juga lulus.


## Klasifikasi periode Ramadhan dan kebijakan penyaluran dana — 10 Desember 2026

- Admin wajib memilih klasifikasi Ramadhan/di luar Ramadhan saat membuat draf periode; label periode dipakai pada dashboard, daftar periode, riwayat terkait, kanal publik, filter laporan, dan metadata ekspor arsip. Migrasi data periode lama yang belum memiliki atribut klasifikasi menggunakan nama periode sebagai heuristik sekali jalan; periode baru selalu meminta pilihan eksplisit.
- Zakat Fitrah disembunyikan dan ditolak oleh validasi transaksi di luar Ramadhan. Fitrah hanya dapat dialokasikan pada periode Ramadhan ke Mustahik terverifikasi dari delapan asnaf. Fidyah dan Kafarat tersedia pada seluruh periode, tetapi hanya untuk Fakir/Miskin terverifikasi.
- Zakat Maal, Zakat Profesi, dan Infak/Sedekah tetap masuk rincian penerimaan/arsip periode, tetapi tidak menjadi saldo alokasi internal maupun batch Relawan. Saldo Fitrah/Fidyah/Kafarat dipisahkan berdasarkan kategori; sumber dana historis yang tidak dapat dipetakan tidak ditebak.
- `node --test tests/*.test.cjs` — **Lulus: 40/40 suite, 0 gagal**. `node --check` untuk seluruh JavaScript pada `js/` dan `service-worker.js` — **Lulus**. Regresi khusus: `tests/period-draft-delete.test.cjs`, `tests/period-archive-export.test.cjs`, dan `tests/ramadan-fund-policy.test.cjs`.
- Matriks operasional, migrasi data lama, dan batas prototype dijelaskan pada `KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md`.


## Ekspor arsip periode XLSX — 8 Desember 2026

- `node tests/period-archive-export.test.cjs` — Lulus: workbook multi-sheet untuk periode arsip, koleksi dengan `periodId`, catatan turunan melalui relasi transaksi/shift/koreksi/jurnal/antrean, baseline dan perubahan riwayat aturan, audit/notifikasi dalam rentang tanggal, referensi identitas, isolasi tenant, penolakan periode aktif/lintas tenant/non-Admin, serta tidak ada mutasi data saat ekspor.
- Berkas XLSX uji dibuka kembali menggunakan pembaca XLSX untuk memverifikasi struktur workbook, daftar sheet, dan lembar ringkasan.


Tanggal pembaruan: 6 Desember 2026

## Pemeriksaan statis

Pada verifikasi ulang 6 Desember 2026 setelah penyelarasan Dark Mode Profil Lembaga dan Master Wilayah, seluruh 33 suite pengujian otomatis lulus. Pemeriksaan sintaks seluruh 14 file JavaScript di `js/` serta `service-worker.js` juga lulus. Regresi baru `dark-territory-theme.test.cjs` menguji token permukaan RW/RT, keterbacaan badge, pengelompokan tombol responsif, status akun, panel Formulir Publik/QR interaktif, kontras warna status, dan pembaruan cache service worker. Seluruh perubahan antarmuka ini tidak mengubah aturan domain, penyimpanan, validasi, maupun hak akses.

Cakupan regresi identitas tenant-scoped yang sudah ada tetap mencakup kandidat nama sama/mirip, isolasi tenant, masking kontak/alamat, aturan nama panggilan per nama lengkap, join Muzakki, formulir publik setelah OTP untuk kontak/alamat berbeda (tanpa menimpa kontak/alamat person yang terdaftar), serta status kontak akun dan provider sosial yang masih simulasi. Regresi khusus memeriksa maksimum tujuh kombinasi unik, larangan duplikasi, pelepasan kombinasi setelah baris dihapus, sinkronisasi jumlah Fitrah lintas media, penolakan jumlah jiwa di atas tanggungan, larangan kurang bayar untuk kewajiban positif, serta pengalihan kelebihan Fitrah/Maal/Profesi/Fidyah/Kafarat menjadi Infak/Sedekah dengan media yang sama. Hasil terperinci tercatat pada ringkasan perintah di bawah. Regresi 4 Desember menambahkan pemeriksaan pembatasan kategori bagi Mustahik terverifikasi, penolakan saat submit, pencatatan Fidyah, metadata `payerType`, pemisahan daftar Muzakki/Mufdi-Munfiq, label pihak pembayar di laporan/shift/ekspor, dan ringkasan satuan yang hanya menghitung jiwa dari Zakat Fitrah tanpa mengubah kalkulator Layanan Mandiri/Formulir Publik. Selain halaman error dan pembersihan arsitektur, rangkaian regresi identitas kini memeriksa keputusan stakeholder tentang tanggungan keluarga: mode nama+hubungan atau jumlah privat pada input konter dan Formulir Publik, pengecualian registrasi akun global, pemuatan person terdaftar, sinkronisasi total jiwa Fitrah lintas media, dan penolakan jumlah baris Fitrah yang melebihi target. Pemeriksaan 2 Desember mencakup filter direktori, helper mati, renderer V5, dependensi aset/offline dan sinkronisasi antar-tab schema V5. Verifikasi 1 Desember sebelumnya mencakup registrasi multi-jalur, pembatasan kontak per Lembaga, kartu tenant-scoped, alur QR publik yang tetap mensyaratkan OTP, dan panduan per role. Penambahan 4 Desember juga menguji penolakan transaksi Pending oleh Operator/Amil, pelepasan status aktif agar transaksi koreksi untuk Muzakki yang sama dapat dibuat, penolakan pada transaksi yang sudah diproses, serta pengecualian transaksi ditolak dari seluruh agregat penerimaan.

| Perintah | Hasil |
|---|---|
| `node --check js/app.js` | Lulus |
| `node --check js/revision-v5.js` | Lulus |
| `node --check js/authentication.js` | Lulus |
| `node --check js/public-intake.js` | Lulus |
| `node --check js/error-pages.js` | Lulus |
| `node --check service-worker.js` | Lulus |
| `node tests/error-pages.test.cjs` | Lulus — 400, 401, 403, 404, 429, 500, 503, Offline, preview query, koneksi, navigasi aman, retry, draft modal, render error, dan integrasi service worker |
| `node tests/identity-validation.test.cjs` | Lulus — normalisasi/kemiripan nama, isolasi tenant, nama panggilan unik per nama lengkap, masking kontak/alamat, dan tautan akun Panitia ke person |
| `node tests/authentication.test.cjs` | Lulus — login per role, registrasi dan login OTP, pemulihan password dari login/pengaturan akun, verifikasi kontak, lockout 5 percobaan, kedaluwarsa 5 menit, cooldown 30 detik, maksimum 3 kirim ulang, serta akses Akun & Keamanan seluruh role dan root |
| `node --test tests/*.test.cjs` | Lulus — 33/33 suite pengujian (6 Desember 2026); termasuk regresi penolakan transaksi Pending oleh Operator/Amil, pembatasan hak akses, transaksi Paid/shift/setoran yang tidak dapat ditolak, QR nonaktif, alasan & audit penolakan, pengeluaran dari agregat penerimaan, serta pembuatan ulang transaksi untuk Muzakki yang sama; juga mencakup seluruh regresi rincian transaksi dan alur prototype |
| `for f in js/*.js service-worker.js; do node --check "$f"; done` | Lulus — 14 file JavaScript pada `js/` dan 1 service worker (6 Desember 2026) |
| `node tests/workbook-rules.test.cjs` | Lulus |
| `node tests/dataset-role-reset.test.cjs` | Lulus — default An-Nur, preset multi-lembaga, hapus hanya menyisakan Root, tidak membuat ulang Relawan orphan, alert Muzakki tanpa lembaga, master wilayah tenant baru, dan menu role konsisten |
| `node tests/prototype-settings.test.cjs` | Lulus — reset, preset An-Nur/Multi, export/import, relasi akun Muzakki, Master Wilayah per preset, hapus data, dan kredensial root |
| `node tests/role-guides.test.cjs` | Lulus — 7 role, 63 tutorial menu, 341 langkah, 63 ilustrasi UI |
| `node tests/dark-alerts.test.cjs` | Lulus — semua varian alert/toast memenuhi rasio kontras minimal 4,5:1 pada tema terang dan gelap |
| `node tests/dark-ui-theme.test.cjs` | Lulus — badge status, panel hasil panduan, preview, aksen teks, label form, kontrol berbahaya, dan indikator langkah memenuhi token/kontras tema |
| `node tests/dark-territory-theme.test.cjs` | Lulus — Master Wilayah, badge RW/RT, tombol responsif, status akun, Profil Lembaga, serta panel intake/QR mengikuti tema; kontras status tervalidasi |
| `node tests/pagination.test.cjs` | Lulus — render 10 baris per halaman, navigasi dan batas halaman, tabel pendek/kosong, lembaga Muzakki, audit penuh, serta PDF laporan lengkap |
| `node tests/directory-filters.test.cjs` | Lulus — filter domisili/RW/RT per Lembaga pada Muzakki dan Mustahik, filter asnaf/verifikasi, pencarian, reset, paginasi bersama, serta isolasi tenant |
| `node tests/architecture-cleanup.test.cjs` | Lulus — tidak ada helper mati yang diuji, renderer V5 tetap terhubung, script/aset shell dan fallback QR tersedia, sinkronisasi menerima schema V5, menolak V4, dan memperbarui referensi data renderer |
| `node tests/tenant-territories.test.cjs` | Lulus — master wilayah per Lembaga, filter RT mengikuti RW, Non-daerah tanpa RW/RT, dan validasi relasi |
| `node tests/muzakki-registration.test.cjs` | Lulus — registrasi akun global; input tanggungan; pembatasan Mustahik terverifikasi ke Fidyah/Kafarat/Infak; penolakan Zakat Fitrah/Maal/Profesi; klasifikasi Mufdi/Munfiq dan transaksi Fidyah |
| `node tests/public-intake.test.cjs` | Lulus — mode bernama/jumlah privat, pencocokan nama setelah OTP, kandidat dengan kontak/alamat berbeda, pilihan same/different, nama panggilan, dan sinkronisasi Fitrah |
| `node tests/transaction-calculator.test.cjs` | Lulus — jumlah jiwa target lintas Fitrah uang/beras serta penolakan jumlah rincian media yang melebihi tanggungan |
| `node tests/muzakki-dashboard.test.cjs` | Lulus — dashboard personal Muzakki, status verifikasi dan histori lintas lembaga/periode |
| `node tests/muzakki-registration.test.cjs` | Lulus — registrasi empat data tanpa lembaga, akun tanpa person/kartu/membership, persetujuan per lembaga, penolakan kontak ganda dalam satu lembaga, penerbitan kartu QR dan simulasi pesan saat join mandiri |
| `node tests/dashboard-analytics.test.cjs` | Lulus — agregasi grafik, filter status/media dan role tervalidasi |
| `node tests/dashboard-status.test.cjs` | Lulus — status koneksi, antrean lembaga dan role tervalidasi |
| `node tests/public-intake.test.cjs` | Lulus — akses bukti periode aktif, scanner kartu QR tenant-scoped, OTP tetap wajib setelah scan, penerbitan kartu dan simulasi pesan setelah verifikasi, pembatalan Pending yang memenuhi syarat, jejak audit, dan pembatasan setelah diproses Amil/panitia |
| `node tests/transaction-calculator.test.cjs` | Lulus — modul bersama Operator/Muzakki/Publik, transaksi multi-baris dan media campuran, kalkulasi uang/beras, format Rupiah bertitik, konfirmasi kelebihan, dan struk seragam |
| `node tests/transaction-line-adaptivity.test.cjs` | Lulus — visibilitas dan status aktif field per kategori, label Maal/Profesi, validasi input kondisional, dan normalisasi nilai yang tidak relevan |
| `node tests/amil-shifts.test.cjs` | Lulus — pembukaan shift dari tombol Mulai Shift, relasi `shiftId`, status transaksi yang dihitung, koreksi disetujui, akses personal Amil, cakupan Admin/Pengurus, filter tanggal lokal dan sortir, validasi struktur XLSX/Office Open XML, ekspor CSV, penutupan logout/pergantian akun/pagehide |


## Penolakan transaksi konter oleh Operator/Amil — 4 Desember 2026

- Daftar **Penerimaan & Verifikasi** menyediakan aksi **Tolak transaksi** untuk transaksi `pending` yang belum disahkan dan belum memiliki progres shift/setoran. Operator hanya dapat menolak transaksi yang ia input; Amil dapat menolak transaksi yang menjadi cakupannya atau transaksi lintas sumber yang ditemukan melalui scan QR/nomor seri.
- Penolakan meminta alasan dan konfirmasi, mengubah status menjadi `ditolak`, menyimpan waktu/pelaku/peran/alasan, menulis audit, antrean sinkronisasi lokal, dan notifikasi. Record tidak dihapus. QR/konfirmasi publik tidak lagi menganggap transaksi aktif.
- Status `ditolak` dikecualikan dari agregat penerimaan dan laporan, tetapi tetap terlihat sebagai arsip dengan label **Ditolak petugas** serta alasan penolakan. Karena tidak lagi berstatus aktif, Muzakki dapat membuat transaksi koreksi baru untuk periode yang sama.
- Transaksi `paid`, kedaluwarsa, atau sudah terkait shift/setoran tidak bisa ditolak melalui aksi ini. Untuk transaksi yang sudah diproses, koreksi harus mengikuti prosedur koreksi/pembatalan yang berwenang, bukan mengubah status secara paksa.
- `node tests/transaction-rejection.test.cjs` memverifikasi pembatasan aktor, guard status/proses, alasan wajib, audit, notifikasi, agregat laporan, arsip tanpa QR aktif, scan Amil lintas sumber, dan keberhasilan pembuatan ulang transaksi bagi Muzakki yang sama.
- Seluruh `node --test tests/*.test.cjs` lulus 31/31 suite; pemeriksaan sintaks seluruh file JavaScript juga lulus.

## Halaman error dan kondisi offline — 3 Desember 2026

- Delapan keadaan error dirender melalui modul presentasi yang dimuat setelah seluruh renderer aplikasi. Tampilan mengikuti identitas SiZisNur, preferensi tema, dan layout responsif.
- Render boundary menangkap kegagalan render menjadi halaman 500 yang generik; pesan exception tidak disajikan kepada pengguna. Error runtime global juga diarahkan ke tampilan 500.
- Navigasi yang ditolak tetap mengikuti `can()` dan hanya mengubah feedback menjadi 401/403. Aksi login menggunakan hook logout yang sudah ada; draft modal disimpan sebelum error ditampilkan.
- URL Portal Publik yang bersifat network-only diarahkan ke halaman Offline saat fetch gagal dan shell sudah tersedia pada cache. Navigasi lokal lain tidak otomatis diblokir saat offline karena prototype masih mendukung operasi lokal.
- `node tests/error-pages.test.cjs` dan `node --test tests/*.test.cjs` lulus; total 28/28 pengujian. UI ini belum menghasilkan HTTP status; mapping status production, autentikasi/RBAC server-side, `Retry-After`, rate limit, logging, dan idempotensi wajib dilaksanakan pada server/API. Lihat `docs/ERROR_PAGES.md`.

## Audit pembersihan arsitektur — 2 Desember 2026

- Renderer HTML lama yang sudah digantikan V5 dipangkas menjadi fallback ringan; renderer V5 dan halaman core yang masih aktif tetap dipertahankan.
- Helper tanpa pemanggil, fungsi placeholder kosong, dan variabel yang tidak digunakan dihapus.
- Sinkronisasi antar-tab diperbaiki agar menerima schema database V5 dan mengabaikan payload schema V4 yang sudah usang. Hook `onDatabaseReplace` memperbarui referensi objek database di renderer V5, konsol platform, portal publik, dan autentikasi.
- Tidak ada modul JavaScript atau aset utuh yang dihapus: seluruh script terhubung ke `index.html`, dependensi shell/offline atau fallback QR, dan gambar PWA masih dirujuk manifest. Purge selector CSS tidak dilakukan karena class dapat dibangkitkan dari template dan komponen dinamis.
- `node tests/architecture-cleanup.test.cjs` — Lulus. Seluruh 26 suite dan pemeriksaan sintaks 13 file JavaScript juga lulus.
- Batas audit: pengujian dilakukan pada source prototype dan harness otomatis; belum mencakup pengukuran coverage browser nyata atau analisis visual seluruh kombinasi halaman/role.


## Keputusan stakeholder — tanggungan keluarga Muzakki — 3 Desember 2026

- `tests/muzakki-registration.test.cjs`: memastikan form registrasi akun Muzakki global tetap tidak memuat panel tanggungan; form Data Muzakki/konter mendukung mode bernama dan jumlah saja; data disimpan pada person; transaksi Fitrah memakai jumlah tersebut.
- `tests/public-intake.test.cjs`: memastikan Formulir Publik menampilkan panel tanggungan, mempertahankan input melewati OTP, menyimpan dua mode ke person dan menyinkronkan total jiwa Fitrah lintas uang/beras. Uji juga fallback data person dan validasi jumlah rincian media.
- `tests/transaction-calculator.test.cjs`: memastikan jumlah seluruh baris Fitrah sama dengan target tanggungan dan menolak ketika jumlah rincian Fitrah lebih banyak daripada target.
- `tests/role-guides.test.cjs`: memastikan panduan role tetap dapat dirender setelah penjelasan input tanggungan diperbarui.

Hasil suite keseluruhan pada 3 Desember 2026 setelah penyelarasan dokumentasi dan teks panduan dalam aplikasi: **28/28 lulus**. Pemeriksaan sintaks juga lulus untuk 13 file JavaScript pada `js/` dan 1 `service-worker.js`. Tautan Markdown lokal dalam dokumentasi diperiksa dan seluruhnya valid. UAT visual/browser nyata belum dilaksanakan oleh tes mock dan masih diperlukan sebelum penggunaan produksi.

## Cakupan yang diperiksa oleh test otomatis

- Schema demo V5 dan matriks akses tujuh role, diverifikasi pada dataset An-Nur dan Multi-Lembaga.
- Pilihan awal Login sebagai Muzakki atau Login sebagai Panitia; form email/password, pembatasan akun antar-role, dan halaman Akses Demo Langsung terpisah.
- OTP autentikasi akun pada registrasi Muzakki, pengajuan lembaga, login saat kontak belum diverifikasi, perubahan/verifikasi kontak akun, penggantian password, dan pemulihan password dari login maupun pengaturan akun. Challenge menguji kedaluwarsa 5 menit, batas 5 percobaan, maksimum 3 kirim ulang dan cooldown 30 detik; kode simulasi tidak dikirim ke provider.
- Halaman Akun & Keamanan pada akun Muzakki dan seluruh role lembaga, serta integrasi pengaturan akun root; perubahan email/HP tidak disimpan sebelum kontak yang berubah diverifikasi.
- Hash kredensial PBKDF2 browser-side, registrasi Muzakki tanpa lembaga, pengajuan lembaga tanpa membuat akun Panitia, pembuatan Admin awal setelah disetujui root, serta penggantian password sementara pada login pertama.
- Registrasi mandiri Muzakki hanya menyimpan nama lengkap, nomor HP, email, dan alamat; akun awal tidak diberi lembaga, person, kartu Muzakki, atau membership sampai pemilihan lembaga dari dalam akun.
- Halaman operasional yang dapat dirender per role dan halaman yang ditolak; Admin tidak melihat menu khusus Amil, Bendahara, Relawan, atau Pengurus.
- Panduan penggunaan untuk tujuh role, termasuk diagram alur, checklist awal, tutorial per menu, langkah bernomor, ilustrasi UI, FAQ, navigasi cepat, dan formulir feedback.
- Palet global alert dan toast pada light/dark mode, termasuk default, warning, danger, success, info, dan neutral, dengan rasio kontras minimum WCAG AA 4,5:1.
- Token tema UI global untuk badge status, label serta input form, aksi berbahaya, progres, panel pemindaian QR, preview panduan, panel hasil panduan, dan aksen teks pada dark mode.
- Hapus seluruh data yang hanya menyisakan Root, tidak membangkitkan ulang akun Relawan yatim setelah reload, alert pada halaman Muzakki ketika belum ada lembaga, dan pembuatan induk Master Wilayah untuk lembaga baru.
- Paginasi bersama pada seluruh tabel data, termasuk lembaga yang terhubung pada akun Muzakki: sepuluh baris per halaman, kontrol navigasi, batas halaman, tabel kosong, dan kompatibilitas daftar audit serta laporan.
- Direktori Muzakki dan calon/penerima Mustahik: filter Warga daerah/Non-daerah, RW/RT tenant aktif, asnaf hasil klasifikasi, dan status verifikasi; pencarian/reset, pemakaian helper paginasi, serta isolasi baris/master wilayah/state antar-tenant.
- Dashboard Muzakki hanya menampilkan catatan milik akun sendiri, memisahkan status pengesahan Amil dari rekonsiliasi Bendahara, serta menampilkan riwayat sesuai membership lintas periode/lembaga. Akses dashboard agregat panitia ditolak.
- Tabel zakat periode berjalan menampilkan tombol pembukaan bukti/QR untuk setiap transaksi aktif. Pembatalan hanya tersedia bagi transaksi self-service Pending yang tidak mempunyai penanda Amil, Operator, shift, atau berita acara. Pembatalan menyimpan alasan, aktor, waktu, audit, dan status batal; QR record batal tidak lagi ditampilkan sebagai kode yang dapat dipindai.
- Hash SHA-256 yang sesuai vektor uji `abc` serta deteksi perubahan detail audit.
- Pelacakan Shift Amil: pencatatan otomatis dari tombol Mulai Shift, pengaitan transaksi ketika berstatus Paid, rekap uang/beras dan hitungan per shift, akses per Amil, tampilan seluruh tenant aktif untuk Admin/Pengurus, filter/sortir, ekspor CSV/XLSX, dan penutupan saat logout/pergantian akun/pagehide.
- Portal Zakat Publik: tautan opaque per tenant/periode, pembatasan role Admin/Amil/Operator, QR banner dan WhatsApp share, formulir publik tanpa login, OTP 6 digit yang ditampilkan di browser sebagai demo, pencocokan identitas tanpa auto-merge, input tanggungan opsional mode bernama/jumlah privat, penyimpanan identitas, sinkronisasi jiwa Fitrah, transaksi Pending, pencegahan transaksi unpaid ganda, bukti, pembatalan dengan alasan dan audit, serta larangan pembatalan setelah diproses.
- Cetak Thermal 80 mm memakai jendela khusus selebar 460 px untuk pratinjau roll, aturan `@page size: auto` di `<head>` yang mengikuti media pada driver, konten 74 mm, font monospace yang diperbesar, QR 28 mm, dan toolbar layar yang disembunyikan saat cetak; Cetak/Simpan PDF tetap memakai layout halaman normal.
- Modul transaksi terpadu dipakai oleh Operator/Amil, Muzakki, dan formulir publik. Satu pembayar dapat menginput maksimal tujuh kombinasi unik: Fitrah uang, Fitrah beras, Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Pemilih menonaktifkan kombinasi yang sudah dipakai, tombol tambah memilih kombinasi yang belum dipakai, dan Hapus baris membebaskan pilihan. Mesin transaksi menolak duplikasi dan batas lebih dari tujuh. Kewajiban positif tidak boleh dibayar kurang; kelebihan Fitrah/Maal/Profesi/Fidyah/Kafarat hanya dialihkan ke Infak/Sedekah pada media yang sama. Total uang/beras terpisah, satu nomor/QR/struk, dan detail satuan pada struk tetap dipakai. Total jiwa Fitrah pada konter/publik diselaraskan dengan `familyDependents`; transaksi mandiri menggunakan `households`. Total rincian jiwa Fitrah tidak boleh melampaui tanggungan. Baris Infak/Sedekah turunan dari pengalihan tidak menghabiskan kuota tujuh input.
- Bidang rincian transaksi hanya ditampilkan dan diaktifkan sesuai jenis yang dipilih. Maal/Profesi memakai input dasar nilai yang spesifik; Fidyah/Kafarat memakai kuantitas yang tepat; Infak/Sedekah tidak menampilkan input harta, periode, haul, kafarat, atau media yang tidak relevan.
- Konfirmasi kelebihan pembayaran seragam pada tiga kanal; domisili warga daerah memakai RW/RT Master Wilayah Lembaga dengan filter RT per RW, sedangkan Non-daerah tidak memerlukan RW/RT.
- Input Rupiah menggunakan pemisah titik ribuan sejak nilai awal dan saat diketik; input kilogram memakai koma desimal.
- Status Paid/terverifikasi ditampilkan sebagai riwayat dan tidak dianggap sebagai transaksi unpaid yang mengunci formulir baru; status Pending tetap menghalangi transaksi ganda.
- Preset An-Nur dan Multi-Lembaga menjaga profil, akun lembaga, Muzakki, Mustahik, aturan/tarif, dan master wilayah yang tersedia, sementara periode aktif/draf, transaksi, setoran, alokasi, penyaluran, dan data workspace terkait dimulai kosong. Dataset Mustahik sintetis tetap 129 data dengan komposisi 21 Fakir, 103 Miskin, 5 Mualaf; preset multi-tenant memiliki dua profil (An-Nur dan Al-Hikmah) tanpa pengajuan contoh.
- Formula skor, ambang klasifikasi, dan perbedaan cache/formula workbook row 16.
- Angka penerimaan workbook serta total alokasi Tahap 1 dan Tahap 2 sebesar Rp148.287.500 dan 1.882,6 kg.
- Batas persetujuan dan reservasi Mustahik pada alokasi.

## Batas hasil QA

Tes Node menggunakan mock browser dan tidak membuktikan kelayakan produksi. Tampilan pratinjau thermal sudah dibatasi ke lebar roll dan deklarasi ukuran halaman diverifikasi secara struktural; hasil akhir tetap bergantung pada driver printer dan opsi paper size di Microsoft Edge. Pengujian manual end-to-end di browser nyata, kamera pada HTTPS, printer thermal, perangkat offline, integrasi API, aksesibilitas, pengujian beban, penetration test, backup/restore, serta UAT dengan stakeholder belum dilakukan.

Tidak ada backend atau endpoint sinkronisasi yang disertakan. OTP email dan WhatsApp Reverse OTP untuk autentikasi akun/Portal Publik hanya disimulasikan di browser; email menampilkan kode pada pop-up sementara, sedangkan kode Reverse OTP ditampilkan di halaman dan dikirim pengguna melalui kanal pesan simulasi. Tidak ada pesan email/WhatsApp sungguhan yang dikirim dan SMS bukan kanal OTP. Challenge serta status verifikasi berada di localStorage dan bukan bukti kepemilikan kontak yang aman. QR/banner pada prototype tidak menyinkronkan perangkat warga dengan perangkat petugas. Pusat notifikasi otomatis hanya membentuk antrean lokal per kanal; tidak ada endpoint pengiriman yang dipanggil oleh halaman Admin. Persetujuan WhatsApp transaksional harus dicatat terpisah dari persetujuan data umum. Guardrail lokal maksimum 50 job per hari per lembaga dan jeda tetap 30 menit per penerima belum menggantikan enforcement backend. SMS bukan kanal verifikasi. Hash audit pada localStorage bukan audit immutable. Jangan memasukkan data pribadi atau transaksi nyata.

Lihat `docs/TRANSAKSI_TERPADU_MULTI_JENIS.md` untuk rincian alur transaksi bersama, `SKENARIO_UAT.md` untuk prosedur uji manual, `PORTAL_ZAKAT_PUBLIK_EVALUASI.md` untuk langkah evaluasi serta checklist keamanan produksi, dan `CAKUPAN_FITUR.md` untuk pemetaan fitur serta batasannya.

## Pemeriksaan alert dan toast pada light/dark mode — 13 November 2026

- Alert global memiliki warna teks eksplisit dan pasangan warna latar/teks untuk varian default, warn, danger, ok/success, info, serta light/neutral.
- Toast memiliki palet terpisah untuk default, success, info, warning, dan error.
- Tes otomatis `node tests/dark-alerts.test.cjs` memeriksa keberadaan token warna kedua tema dan rasio kontras teks terhadap latar minimal 4,5:1 (WCAG AA) untuk semua varian yang diuji.
- Cakupan stylesheet global berlaku pada dashboard, form, modal, panduan role, laporan, halaman prototype, dan halaman lain yang menggunakan komponen `.alert` atau `.notice`.
- Nama cache service worker dinaikkan agar stylesheet baru diambil sesudah deployment.

## Pemeriksaan UI global pada light/dark mode — 13 November 2026

- Memisahkan aksen teks dari warna utama tombol/latar agar teks tautan, tab aktif, aksen panduan, dan indikator tidak menggunakan hijau gelap yang kehilangan kontras di Dark Mode.
- Memperbarui pasangan warna badge status, label dan kontrol form, placeholder, tombol berbahaya, indikator progres, panel scan Amil/Relawan, serta komponen panduan.
- Mengubah preview ilustrasi menu pada panduan menjadi bidang gelap yang mengikuti tema aktif, dengan teks utama dan sekunder yang terbaca.
- Panel hasil yang diharapkan memakai palet sukses semantik yang sama dengan Light/Dark Mode.
- Preview struk tetap putih sebagai representasi dokumen cetak. Landing page yang telah disetujui tetap terisolasi dari tema dashboard.
- Tes otomatis `node tests/dark-ui-theme.test.cjs` memvalidasi keberadaan selector dan rasio kontras token utama minimal 4,5:1.
- Build standalone dibuat ulang dan cache service worker dinaikkan ke `sizisnur-shell-v5-20261113-dark-ui2`.

## Pemeriksaan paginasi data — 13 November 2026

- Semua tabel bersama `table()` / `A.table()` menggunakan ukuran halaman 10. Tabel dengan 10 baris atau kurang tidak menampilkan kontrol.
- Tes helper mencakup 23 record yang terbagi menjadi 10 + 10 + 3, batas halaman, daftar kosong, dan batas tepat 10 baris.
- Pencarian dan filter menghasilkan dataset baru yang dipaginasi dari hasil filter. Kontrol halaman memperbarui satu tabel tanpa memuat ulang halaman.
- Daftar audit penuh diberikan ke tabel, tanpa pemotongan 150 record.
- CSV/XLSX tetap mengekspor sumber data lengkap; PDF laporan dibuat dari seluruh `reportRows()` pada filter aktif.
- `node tests/pagination.test.cjs` lulus, termasuk render HTML untuk halaman pertama/kedua, jumlah baris, daftar kosong, dan daftar pendek.
- Uji browser interaktif/headless belum dapat diselesaikan pada lingkungan ini karena kebijakan lingkungan eksekusi memblokir navigasi browser ke file lokal dan server localhost. Uji klik paginasi, responsivitas pada perangkat nyata, dan UAT tetap perlu dilakukan di browser pengguna.

## Perapian status Dashboard — 13 November 2026

- Role aktif, status Online/Offline, mode penyimpanan lokal/server, serta antrean lokal kini ditampilkan dalam kelompok yang terpisah pada kartu hero Dashboard.
- Status koneksi berubah mengikuti event browser `online` dan `offline`; jumlah antrean dihitung khusus lembaga aktif.
- Panel status memiliki penyesuaian breakpoint desktop, tablet, dan ponsel serta label status yang diumumkan melalui `aria-live`.
- Tes `node tests/dashboard-status.test.cjs` memeriksa markup, pembaruan status, mode penyimpanan, dan isolasi hitungan antrean per lembaga.
- Seluruh tujuh suite tes proyek lulus setelah perubahan dan HTML standalone dibuat ulang.

## Pembaruan dashboard analitik — 13 November 2026

- Ringkasan dashboard mengembalikan penerimaan uang/beras tercatat, Muzakki terdaftar, jiwa Zakat Fitrah (Muzakki dan tanggungan; tidak mencampur hari Fidyah/kasus Kafarat), serta penyaluran uang/beras.
- Grafik enam kategori memiliki filter media Uang/Beras dan status Terverifikasi/Tersalurkan; tidak ada lagi filter kategori dropdown.
- Grafik Terverifikasi menggunakan transaksi yang tertaut pada berita acara setoran dengan status `terverifikasi`. `Paid` tetap berarti pembayaran disahkan Amil dan belum otomatis terverifikasi Bendahara.
- Grafik Tersalurkan menggunakan record distribusi yang berstatus `tersalurkan`. Kategori hanya dipakai jika rincian kategori eksplisit dan jumlah rinciannya cocok dengan total uang serta beras; data tanpa rincian atau rincian tidak lengkap ditampilkan pada `Belum dipetakan`.
- Panel Status Distribusi dan Transaksi Terbaru tersedia kembali. Alur dashboard berubah sesuai role aktif.
- Tes baru mencakup skenario bahwa transaksi `paid` tanpa berita acara terverifikasi tidak masuk grafik Terverifikasi, dan distribusi lama tidak dipaksakan ke kategori tertentu.
- Batasan tetap: data lokal prototype bukan sumber real-time lintas perangkat; status produksi harus divalidasi ulang di backend.

## Dashboard pribadi Muzakki — 13 November 2026

- `node tests/muzakki-dashboard.test.cjs` lulus untuk sesi default Muzakki, larangan akses dashboard agregat, transaksi milik sendiri, status berita acara Bendahara, dan riwayat lintas periode.
- Tes memastikan transaksi Muzakki lain pada lembaga yang sama tidak tampil di dashboard pribadi.
- Tes mengganti status berita acara dari `terverifikasi` menjadi `kas_diterima` dan memastikan label menjadi Belum terverifikasi.
- Status personal menggunakan relasi berita acara setoran sebagai bukti rekonsiliasi. Status transaksi `terverifikasi` tanpa berita acara terverifikasi tidak otomatis dianggap lulus rekonsiliasi.
- Pembukaan dan unduhan struk untuk role Muzakki juga dibatasi pada transaksi yang terkait akun atau membership pribadi.

## Verifikasi revisi rincian transaksi — 4 Desember 2026

- Aturan maksimum tujuh kombinasi unik diterapkan pada pemilih rincian dan mesin transaksi bersama. Fitrah uang dan Fitrah beras adalah dua kombinasi terpisah; kategori/media yang sudah dipakai tidak dapat dipilih ulang. Menghapus baris membebaskan kombinasinya.
- Sinkronisasi total jiwa Fitrah uang/beras tetap mengikuti tanggungan person dan divalidasi ulang saat submit; total yang melebihi tanggungan ditolak. Batas khusus Mustahik terverifikasi pada input konter tetap dipertahankan.
- Kewajiban positif harus dibayar minimal sebesar nilai kewajiban. Selisih lebih dari Fitrah, Maal, Profesi, Fidyah, atau Kafarat wajib dialihkan menjadi Infak/Sedekah dengan media yang sama melalui konfirmasi. Kewajiban nol tidak memicu batas minimum atau pengalihan otomatis. Baris Infak/Sedekah turunan tidak menghabiskan kuota tujuh kombinasi input.
- `node --test tests/*.test.cjs`: **28/28 pengujian lulus**. `node --check` lulus untuk 13 file `js/*.js` dan `service-worker.js`. Pemeriksaan role guide: 7 role, 63 tutorial menu, 340 langkah, 63 ilustrasi UI.
- UAT visual/browser nyata masih perlu dilakukan sebelum pemakaian operasional. Prototype menyimpan data lokal; validasi dan otorisasi sisi server tetap diperlukan pada implementasi produksi. Keputusan detail tercatat pada `docs/KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md`.

## Pemulihan kalkulator dan pemisahan kelebihan pembayaran — 13 November 2026

- Kalkulator bersama digunakan oleh form transaksi self-service Muzakki serta form konter Operator/Amil.
- Admin mengelola tarif fitrah uang/beras, fidyah, biaya makan kafarat, nisab emas, harga emas, nisab profesi bulanan, dan kadar zakat pada setiap lembaga.
- Kalkulasi otomatis mencakup fitrah, maal (harta bersih agregat dengan nisab/haul umum), profesi (mode bulanan/tahunan), fidyah, dan kafarat. Kasus kafarat bertahap memerlukan konfirmasi ketidakmampuan tahapan sebelumnya sebelum opsi 60 orang dihitung.
- Pada revisi 13 November 2026, kelebihan Fitrah, Maal, dan Profesi dapat dialihkan menjadi Infak/Sedekah pada media yang sama setelah persetujuan. Kelebihan Fidyah/Kafarat belum direklasifikasi otomatis pada versi historis tersebut. Aturan ini kemudian diperbarui melalui keputusan stakeholder 4 Desember 2026; lihat `docs/KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md`.
- Tes `node tests/transaction-calculator.test.cjs` mencakup nilai contoh Rp45.000 kewajiban dan Rp50.000 pembayaran yang menghasilkan Rp45.000 zakat dan Rp5.000 Infak/Sedekah bila pengguna menyetujui.
- Semua test `tests/*.test.cjs` dan `node --check` lulus pada revisi ini. Build standalone dibuat ulang. Uji browser headless belum dinyatakan lulus; UAT interaktif di browser pengguna masih diperlukan.

## Penyelarasan istilah antarmuka — 14 November 2026

- Menggunakan **Lembaga** pada menu, judul halaman, label formulir, Portal Publik, konsol Admin SiZisNur, panduan, dan pesan validasi.
- Menambahkan `docs/GLOSARIUM_TERMINOLOGI.md` untuk menyamakan istilah Admin Lembaga, Admin SiZisNur, dan Portal Publik.
- Nama teknis internal seperti `tenantId`, `db.tenants`, rute/event internal, dan format identitas QR tetap dipertahankan untuk kompatibilitas.
- Seluruh 12 suite pengujian yang tersedia lulus setelah ekspektasi teks antarmuka diperbarui. Build HTML standalone berhasil dibuat ulang.

## Portal Zakat Publik & Pendataan Mandiri — 15 November 2026

- Menambahkan halaman manajemen **Formulir Publik & QR Warga** khusus role Admin, Amil, dan Operator. Tautan terikat pada satu Lembaga dan periode aktif, dapat dibagikan melalui WhatsApp, dipratinjau, dicetak menjadi banner, serta dicabut.
- Menambahkan rute formulir publik tanpa login, identitas (nama, HP, email opsional, alamat, domisili), checkbox persetujuan evaluasi, dan OTP demo 6 digit yang hanya ditampilkan di browser. Kode berlaku 5 menit, maksimal 5 percobaan, dan sesi verifikasi berlangsung 10 menit. Tidak ada OTP nyata yang dikirim.
- Pencocokan identitas dibatasi pada tenant/periode dari link, menormalisasi nomor/email, mencocokkan nama, dan menghentikan kasus ambigu tanpa auto-merge. Sebelum verifikasi kontak, halaman tidak menampilkan catatan transaksi pribadi.
- Formulir menggunakan kalkulator zakat tenant yang sama dan membuat transaksi `source=public-intake`, `status=pending`, lengkap dengan person/kartu Muzakki, nomor PU, notifikasi lokal, audit, dan QR/struk rencana.
- Pending menjadi kondisi unpaid yang memblokir transaksi ganda. Bukti transaksi dapat dibuka kembali. Pembatalan hanya tersedia untuk Pending mandiri yang belum diproses petugas/setoran, dengan alasan, konfirmasi, pencatatan audit, dan tanpa menghapus record. Paid/riwayat yang selesai tidak memblokir rencana baru.
- Service worker tidak menyimpan URL yang berisi parameter token `portal` di cache shell. Cache dinaikkan ke `sizisnur-shell-v5-20261117-remove-legacy-tercatat-status`.
- `node tests/public-intake.test.cjs` dan seluruh 18 suite `tests/*.test.cjs` lulus; `node --check js/public-intake.js` lulus; build standalone menghasilkan HTML mandiri.
- Batasan: `localStorage` hanya pada browser saat ini. QR yang dibuka pada perangkat berbeda tidak dapat mengakses database demo petugas. OTP hanya tampilan simulasi, tidak dikirim ke provider. Jangan masukkan PII atau transaksi nyata. Dokumen lengkap tahap implementasi, batasan, dan checklist keamanan produksi tersedia pada `docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md`.

## Cetak struk thermal 80 mm — 15 November 2026

- Memperbaiki tombol **Cetak thermal 80 mm** yang sebelumnya memanggil helper `makeReceiptPrint` yang tidak tersedia setelah renderer struk disatukan. Kini helper didefinisikan kembali pada lapisan V5 dan menggunakan `A.receiptHtml(tx)` / `receiptPrintHtmlV5(tx)` sebagai sumber konten yang sama dengan PDF.
- Layout thermal menetapkan ukuran halaman 80 mm, margin 3 mm, lebar konten 74 mm, QR 35 mm, dan seluruh rincian multi-jenis/multi-media.
- `node tests/receipt-printing.test.cjs` lulus: aksi thermal membuka jendela cetak, mencakup transaksi Fitrah uang + Fitrah beras + Fidyah dan token QR; aksi PDF tetap memakai layout normal serta renderer yang sama.
- Jumlah suite otomatis menjadi 18/18. Pengujian fisik dengan printer thermal dan driver tertentu tetap perlu dilakukan saat UAT perangkat.
- Service worker dinaikkan ke `sizisnur-shell-v5-20261115-shared-transaction-multi-line-v4-thermal-print-fix` agar browser mengambil JS terbaru.

## Pemisahan registrasi mandiri Muzakki dan pendaftaran lembaga — 15 November 2026

- Form registrasi mandiri berisi empat input wajib: nama lengkap, nomor HP, email, dan alamat lengkap. Tidak ada pilihan lembaga, Daerah, RW/RT, atau persetujuan lembaga pada tahap registrasi.
- Akun baru disimpan tanpa `tenantId`, person, kartu Muzakki, dan `muzakkiMemberships`. Dashboard pribadi menampilkan status Belum terhubung.
- Menu Layanan Mandiri menampilkan aksi Pilih lembaga. Saat pengguna memilih lembaga aktif, sistem meminta domisili, alamat untuk lembaga, serta persetujuan penggunaan data.
- Person, kartu digital, dan membership dibuat pada tahap penghubungan. Kontak yang cocok tidak dipakai untuk mengklaim data walk-in yang belum diverifikasi.
- `node tests/muzakki-registration.test.cjs` dan seluruh suite `node --test tests/*.test.cjs` lulus.
- Catatan historis: pada rilis saat itu artefak HTML satu-file dibuat ulang; mekanisme distribusi tersebut sudah dihapus pada revisi 23 November 2026.

## Kebijakan verifikasi transaksi — 23 November 2026

- Masa berlaku seluruh transaksi zakat berstatus `pending` adalah maksimal 2 jam sejak `createdAt` atau sampai periode ditutup, mana yang lebih dahulu. Tenggat dan instruksi menuju meja Amil tampil pada formulir bersama, notifikasi, ringkasan transaksi publik, struk digital, struk thermal, dan hasil verifikasi QR publik.
- Pemeriksaan kedaluwarsa dijalankan saat daftar transaksi dibuka, QR dipindai, struk dibuka, dan pengesahan dikirim. Tenggat yang sudah lewat mengubah status menjadi `expired`; Amil tidak dapat mengesahkan transaksi tersebut.
- Data Pending lama pada database lokal, preset/reset, dan backup impor dinormalisasi berdasarkan waktu pembuatan asli. Backup lama yang hanya menyimpan tenggat 24 jam tetap dihitung dari waktu pembuatan lama, bukan dari waktu impor.
- Distribusi HTML satu file dan skrip pembangunnya dihapus. Aplikasi web dan PWA tetap tersedia melalui folder project; `display: standalone` pada manifest tetap dipertahankan sebagai mode tampilan PWA, bukan build satu file.
- Cache service worker dinaikkan ke `sizisnur-shell-v5-20261123-transaction-ttl-2h-no-standalone` agar browser mengambil source terbaru.

## Pembaruan tiket bantuan lintas Lembaga — 25 November 2026

- `tests/support-tickets.test.cjs` memverifikasi pembuatan tiket oleh pengguna tenant, pencatatan identitas dan `tenantId`, inbox root lintas tenant, tampilan asal Lembaga, balasan Admin SiZisNur, balasan lanjutan tenant, transisi status, serta audit dan antrean sinkronisasi lokal.
- Tes isolasi memastikan role non-Admin hanya melihat tiket miliknya, Admin Lembaga dapat melihat tiket dalam tenant yang sama, dan root dapat melihat tiket semua tenant.
- Seluruh 22 berkas `tests/*.test.cjs` lulus pada verifikasi 27 November 2026; `node --check` juga lulus untuk `js/revision-v5.js` dan `js/platform-admin.js`.
- Hasil di atas adalah pengujian otomatis prototype lokal, bukan uji otorisasi backend atau pengujian multi-perangkat produksi.

## Opsi unggah gambar untuk scan QR — 1 Desember 2026

- `node tests/qr-image-upload.test.cjs` — Lulus: validasi tipe file, batas 10 MB, resolusi maksimum, satu QR per gambar, isi QR, pelepasan bitmap, pemicu file picker, serta cakupan seluruh lima area scan kamera.
- Pembacaan gambar tetap menggunakan pemeriksaan token/tenant/status/OTP/batch dari masing-masing modul; tes struktural memastikan handler upload meneruskan hasil decode ke jalur validasi lama.
- Seluruh file diproses lokal pada browser. Tidak ada upload backend atau penyimpanan gambar.

Batas: test menggunakan mock `BarcodeDetector` dan `createImageBitmap`; UAT gambar nyata (foto, screenshot, crop, pencahayaan, ukuran file) harus dilakukan pada browser target. Browser tanpa `BarcodeDetector` tetap dapat memakai input token manual.

## Identitas Muzakki dan Kartu QR per Lembaga — 1 Desember 2026

- `node tests/muzakki-registration.test.cjs` — Lulus: akun global tidak membuat person/kartu/membership; kontak duplikat pada tenant ditolak; setelah record walk-in diperbaiki ke kontak unik, membership, kartu tenant-scoped dan simulasi pesan berisi QR dibuat.
- `node tests/public-intake.test.cjs` — Lulus: Formulir Publik memuat input/scan QR kartu; OTP tetap wajib setelah scan; kartu tenant lain ditolak; identitas baru dan kartu diterbitkan setelah OTP; simulasi popup dan pesan gambar QR tercatat.
- `node tests/role-guides.test.cjs` — Lulus: panduan tujuh role, termasuk Admin Kartu Digital, Muzakki Kartu, Input Konter Operator, dan bantuan konter Amil.
- Pemeriksaan sintaks `node --check js/revision-v5.js` dan `node --check js/public-intake.js` — Lulus.

Batas: tes menggunakan mock browser. Kamera QR, hasil gambar PNG, dialog Save as PDF, dan rendering lintas perangkat masih memerlukan UAT manual pada browser nyata. Pesan WhatsApp/email belum dikirim; `simulasi-terkirim` adalah state lokal prototype saja.


## Verifikasi tambahan kartu Muzakki — 1 Desember 2026

- Daftar Admin menggabungkan record kartu dan membership lembaga agar anggota lama yang belum memiliki record kartu tetap muncul dengan status **Belum ada kartu** dan dapat menerbitkan kartu dari aksi **Kartu QR**.
- Pencarian konter menerima nama, nomor HP (termasuk variasi format angka), email, ID person, ID kartu, dan kode kartu. Cakupan pencarian hanya person pada lembaga aktif.
- Scan/pencarian token QR konter memvalidasi ID lembaga penerbit; token lintas lembaga ditolak.
- Ekspor PNG memakai QR yang sama dengan kartu; opsi PDF membuka dialog cetak browser untuk disimpan sebagai PDF.
- Tes otomatis menguji alur data, pembatasan tenant, penerbitan, notifikasi simulasi, dan OTP. Kamera perangkat, hasil cetak/PDF lintas browser, serta tampilan PNG pada perangkat nyata tetap memerlukan UAT manual.


## Pemisahan transaksi Mustahik, Muzakki, dan Mufdi/Munfiq — 4 Desember 2026

- Input konter menampilkan identitas Muzakki dan Mustahik dalam pemilih yang sama. Record Mustahik berstatus `terverifikasi` membatasi jenis transaksi ke Fidyah, Kafarat, dan Infak/Sedekah; kategori zakat disembunyikan dari dropdown dan ditolak lagi pada submit. Calon Mustahik/record ditolak tidak otomatis diperlakukan sebagai penerima terverifikasi.
- Transaksi konter menyimpan `payerType`. Komposisi yang memuat jenis zakat masuk daftar Muzakki; komposisi tanpa zakat masuk daftar Mufdi/Munfiq. Halaman transaksi menampilkan kedua kelompok secara terpisah, termasuk empty state dan kolom Sumber Input.
- Struk layar/thermal/PNG dan verifikasi Amil menggunakan label pihak yang sesuai; kuantitas Fidyah/Kafarat memakai hari/kasus dan transaksi tanpa unit tidak mendapat label jiwa. State machine Pending–QR–Amil, shift, setoran, rekonsiliasi, dan kalkulator bersama untuk Mandiri/Publik dipertahankan.
- `node tests/muzakki-registration.test.cjs`, `node tests/transaction-calculator.test.cjs`, `node tests/transaction-line-adaptivity.test.cjs`, serta seluruh `node --test tests/*.test.cjs` — Lulus; total 28/28 pengujian.
- Batas: validasi ini masih berada di browser prototype. Backend produksi tetap harus mengulang validasi kategori berdasarkan `tenantId`, status verifikasi Mustahik, dan komposisi rincian sebelum membuat transaksi.


## Filter Diterima pada Grafik Penerimaan — 4 Desember 2026

- Menambahkan opsi **Diterima** berdampingan dengan **Terverifikasi** dan **Tersalurkan** pada Grafik Penerimaan per Kategori.
- Grafik Diterima memakai transaksi yang telah melewati pengesahan Amil: status `paid` dan status proses lanjutannya (`disetor`, `kas_diterima`, `terverifikasi`). Nilai tetap terhitung saat transaksi bergerak ke proses Bendahara; Pending, batal, dan kedaluwarsa tidak dihitung.
- Grafik Terverifikasi tidak berubah: hanya transaksi yang tercantum pada berita acara setoran berstatus `terverifikasi`. Grafik Tersalurkan tetap berasal dari record distribusi `tersalurkan` dan mempertahankan validasi kelengkapan rincian kategori.
- Filter media **Uang/Beras** tetap bekerja untuk semua pilihan status. Pemilihan filter hanya mengubah agregasi grafik; tidak mengubah transaksi, setoran, shift, jurnal, ataupun status bisnis.
- `node tests/dashboard-analytics.test.cjs` — Lulus: agregasi kategori Diterima untuk uang/beras, kelanjutan status Paid ke serah terima Bendahara, pemisahan sumber Terverifikasi/Tersalurkan, dan perlindungan regresi grafik lama.
- Pemeriksaan `node --check` seluruh `js/*.js` dan `service-worker.js`, serta seluruh tes `tests/*.test.cjs` — Lulus pada verifikasi proyek ini.


## Penyesuaian kontak identitas konter, akun mandiri, dan formulir publik — 4 Desember 2026

- Input identitas dan transaksi konter Operator/Amil menerima email dan nomor HP kosong sekaligus. Kontak yang diisi tetap divalidasi format dan keunikannya pada lembaga aktif. Kartu identitas lokal tetap dapat diterbitkan tanpa menciptakan kanal pesan eksternal palsu.
- Perubahan data Muzakki terdaftar melalui submit transaksi konter memerlukan konfirmasi tambahan; membatalkan konfirmasi membatalkan penyimpanan transaksi dan perubahan identitas. Konfirmasi hanya diterapkan pada jalur konter.
- (Perilaku yang diuji pada 4 Desember 2026; **telah digantikan pada 14 Desember 2026**) Registrasi akun Muzakki mandiri dan Formulir Publik mewajibkan minimal satu kontak valid. Pada snapshot saat itu, setiap kontak yang diisi menjalani OTP simulasi. Implementasi terkini hanya membuat satu challenge untuk kanal pilihan email atau WhatsApp.
- Input nomor HP bertipe tel dibersihkan dari karakter selain digit dan pemisah yang diperbolehkan saat input/paste. Validasi submit menolak format atau panjang digit yang tidak sesuai. Input email divalidasi sebagai alamat email.
- Cakupan tes diperluas pada `tests/authentication.test.cjs`, `tests/muzakki-registration.test.cjs`, dan `tests/public-intake.test.cjs`; suite penuh dijalankan kembali setelah perubahan.

Catatan historis 4 Desember 2026: validasi OTP berjalan browser-lokal. Sejak pembaruan 14 Desember, email menampilkan OTP melalui pop-up pesan simulasi sementara dan WhatsApp memakai Magic Link tanpa input kode; keduanya tetap tidak mengirim pesan provider sungguhan. SMS tidak didukung untuk verifikasi.
 Regresi baru mencakup kandidat nama sama/mirip, isolasi tenant, masking kontak/alamat, aturan nama panggilan per nama lengkap, join Muzakki, formulir publik setelah OTP untuk kontak/alamat berbeda (tanpa menimpa kontak/alamat person yang terdaftar), serta status kontak akun dan provider sosial yang masih simulasi. Regresi khusus memeriksa maksimum tujuh kombinasi unik, larangan duplikasi, pelepasan kombinasi setelah baris dihapus, sinkronisasi jumlah Fitrah lintas media, penolakan jumlah jiwa di atas tanggungan, larangan kurang bayar untuk kewajiban positif, serta pengalihan kelebihan Fitrah/Maal/Profesi/Fidyah/Kafarat menjadi Infak/Sedekah dengan media yang sama. Hasil terperinci tercatat pada ringkasan perintah di bawah. Regresi 4 Desember menambahkan pemeriksaan pembatasan kategori bagi Mustahik terverifikasi, penolakan saat submit, pencatatan Fidyah, metadata `payerType`, pemisahan daftar Muzakki/Mufdi-Munfiq, label pihak pembayar di laporan/shift/ekspor, dan ringkasan satuan yang hanya menghitung jiwa dari Zakat Fitrah tanpa mengubah kalkulator Layanan Mandiri/Formulir Publik. Selain halaman error dan pembersihan arsitektur, rangkaian regresi identitas kini memeriksa keputusan stakeholder tentang tanggungan keluarga: mode nama+hubungan atau jumlah privat pada input konter dan Formulir Publik, pengecualian registrasi akun global, pemuatan person terdaftar, sinkronisasi total jiwa Fitrah lintas media, dan penolakan jumlah baris Fitrah yang melebihi target. Pemeriksaan 2 Desember mencakup filter direktori, helper mati, renderer V5, dependensi aset/offline dan sinkronisasi antar-tab schema V5. Verifikasi 1 Desember sebelumnya mencakup registrasi multi-jalur, pembatasan kontak per Lembaga, kartu tenant-scoped, alur QR publik yang tetap mensyaratkan OTP, dan panduan per role. Penambahan 4 Desember juga menguji penolakan transaksi Pending oleh Operator/Amil, pelepasan status aktif agar transaksi koreksi untuk Muzakki yang sama dapat dibuat, penolakan pada transaksi yang sudah diproses, serta pengecualian transaksi ditolak dari seluruh agregat penerimaan.

| Perintah | Hasil |
|---|---|
| `node --check js/app.js` | Lulus |
| `node --check js/revision-v5.js` | Lulus |
| `node --check js/authentication.js` | Lulus |
| `node --check js/public-intake.js` | Lulus |
| `node --check js/error-pages.js` | Lulus |
| `node --check service-worker.js` | Lulus |
| `node tests/error-pages.test.cjs` | Lulus — 400, 401, 403, 404, 429, 500, 503, Offline, preview query, koneksi, navigasi aman, retry, draft modal, render error, dan integrasi service worker |
| `node tests/identity-validation.test.cjs` | Lulus — normalisasi/kemiripan nama, isolasi tenant, nama panggilan unik per nama lengkap, masking kontak/alamat, dan tautan akun Panitia ke person |
| `node tests/authentication.test.cjs` | Lulus — login per role, registrasi dan login OTP, pemulihan password dari login/pengaturan akun, verifikasi kontak, lockout 5 percobaan, kedaluwarsa 5 menit, cooldown 30 detik, maksimum 3 kirim ulang, serta akses Akun & Keamanan seluruh role dan root |
| `node --test tests/*.test.cjs` | Lulus — 33/33 suite pengujian (6 Desember 2026); termasuk regresi penolakan transaksi Pending oleh Operator/Amil, pembatasan hak akses, transaksi Paid/shift/setoran yang tidak dapat ditolak, QR nonaktif, alasan & audit penolakan, pengeluaran dari agregat penerimaan, serta pembuatan ulang transaksi untuk Muzakki yang sama; juga mencakup seluruh regresi rincian transaksi dan alur prototype |
| `for f in js/*.js service-worker.js; do node --check "$f"; done` | Lulus — 14 file JavaScript pada `js/` dan 1 service worker (6 Desember 2026) |
| `node tests/workbook-rules.test.cjs` | Lulus |
| `node tests/dataset-role-reset.test.cjs` | Lulus — default An-Nur, preset multi-lembaga, hapus hanya menyisakan Root, tidak membuat ulang Relawan orphan, alert Muzakki tanpa lembaga, master wilayah tenant baru, dan menu role konsisten |
| `node tests/prototype-settings.test.cjs` | Lulus — reset, preset An-Nur/Multi, export/import, relasi akun Muzakki, Master Wilayah per preset, hapus data, dan kredensial root |
| `node tests/role-guides.test.cjs` | Lulus — 7 role, 63 tutorial menu, 341 langkah, 63 ilustrasi UI |
| `node tests/dark-alerts.test.cjs` | Lulus — semua varian alert/toast memenuhi rasio kontras minimal 4,5:1 pada tema terang dan gelap |
| `node tests/dark-ui-theme.test.cjs` | Lulus — badge status, panel hasil panduan, preview, aksen teks, label form, kontrol berbahaya, dan indikator langkah memenuhi token/kontras tema |
| `node tests/pagination.test.cjs` | Lulus — render 10 baris per halaman, navigasi dan batas halaman, tabel pendek/kosong, lembaga Muzakki, audit penuh, serta PDF laporan lengkap |
| `node tests/directory-filters.test.cjs` | Lulus — filter domisili/RW/RT per Lembaga pada Muzakki dan Mustahik, filter asnaf/verifikasi, pencarian, reset, paginasi bersama, serta isolasi tenant |
| `node tests/architecture-cleanup.test.cjs` | Lulus — tidak ada helper mati yang diuji, renderer V5 tetap terhubung, script/aset shell dan fallback QR tersedia, sinkronisasi menerima schema V5, menolak V4, dan memperbarui referensi data renderer |
| `node tests/tenant-territories.test.cjs` | Lulus — master wilayah per Lembaga, filter RT mengikuti RW, Non-daerah tanpa RW/RT, dan validasi relasi |
| `node tests/muzakki-registration.test.cjs` | Lulus — registrasi akun global; input tanggungan; pembatasan Mustahik terverifikasi ke Fidyah/Kafarat/Infak; penolakan Zakat Fitrah/Maal/Profesi; klasifikasi Mufdi/Munfiq dan transaksi Fidyah |
| `node tests/public-intake.test.cjs` | Lulus — mode bernama/jumlah privat, pencocokan nama setelah OTP, kandidat dengan kontak/alamat berbeda, pilihan same/different, nama panggilan, dan sinkronisasi Fitrah |
| `node tests/transaction-calculator.test.cjs` | Lulus — jumlah jiwa target lintas Fitrah uang/beras serta penolakan jumlah rincian media yang melebihi tanggungan |
| `node tests/muzakki-dashboard.test.cjs` | Lulus — dashboard personal Muzakki, status verifikasi dan histori lintas lembaga/periode |
| `node tests/muzakki-registration.test.cjs` | Lulus — registrasi empat data tanpa lembaga, akun tanpa person/kartu/membership, persetujuan per lembaga, penolakan kontak ganda dalam satu lembaga, penerbitan kartu QR dan simulasi pesan saat join mandiri |
| `node tests/dashboard-analytics.test.cjs` | Lulus — agregasi grafik, filter status/media dan role tervalidasi |
| `node tests/dashboard-status.test.cjs` | Lulus — status koneksi, antrean lembaga dan role tervalidasi |
| `node tests/public-intake.test.cjs` | Lulus — akses bukti periode aktif, scanner kartu QR tenant-scoped, OTP tetap wajib setelah scan, penerbitan kartu dan simulasi pesan setelah verifikasi, pembatalan Pending yang memenuhi syarat, jejak audit, dan pembatasan setelah diproses Amil/panitia |
| `node tests/transaction-calculator.test.cjs` | Lulus — modul bersama Operator/Muzakki/Publik, transaksi multi-baris dan media campuran, kalkulasi uang/beras, format Rupiah bertitik, konfirmasi kelebihan, dan struk seragam |
| `node tests/transaction-line-adaptivity.test.cjs` | Lulus — visibilitas dan status aktif field per kategori, label Maal/Profesi, validasi input kondisional, dan normalisasi nilai yang tidak relevan |
| `node tests/amil-shifts.test.cjs` | Lulus — pembukaan shift dari tombol Mulai Shift, relasi `shiftId`, status transaksi yang dihitung, koreksi disetujui, akses personal Amil, cakupan Admin/Pengurus, filter tanggal lokal dan sortir, validasi struktur XLSX/Office Open XML, ekspor CSV, penutupan logout/pergantian akun/pagehide |


## Penolakan transaksi konter oleh Operator/Amil — 4 Desember 2026

- Daftar **Penerimaan & Verifikasi** menyediakan aksi **Tolak transaksi** untuk transaksi `pending` yang belum disahkan dan belum memiliki progres shift/setoran. Operator hanya dapat menolak transaksi yang ia input; Amil dapat menolak transaksi yang menjadi cakupannya atau transaksi lintas sumber yang ditemukan melalui scan QR/nomor seri.
- Penolakan meminta alasan dan konfirmasi, mengubah status menjadi `ditolak`, menyimpan waktu/pelaku/peran/alasan, menulis audit, antrean sinkronisasi lokal, dan notifikasi. Record tidak dihapus. QR/konfirmasi publik tidak lagi menganggap transaksi aktif.
- Status `ditolak` dikecualikan dari agregat penerimaan dan laporan, tetapi tetap terlihat sebagai arsip dengan label **Ditolak petugas** serta alasan penolakan. Karena tidak lagi berstatus aktif, Muzakki dapat membuat transaksi koreksi baru untuk periode yang sama.
- Transaksi `paid`, kedaluwarsa, atau sudah terkait shift/setoran tidak bisa ditolak melalui aksi ini. Untuk transaksi yang sudah diproses, koreksi harus mengikuti prosedur koreksi/pembatalan yang berwenang, bukan mengubah status secara paksa.
- `node tests/transaction-rejection.test.cjs` memverifikasi pembatasan aktor, guard status/proses, alasan wajib, audit, notifikasi, agregat laporan, arsip tanpa QR aktif, scan Amil lintas sumber, dan keberhasilan pembuatan ulang transaksi bagi Muzakki yang sama.
- Seluruh `node --test tests/*.test.cjs` lulus 31/31 suite; pemeriksaan sintaks seluruh file JavaScript juga lulus.

## Halaman error dan kondisi offline — 3 Desember 2026

- Delapan keadaan error dirender melalui modul presentasi yang dimuat setelah seluruh renderer aplikasi. Tampilan mengikuti identitas SiZisNur, preferensi tema, dan layout responsif.
- Render boundary menangkap kegagalan render menjadi halaman 500 yang generik; pesan exception tidak disajikan kepada pengguna. Error runtime global juga diarahkan ke tampilan 500.
- Navigasi yang ditolak tetap mengikuti `can()` dan hanya mengubah feedback menjadi 401/403. Aksi login menggunakan hook logout yang sudah ada; draft modal disimpan sebelum error ditampilkan.
- URL Portal Publik yang bersifat network-only diarahkan ke halaman Offline saat fetch gagal dan shell sudah tersedia pada cache. Navigasi lokal lain tidak otomatis diblokir saat offline karena prototype masih mendukung operasi lokal.
- `node tests/error-pages.test.cjs` dan `node --test tests/*.test.cjs` lulus; total 28/28 pengujian. UI ini belum menghasilkan HTTP status; mapping status production, autentikasi/RBAC server-side, `Retry-After`, rate limit, logging, dan idempotensi wajib dilaksanakan pada server/API. Lihat `docs/ERROR_PAGES.md`.

## Audit pembersihan arsitektur — 2 Desember 2026

- Renderer HTML lama yang sudah digantikan V5 dipangkas menjadi fallback ringan; renderer V5 dan halaman core yang masih aktif tetap dipertahankan.
- Helper tanpa pemanggil, fungsi placeholder kosong, dan variabel yang tidak digunakan dihapus.
- Sinkronisasi antar-tab diperbaiki agar menerima schema database V5 dan mengabaikan payload schema V4 yang sudah usang. Hook `onDatabaseReplace` memperbarui referensi objek database di renderer V5, konsol platform, portal publik, dan autentikasi.
- Tidak ada modul JavaScript atau aset utuh yang dihapus: seluruh script terhubung ke `index.html`, dependensi shell/offline atau fallback QR, dan gambar PWA masih dirujuk manifest. Purge selector CSS tidak dilakukan karena class dapat dibangkitkan dari template dan komponen dinamis.
- `node tests/architecture-cleanup.test.cjs` — Lulus. Seluruh 26 suite dan pemeriksaan sintaks 13 file JavaScript juga lulus.
- Batas audit: pengujian dilakukan pada source prototype dan harness otomatis; belum mencakup pengukuran coverage browser nyata atau analisis visual seluruh kombinasi halaman/role.


## Keputusan stakeholder — tanggungan keluarga Muzakki — 3 Desember 2026

- `tests/muzakki-registration.test.cjs`: memastikan form registrasi akun Muzakki global tetap tidak memuat panel tanggungan; form Data Muzakki/konter mendukung mode bernama dan jumlah saja; data disimpan pada person; transaksi Fitrah memakai jumlah tersebut.
- `tests/public-intake.test.cjs`: memastikan Formulir Publik menampilkan panel tanggungan, mempertahankan input melewati OTP, menyimpan dua mode ke person dan menyinkronkan total jiwa Fitrah lintas uang/beras. Uji juga fallback data person dan validasi jumlah rincian media.
- `tests/transaction-calculator.test.cjs`: memastikan jumlah seluruh baris Fitrah sama dengan target tanggungan dan menolak ketika jumlah rincian Fitrah lebih banyak daripada target.
- `tests/role-guides.test.cjs`: memastikan panduan role tetap dapat dirender setelah penjelasan input tanggungan diperbarui.

Hasil suite keseluruhan pada 3 Desember 2026 setelah penyelarasan dokumentasi dan teks panduan dalam aplikasi: **28/28 lulus**. Pemeriksaan sintaks juga lulus untuk 13 file JavaScript pada `js/` dan 1 `service-worker.js`. Tautan Markdown lokal dalam dokumentasi diperiksa dan seluruhnya valid. UAT visual/browser nyata belum dilaksanakan oleh tes mock dan masih diperlukan sebelum penggunaan produksi.

## Cakupan yang diperiksa oleh test otomatis

- Schema demo V5 dan matriks akses tujuh role, diverifikasi pada dataset An-Nur dan Multi-Lembaga.
- Pilihan awal Login sebagai Muzakki atau Login sebagai Panitia; form email/password, pembatasan akun antar-role, dan halaman Akses Demo Langsung terpisah.
- OTP autentikasi akun pada registrasi Muzakki, pengajuan lembaga, login saat kontak belum diverifikasi, perubahan/verifikasi kontak akun, penggantian password, dan pemulihan password dari login maupun pengaturan akun. Challenge menguji kedaluwarsa 5 menit, batas 5 percobaan, maksimum 3 kirim ulang dan cooldown 30 detik; kode simulasi tidak dikirim ke provider.
- Halaman Akun & Keamanan pada akun Muzakki dan seluruh role lembaga, serta integrasi pengaturan akun root; perubahan email/HP tidak disimpan sebelum kontak yang berubah diverifikasi.
- Hash kredensial PBKDF2 browser-side, registrasi Muzakki tanpa lembaga, pengajuan lembaga tanpa membuat akun Panitia, pembuatan Admin awal setelah disetujui root, serta penggantian password sementara pada login pertama.
- Registrasi mandiri Muzakki hanya menyimpan nama lengkap, nomor HP, email, dan alamat; akun awal tidak diberi lembaga, person, kartu Muzakki, atau membership sampai pemilihan lembaga dari dalam akun.
- Halaman operasional yang dapat dirender per role dan halaman yang ditolak; Admin tidak melihat menu khusus Amil, Bendahara, Relawan, atau Pengurus.
- Panduan penggunaan untuk tujuh role, termasuk diagram alur, checklist awal, tutorial per menu, langkah bernomor, ilustrasi UI, FAQ, navigasi cepat, dan formulir feedback.
- Palet global alert dan toast pada light/dark mode, termasuk default, warning, danger, success, info, dan neutral, dengan rasio kontras minimum WCAG AA 4,5:1.
- Token tema UI global untuk badge status, label serta input form, aksi berbahaya, progres, panel pemindaian QR, preview panduan, panel hasil panduan, dan aksen teks pada dark mode.
- Hapus seluruh data yang hanya menyisakan Root, tidak membangkitkan ulang akun Relawan yatim setelah reload, alert pada halaman Muzakki ketika belum ada lembaga, dan pembuatan induk Master Wilayah untuk lembaga baru.
- Paginasi bersama pada seluruh tabel data, termasuk lembaga yang terhubung pada akun Muzakki: sepuluh baris per halaman, kontrol navigasi, batas halaman, tabel kosong, dan kompatibilitas daftar audit serta laporan.
- Direktori Muzakki dan calon/penerima Mustahik: filter Warga daerah/Non-daerah, RW/RT tenant aktif, asnaf hasil klasifikasi, dan status verifikasi; pencarian/reset, pemakaian helper paginasi, serta isolasi baris/master wilayah/state antar-tenant.
- Dashboard Muzakki hanya menampilkan catatan milik akun sendiri, memisahkan status pengesahan Amil dari rekonsiliasi Bendahara, serta menampilkan riwayat sesuai membership lintas periode/lembaga. Akses dashboard agregat panitia ditolak.
- Tabel zakat periode berjalan menampilkan tombol pembukaan bukti/QR untuk setiap transaksi aktif. Pembatalan hanya tersedia bagi transaksi self-service Pending yang tidak mempunyai penanda Amil, Operator, shift, atau berita acara. Pembatalan menyimpan alasan, aktor, waktu, audit, dan status batal; QR record batal tidak lagi ditampilkan sebagai kode yang dapat dipindai.
- Hash SHA-256 yang sesuai vektor uji `abc` serta deteksi perubahan detail audit.
- Pelacakan Shift Amil: pencatatan otomatis dari tombol Mulai Shift, pengaitan transaksi ketika berstatus Paid, rekap uang/beras dan hitungan per shift, akses per Amil, tampilan seluruh tenant aktif untuk Admin/Pengurus, filter/sortir, ekspor CSV/XLSX, dan penutupan saat logout/pergantian akun/pagehide.
- Portal Zakat Publik: tautan opaque per tenant/periode, pembatasan role Admin/Amil/Operator, QR banner dan WhatsApp share, formulir publik tanpa login, OTP 6 digit yang ditampilkan di browser sebagai demo, pencocokan identitas tanpa auto-merge, input tanggungan opsional mode bernama/jumlah privat, penyimpanan identitas, sinkronisasi jiwa Fitrah, transaksi Pending, pencegahan transaksi unpaid ganda, bukti, pembatalan dengan alasan dan audit, serta larangan pembatalan setelah diproses.
- Cetak Thermal 80 mm memakai jendela khusus selebar 460 px untuk pratinjau roll, aturan `@page size: auto` di `<head>` yang mengikuti media pada driver, konten 74 mm, font monospace yang diperbesar, QR 28 mm, dan toolbar layar yang disembunyikan saat cetak; Cetak/Simpan PDF tetap memakai layout halaman normal.
- Modul transaksi terpadu dipakai oleh Operator/Amil, Muzakki, dan formulir publik. Satu pembayar dapat menginput maksimal tujuh kombinasi unik: Fitrah uang, Fitrah beras, Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Pemilih menonaktifkan kombinasi yang sudah dipakai, tombol tambah memilih kombinasi yang belum dipakai, dan Hapus baris membebaskan pilihan. Mesin transaksi menolak duplikasi dan batas lebih dari tujuh. Kewajiban positif tidak boleh dibayar kurang; kelebihan Fitrah/Maal/Profesi/Fidyah/Kafarat hanya dialihkan ke Infak/Sedekah pada media yang sama. Total uang/beras terpisah, satu nomor/QR/struk, dan detail satuan pada struk tetap dipakai. Total jiwa Fitrah pada konter/publik diselaraskan dengan `familyDependents`; transaksi mandiri menggunakan `households`. Total rincian jiwa Fitrah tidak boleh melampaui tanggungan. Baris Infak/Sedekah turunan dari pengalihan tidak menghabiskan kuota tujuh input.
- Bidang rincian transaksi hanya ditampilkan dan diaktifkan sesuai jenis yang dipilih. Maal/Profesi memakai input dasar nilai yang spesifik; Fidyah/Kafarat memakai kuantitas yang tepat; Infak/Sedekah tidak menampilkan input harta, periode, haul, kafarat, atau media yang tidak relevan.
- Konfirmasi kelebihan pembayaran seragam pada tiga kanal; domisili warga daerah memakai RW/RT Master Wilayah Lembaga dengan filter RT per RW, sedangkan Non-daerah tidak memerlukan RW/RT.
- Input Rupiah menggunakan pemisah titik ribuan sejak nilai awal dan saat diketik; input kilogram memakai koma desimal.
- Status Paid/terverifikasi ditampilkan sebagai riwayat dan tidak dianggap sebagai transaksi unpaid yang mengunci formulir baru; status Pending tetap menghalangi transaksi ganda.
- Preset An-Nur dan Multi-Lembaga menjaga profil, akun lembaga, Muzakki, Mustahik, aturan/tarif, dan master wilayah yang tersedia, sementara periode aktif/draf, transaksi, setoran, alokasi, penyaluran, dan data workspace terkait dimulai kosong. Dataset Mustahik sintetis tetap 129 data dengan komposisi 21 Fakir, 103 Miskin, 5 Mualaf; preset multi-tenant memiliki dua profil (An-Nur dan Al-Hikmah) tanpa pengajuan contoh.
- Formula skor, ambang klasifikasi, dan perbedaan cache/formula workbook row 16.
- Angka penerimaan workbook serta total alokasi Tahap 1 dan Tahap 2 sebesar Rp148.287.500 dan 1.882,6 kg.
- Batas persetujuan dan reservasi Mustahik pada alokasi.

## Batas hasil QA

Tes Node menggunakan mock browser dan tidak membuktikan kelayakan produksi. Tampilan pratinjau thermal sudah dibatasi ke lebar roll dan deklarasi ukuran halaman diverifikasi secara struktural; hasil akhir tetap bergantung pada driver printer dan opsi paper size di Microsoft Edge. Pengujian manual end-to-end di browser nyata, kamera pada HTTPS, printer thermal, perangkat offline, integrasi API, aksesibilitas, pengujian beban, penetration test, backup/restore, serta UAT dengan stakeholder belum dilakukan.

Tidak ada backend atau endpoint sinkronisasi yang disertakan. OTP email dan WhatsApp Reverse OTP untuk autentikasi akun/Portal Publik hanya disimulasikan di browser; email menampilkan kode pada pop-up sementara, sedangkan kode Reverse OTP ditampilkan di halaman dan dikirim pengguna melalui kanal pesan simulasi. Tidak ada pesan email/WhatsApp sungguhan yang dikirim dan SMS bukan kanal OTP. Challenge serta status verifikasi berada di localStorage dan bukan bukti kepemilikan kontak yang aman. QR/banner pada prototype tidak menyinkronkan perangkat warga dengan perangkat petugas. Pusat notifikasi otomatis hanya membentuk antrean lokal per kanal; tidak ada endpoint pengiriman yang dipanggil oleh halaman Admin. Persetujuan WhatsApp transaksional harus dicatat terpisah dari persetujuan data umum. Guardrail lokal maksimum 50 job per hari per lembaga dan jeda tetap 30 menit per penerima belum menggantikan enforcement backend. SMS bukan kanal verifikasi. Hash audit pada localStorage bukan audit immutable. Jangan memasukkan data pribadi atau transaksi nyata.

Lihat `docs/TRANSAKSI_TERPADU_MULTI_JENIS.md` untuk rincian alur transaksi bersama, `SKENARIO_UAT.md` untuk prosedur uji manual, `PORTAL_ZAKAT_PUBLIK_EVALUASI.md` untuk langkah evaluasi serta checklist keamanan produksi, dan `CAKUPAN_FITUR.md` untuk pemetaan fitur serta batasannya.

## Pemeriksaan alert dan toast pada light/dark mode — 13 November 2026

- Alert global memiliki warna teks eksplisit dan pasangan warna latar/teks untuk varian default, warn, danger, ok/success, info, serta light/neutral.
- Toast memiliki palet terpisah untuk default, success, info, warning, dan error.
- Tes otomatis `node tests/dark-alerts.test.cjs` memeriksa keberadaan token warna kedua tema dan rasio kontras teks terhadap latar minimal 4,5:1 (WCAG AA) untuk semua varian yang diuji.
- Cakupan stylesheet global berlaku pada dashboard, form, modal, panduan role, laporan, halaman prototype, dan halaman lain yang menggunakan komponen `.alert` atau `.notice`.
- Nama cache service worker dinaikkan agar stylesheet baru diambil sesudah deployment.

## Pemeriksaan UI global pada light/dark mode — 13 November 2026

- Memisahkan aksen teks dari warna utama tombol/latar agar teks tautan, tab aktif, aksen panduan, dan indikator tidak menggunakan hijau gelap yang kehilangan kontras di Dark Mode.
- Memperbarui pasangan warna badge status, label dan kontrol form, placeholder, tombol berbahaya, indikator progres, panel scan Amil/Relawan, serta komponen panduan.
- Mengubah preview ilustrasi menu pada panduan menjadi bidang gelap yang mengikuti tema aktif, dengan teks utama dan sekunder yang terbaca.
- Panel hasil yang diharapkan memakai palet sukses semantik yang sama dengan Light/Dark Mode.
- Preview struk tetap putih sebagai representasi dokumen cetak. Landing page yang telah disetujui tetap terisolasi dari tema dashboard.
- Tes otomatis `node tests/dark-ui-theme.test.cjs` memvalidasi keberadaan selector dan rasio kontras token utama minimal 4,5:1.
- Build standalone dibuat ulang dan cache service worker dinaikkan ke `sizisnur-shell-v5-20261113-dark-ui2`.

## Pemeriksaan paginasi data — 13 November 2026

- Semua tabel bersama `table()` / `A.table()` menggunakan ukuran halaman 10. Tabel dengan 10 baris atau kurang tidak menampilkan kontrol.
- Tes helper mencakup 23 record yang terbagi menjadi 10 + 10 + 3, batas halaman, daftar kosong, dan batas tepat 10 baris.
- Pencarian dan filter menghasilkan dataset baru yang dipaginasi dari hasil filter. Kontrol halaman memperbarui satu tabel tanpa memuat ulang halaman.
- Daftar audit penuh diberikan ke tabel, tanpa pemotongan 150 record.
- CSV/XLSX tetap mengekspor sumber data lengkap; PDF laporan dibuat dari seluruh `reportRows()` pada filter aktif.
- `node tests/pagination.test.cjs` lulus, termasuk render HTML untuk halaman pertama/kedua, jumlah baris, daftar kosong, dan daftar pendek.
- Uji browser interaktif/headless belum dapat diselesaikan pada lingkungan ini karena kebijakan lingkungan eksekusi memblokir navigasi browser ke file lokal dan server localhost. Uji klik paginasi, responsivitas pada perangkat nyata, dan UAT tetap perlu dilakukan di browser pengguna.

## Perapian status Dashboard — 13 November 2026

- Role aktif, status Online/Offline, mode penyimpanan lokal/server, serta antrean lokal kini ditampilkan dalam kelompok yang terpisah pada kartu hero Dashboard.
- Status koneksi berubah mengikuti event browser `online` dan `offline`; jumlah antrean dihitung khusus lembaga aktif.
- Panel status memiliki penyesuaian breakpoint desktop, tablet, dan ponsel serta label status yang diumumkan melalui `aria-live`.
- Tes `node tests/dashboard-status.test.cjs` memeriksa markup, pembaruan status, mode penyimpanan, dan isolasi hitungan antrean per lembaga.
- Seluruh tujuh suite tes proyek lulus setelah perubahan dan HTML standalone dibuat ulang.

## Pembaruan dashboard analitik — 13 November 2026

- Ringkasan dashboard mengembalikan penerimaan uang/beras tercatat, Muzakki terdaftar, jiwa Zakat Fitrah (Muzakki dan tanggungan; tidak mencampur hari Fidyah/kasus Kafarat), serta penyaluran uang/beras.
- Grafik enam kategori memiliki filter media Uang/Beras dan status Terverifikasi/Tersalurkan; tidak ada lagi filter kategori dropdown.
- Grafik Terverifikasi menggunakan transaksi yang tertaut pada berita acara setoran dengan status `terverifikasi`. `Paid` tetap berarti pembayaran disahkan Amil dan belum otomatis terverifikasi Bendahara.
- Grafik Tersalurkan menggunakan record distribusi yang berstatus `tersalurkan`. Kategori hanya dipakai jika rincian kategori eksplisit dan jumlah rinciannya cocok dengan total uang serta beras; data tanpa rincian atau rincian tidak lengkap ditampilkan pada `Belum dipetakan`.
- Panel Status Distribusi dan Transaksi Terbaru tersedia kembali. Alur dashboard berubah sesuai role aktif.
- Tes baru mencakup skenario bahwa transaksi `paid` tanpa berita acara terverifikasi tidak masuk grafik Terverifikasi, dan distribusi lama tidak dipaksakan ke kategori tertentu.
- Batasan tetap: data lokal prototype bukan sumber real-time lintas perangkat; status produksi harus divalidasi ulang di backend.

## Dashboard pribadi Muzakki — 13 November 2026

- `node tests/muzakki-dashboard.test.cjs` lulus untuk sesi default Muzakki, larangan akses dashboard agregat, transaksi milik sendiri, status berita acara Bendahara, dan riwayat lintas periode.
- Tes memastikan transaksi Muzakki lain pada lembaga yang sama tidak tampil di dashboard pribadi.
- Tes mengganti status berita acara dari `terverifikasi` menjadi `kas_diterima` dan memastikan label menjadi Belum terverifikasi.
- Status personal menggunakan relasi berita acara setoran sebagai bukti rekonsiliasi. Status transaksi `terverifikasi` tanpa berita acara terverifikasi tidak otomatis dianggap lulus rekonsiliasi.
- Pembukaan dan unduhan struk untuk role Muzakki juga dibatasi pada transaksi yang terkait akun atau membership pribadi.

## Verifikasi revisi rincian transaksi — 4 Desember 2026

- Aturan maksimum tujuh kombinasi unik diterapkan pada pemilih rincian dan mesin transaksi bersama. Fitrah uang dan Fitrah beras adalah dua kombinasi terpisah; kategori/media yang sudah dipakai tidak dapat dipilih ulang. Menghapus baris membebaskan kombinasinya.
- Sinkronisasi total jiwa Fitrah uang/beras tetap mengikuti tanggungan person dan divalidasi ulang saat submit; total yang melebihi tanggungan ditolak. Batas khusus Mustahik terverifikasi pada input konter tetap dipertahankan.
- Kewajiban positif harus dibayar minimal sebesar nilai kewajiban. Selisih lebih dari Fitrah, Maal, Profesi, Fidyah, atau Kafarat wajib dialihkan menjadi Infak/Sedekah dengan media yang sama melalui konfirmasi. Kewajiban nol tidak memicu batas minimum atau pengalihan otomatis. Baris Infak/Sedekah turunan tidak menghabiskan kuota tujuh kombinasi input.
- `node --test tests/*.test.cjs`: **28/28 pengujian lulus**. `node --check` lulus untuk 13 file `js/*.js` dan `service-worker.js`. Pemeriksaan role guide: 7 role, 63 tutorial menu, 340 langkah, 63 ilustrasi UI.
- UAT visual/browser nyata masih perlu dilakukan sebelum pemakaian operasional. Prototype menyimpan data lokal; validasi dan otorisasi sisi server tetap diperlukan pada implementasi produksi. Keputusan detail tercatat pada `docs/KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md`.

## Pemulihan kalkulator dan pemisahan kelebihan pembayaran — 13 November 2026

- Kalkulator bersama digunakan oleh form transaksi self-service Muzakki serta form konter Operator/Amil.
- Admin mengelola tarif fitrah uang/beras, fidyah, biaya makan kafarat, nisab emas, harga emas, nisab profesi bulanan, dan kadar zakat pada setiap lembaga.
- Kalkulasi otomatis mencakup fitrah, maal (harta bersih agregat dengan nisab/haul umum), profesi (mode bulanan/tahunan), fidyah, dan kafarat. Kasus kafarat bertahap memerlukan konfirmasi ketidakmampuan tahapan sebelumnya sebelum opsi 60 orang dihitung.
- Pada revisi 13 November 2026, kelebihan Fitrah, Maal, dan Profesi dapat dialihkan menjadi Infak/Sedekah pada media yang sama setelah persetujuan. Kelebihan Fidyah/Kafarat belum direklasifikasi otomatis pada versi historis tersebut. Aturan ini kemudian diperbarui melalui keputusan stakeholder 4 Desember 2026; lihat `docs/KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md`.
- Tes `node tests/transaction-calculator.test.cjs` mencakup nilai contoh Rp45.000 kewajiban dan Rp50.000 pembayaran yang menghasilkan Rp45.000 zakat dan Rp5.000 Infak/Sedekah bila pengguna menyetujui.
- Semua test `tests/*.test.cjs` dan `node --check` lulus pada revisi ini. Build standalone dibuat ulang. Uji browser headless belum dinyatakan lulus; UAT interaktif di browser pengguna masih diperlukan.

## Penyelarasan istilah antarmuka — 14 November 2026

- Menggunakan **Lembaga** pada menu, judul halaman, label formulir, Portal Publik, konsol Admin SiZisNur, panduan, dan pesan validasi.
- Menambahkan `docs/GLOSARIUM_TERMINOLOGI.md` untuk menyamakan istilah Admin Lembaga, Admin SiZisNur, dan Portal Publik.
- Nama teknis internal seperti `tenantId`, `db.tenants`, rute/event internal, dan format identitas QR tetap dipertahankan untuk kompatibilitas.
- Seluruh 12 suite pengujian yang tersedia lulus setelah ekspektasi teks antarmuka diperbarui. Build HTML standalone berhasil dibuat ulang.

## Portal Zakat Publik & Pendataan Mandiri — 15 November 2026

- Menambahkan halaman manajemen **Formulir Publik & QR Warga** khusus role Admin, Amil, dan Operator. Tautan terikat pada satu Lembaga dan periode aktif, dapat dibagikan melalui WhatsApp, dipratinjau, dicetak menjadi banner, serta dicabut.
- Menambahkan rute formulir publik tanpa login, identitas (nama, HP, email opsional, alamat, domisili), checkbox persetujuan evaluasi, dan OTP demo 6 digit yang hanya ditampilkan di browser. Kode berlaku 5 menit, maksimal 5 percobaan, dan sesi verifikasi berlangsung 10 menit. Tidak ada OTP nyata yang dikirim.
- Pencocokan identitas dibatasi pada tenant/periode dari link, menormalisasi nomor/email, mencocokkan nama, dan menghentikan kasus ambigu tanpa auto-merge. Sebelum verifikasi kontak, halaman tidak menampilkan catatan transaksi pribadi.
- Formulir menggunakan kalkulator zakat tenant yang sama dan membuat transaksi `source=public-intake`, `status=pending`, lengkap dengan person/kartu Muzakki, nomor PU, notifikasi lokal, audit, dan QR/struk rencana.
- Pending menjadi kondisi unpaid yang memblokir transaksi ganda. Bukti transaksi dapat dibuka kembali. Pembatalan hanya tersedia untuk Pending mandiri yang belum diproses petugas/setoran, dengan alasan, konfirmasi, pencatatan audit, dan tanpa menghapus record. Paid/riwayat yang selesai tidak memblokir rencana baru.
- Service worker tidak menyimpan URL yang berisi parameter token `portal` di cache shell. Cache dinaikkan ke `sizisnur-shell-v5-20261117-remove-legacy-tercatat-status`.
- `node tests/public-intake.test.cjs` dan seluruh 18 suite `tests/*.test.cjs` lulus; `node --check js/public-intake.js` lulus; build standalone menghasilkan HTML mandiri.
- Batasan: `localStorage` hanya pada browser saat ini. QR yang dibuka pada perangkat berbeda tidak dapat mengakses database demo petugas. OTP hanya tampilan simulasi, tidak dikirim ke provider. Jangan masukkan PII atau transaksi nyata. Dokumen lengkap tahap implementasi, batasan, dan checklist keamanan produksi tersedia pada `docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md`.

## Cetak struk thermal 80 mm — 15 November 2026

- Memperbaiki tombol **Cetak thermal 80 mm** yang sebelumnya memanggil helper `makeReceiptPrint` yang tidak tersedia setelah renderer struk disatukan. Kini helper didefinisikan kembali pada lapisan V5 dan menggunakan `A.receiptHtml(tx)` / `receiptPrintHtmlV5(tx)` sebagai sumber konten yang sama dengan PDF.
- Layout thermal menetapkan ukuran halaman 80 mm, margin 3 mm, lebar konten 74 mm, QR 35 mm, dan seluruh rincian multi-jenis/multi-media.
- `node tests/receipt-printing.test.cjs` lulus: aksi thermal membuka jendela cetak, mencakup transaksi Fitrah uang + Fitrah beras + Fidyah dan token QR; aksi PDF tetap memakai layout normal serta renderer yang sama.
- Jumlah suite otomatis menjadi 18/18. Pengujian fisik dengan printer thermal dan driver tertentu tetap perlu dilakukan saat UAT perangkat.
- Service worker dinaikkan ke `sizisnur-shell-v5-20261115-shared-transaction-multi-line-v4-thermal-print-fix` agar browser mengambil JS terbaru.

## Pemisahan registrasi mandiri Muzakki dan pendaftaran lembaga — 15 November 2026

- Form registrasi mandiri berisi empat input wajib: nama lengkap, nomor HP, email, dan alamat lengkap. Tidak ada pilihan lembaga, Daerah, RW/RT, atau persetujuan lembaga pada tahap registrasi.
- Akun baru disimpan tanpa `tenantId`, person, kartu Muzakki, dan `muzakkiMemberships`. Dashboard pribadi menampilkan status Belum terhubung.
- Menu Layanan Mandiri menampilkan aksi Pilih lembaga. Saat pengguna memilih lembaga aktif, sistem meminta domisili, alamat untuk lembaga, serta persetujuan penggunaan data.
- Person, kartu digital, dan membership dibuat pada tahap penghubungan. Kontak yang cocok tidak dipakai untuk mengklaim data walk-in yang belum diverifikasi.
- `node tests/muzakki-registration.test.cjs` dan seluruh suite `node --test tests/*.test.cjs` lulus.
- Catatan historis: pada rilis saat itu artefak HTML satu-file dibuat ulang; mekanisme distribusi tersebut sudah dihapus pada revisi 23 November 2026.

## Kebijakan verifikasi transaksi — 23 November 2026

- Masa berlaku seluruh transaksi zakat berstatus `pending` adalah maksimal 2 jam sejak `createdAt` atau sampai periode ditutup, mana yang lebih dahulu. Tenggat dan instruksi menuju meja Amil tampil pada formulir bersama, notifikasi, ringkasan transaksi publik, struk digital, struk thermal, dan hasil verifikasi QR publik.
- Pemeriksaan kedaluwarsa dijalankan saat daftar transaksi dibuka, QR dipindai, struk dibuka, dan pengesahan dikirim. Tenggat yang sudah lewat mengubah status menjadi `expired`; Amil tidak dapat mengesahkan transaksi tersebut.
- Data Pending lama pada database lokal, preset/reset, dan backup impor dinormalisasi berdasarkan waktu pembuatan asli. Backup lama yang hanya menyimpan tenggat 24 jam tetap dihitung dari waktu pembuatan lama, bukan dari waktu impor.
- Distribusi HTML satu file dan skrip pembangunnya dihapus. Aplikasi web dan PWA tetap tersedia melalui folder project; `display: standalone` pada manifest tetap dipertahankan sebagai mode tampilan PWA, bukan build satu file.
- Cache service worker dinaikkan ke `sizisnur-shell-v5-20261123-transaction-ttl-2h-no-standalone` agar browser mengambil source terbaru.

## Pembaruan tiket bantuan lintas Lembaga — 25 November 2026

- `tests/support-tickets.test.cjs` memverifikasi pembuatan tiket oleh pengguna tenant, pencatatan identitas dan `tenantId`, inbox root lintas tenant, tampilan asal Lembaga, balasan Admin SiZisNur, balasan lanjutan tenant, transisi status, serta audit dan antrean sinkronisasi lokal.
- Tes isolasi memastikan role non-Admin hanya melihat tiket miliknya, Admin Lembaga dapat melihat tiket dalam tenant yang sama, dan root dapat melihat tiket semua tenant.
- Seluruh 22 berkas `tests/*.test.cjs` lulus pada verifikasi 27 November 2026; `node --check` juga lulus untuk `js/revision-v5.js` dan `js/platform-admin.js`.
- Hasil di atas adalah pengujian otomatis prototype lokal, bukan uji otorisasi backend atau pengujian multi-perangkat produksi.

## Opsi unggah gambar untuk scan QR — 1 Desember 2026

- `node tests/qr-image-upload.test.cjs` — Lulus: validasi tipe file, batas 10 MB, resolusi maksimum, satu QR per gambar, isi QR, pelepasan bitmap, pemicu file picker, serta cakupan seluruh lima area scan kamera.
- Pembacaan gambar tetap menggunakan pemeriksaan token/tenant/status/OTP/batch dari masing-masing modul; tes struktural memastikan handler upload meneruskan hasil decode ke jalur validasi lama.
- Seluruh file diproses lokal pada browser. Tidak ada upload backend atau penyimpanan gambar.

Batas: test menggunakan mock `BarcodeDetector` dan `createImageBitmap`; UAT gambar nyata (foto, screenshot, crop, pencahayaan, ukuran file) harus dilakukan pada browser target. Browser tanpa `BarcodeDetector` tetap dapat memakai input token manual.

## Identitas Muzakki dan Kartu QR per Lembaga — 1 Desember 2026

- `node tests/muzakki-registration.test.cjs` — Lulus: akun global tidak membuat person/kartu/membership; kontak duplikat pada tenant ditolak; setelah record walk-in diperbaiki ke kontak unik, membership, kartu tenant-scoped dan simulasi pesan berisi QR dibuat.
- `node tests/public-intake.test.cjs` — Lulus: Formulir Publik memuat input/scan QR kartu; OTP tetap wajib setelah scan; kartu tenant lain ditolak; identitas baru dan kartu diterbitkan setelah OTP; simulasi popup dan pesan gambar QR tercatat.
- `node tests/role-guides.test.cjs` — Lulus: panduan tujuh role, termasuk Admin Kartu Digital, Muzakki Kartu, Input Konter Operator, dan bantuan konter Amil.
- Pemeriksaan sintaks `node --check js/revision-v5.js` dan `node --check js/public-intake.js` — Lulus.

Batas: tes menggunakan mock browser. Kamera QR, hasil gambar PNG, dialog Save as PDF, dan rendering lintas perangkat masih memerlukan UAT manual pada browser nyata. Pesan WhatsApp/email belum dikirim; `simulasi-terkirim` adalah state lokal prototype saja.


## Verifikasi tambahan kartu Muzakki — 1 Desember 2026

- Daftar Admin menggabungkan record kartu dan membership lembaga agar anggota lama yang belum memiliki record kartu tetap muncul dengan status **Belum ada kartu** dan dapat menerbitkan kartu dari aksi **Kartu QR**.
- Pencarian konter menerima nama, nomor HP (termasuk variasi format angka), email, ID person, ID kartu, dan kode kartu. Cakupan pencarian hanya person pada lembaga aktif.
- Scan/pencarian token QR konter memvalidasi ID lembaga penerbit; token lintas lembaga ditolak.
- Ekspor PNG memakai QR yang sama dengan kartu; opsi PDF membuka dialog cetak browser untuk disimpan sebagai PDF.
- Tes otomatis menguji alur data, pembatasan tenant, penerbitan, notifikasi simulasi, dan OTP. Kamera perangkat, hasil cetak/PDF lintas browser, serta tampilan PNG pada perangkat nyata tetap memerlukan UAT manual.


## Pemisahan transaksi Mustahik, Muzakki, dan Mufdi/Munfiq — 4 Desember 2026

- Input konter menampilkan identitas Muzakki dan Mustahik dalam pemilih yang sama. Record Mustahik berstatus `terverifikasi` membatasi jenis transaksi ke Fidyah, Kafarat, dan Infak/Sedekah; kategori zakat disembunyikan dari dropdown dan ditolak lagi pada submit. Calon Mustahik/record ditolak tidak otomatis diperlakukan sebagai penerima terverifikasi.
- Transaksi konter menyimpan `payerType`. Komposisi yang memuat jenis zakat masuk daftar Muzakki; komposisi tanpa zakat masuk daftar Mufdi/Munfiq. Halaman transaksi menampilkan kedua kelompok secara terpisah, termasuk empty state dan kolom Sumber Input.
- Struk layar/thermal/PNG dan verifikasi Amil menggunakan label pihak yang sesuai; kuantitas Fidyah/Kafarat memakai hari/kasus dan transaksi tanpa unit tidak mendapat label jiwa. State machine Pending–QR–Amil, shift, setoran, rekonsiliasi, dan kalkulator bersama untuk Mandiri/Publik dipertahankan.
- `node tests/muzakki-registration.test.cjs`, `node tests/transaction-calculator.test.cjs`, `node tests/transaction-line-adaptivity.test.cjs`, serta seluruh `node --test tests/*.test.cjs` — Lulus; total 28/28 pengujian.
- Batas: validasi ini masih berada di browser prototype. Backend produksi tetap harus mengulang validasi kategori berdasarkan `tenantId`, status verifikasi Mustahik, dan komposisi rincian sebelum membuat transaksi.


## Filter Diterima pada Grafik Penerimaan — 4 Desember 2026

- Menambahkan opsi **Diterima** berdampingan dengan **Terverifikasi** dan **Tersalurkan** pada Grafik Penerimaan per Kategori.
- Grafik Diterima memakai transaksi yang telah melewati pengesahan Amil: status `paid` dan status proses lanjutannya (`disetor`, `kas_diterima`, `terverifikasi`). Nilai tetap terhitung saat transaksi bergerak ke proses Bendahara; Pending, batal, dan kedaluwarsa tidak dihitung.
- Grafik Terverifikasi tidak berubah: hanya transaksi yang tercantum pada berita acara setoran berstatus `terverifikasi`. Grafik Tersalurkan tetap berasal dari record distribusi `tersalurkan` dan mempertahankan validasi kelengkapan rincian kategori.
- Filter media **Uang/Beras** tetap bekerja untuk semua pilihan status. Pemilihan filter hanya mengubah agregasi grafik; tidak mengubah transaksi, setoran, shift, jurnal, ataupun status bisnis.
- `node tests/dashboard-analytics.test.cjs` — Lulus: agregasi kategori Diterima untuk uang/beras, kelanjutan status Paid ke serah terima Bendahara, pemisahan sumber Terverifikasi/Tersalurkan, dan perlindungan regresi grafik lama.
- Pemeriksaan `node --check` seluruh `js/*.js` dan `service-worker.js`, serta seluruh tes `tests/*.test.cjs` — Lulus pada verifikasi proyek ini.


## Penyesuaian kontak identitas konter, akun mandiri, dan formulir publik — 4 Desember 2026

- Input identitas dan transaksi konter Operator/Amil menerima email dan nomor HP kosong sekaligus. Kontak yang diisi tetap divalidasi format dan keunikannya pada lembaga aktif. Kartu identitas lokal tetap dapat diterbitkan tanpa menciptakan kanal pesan eksternal palsu.
- Perubahan data Muzakki terdaftar melalui submit transaksi konter memerlukan konfirmasi tambahan; membatalkan konfirmasi membatalkan penyimpanan transaksi dan perubahan identitas. Konfirmasi hanya diterapkan pada jalur konter.
- (Perilaku yang diuji pada 4 Desember 2026; **telah digantikan pada 14 Desember 2026**) Registrasi akun Muzakki mandiri dan Formulir Publik mewajibkan minimal satu kontak valid. Pada snapshot saat itu, setiap kontak yang diisi menjalani OTP simulasi. Implementasi terkini hanya membuat satu challenge untuk kanal pilihan email atau WhatsApp.
- Input nomor HP bertipe tel dibersihkan dari karakter selain digit dan pemisah yang diperbolehkan saat input/paste. Validasi submit menolak format atau panjang digit yang tidak sesuai. Input email divalidasi sebagai alamat email.
- Cakupan tes diperluas pada `tests/authentication.test.cjs`, `tests/muzakki-registration.test.cjs`, dan `tests/public-intake.test.cjs`; suite penuh dijalankan kembali setelah perubahan.

Catatan historis 4 Desember 2026: validasi OTP berjalan browser-lokal. Sejak pembaruan 14 Desember, email menampilkan OTP melalui pop-up pesan simulasi sementara dan WhatsApp memakai Magic Link tanpa input kode; keduanya tetap tidak mengirim pesan provider sungguhan. SMS tidak didukung untuk verifikasi.


## ID Pendaftaran dan Kartu Mustahik — 7 Desember 2026

- ID Pendaftaran otomatis mengikuti pola `DDMMYYNNNN`, dengan tanggal input lokal dan nomor urut empat digit per lembaga/per tanggal. Form menampilkan nilai read-only dan jalur penyimpanan membentuk ID di sistem, bukan mengambil nilai dari field form.
- Database V5 yang sudah ada dimigrasikan agar setiap record Mustahik memiliki ID; ID valid yang sudah ada dipertahankan. Penggantian/import database V5 menjalankan migrasi yang sama.
- Kartu hanya dapat dibuka untuk Mustahik terverifikasi. Kartu membawa QR tenant-scoped yang memuat ID internal dan ID Pendaftaran; unduhan PNG dan cetak/PDF menggunakan token yang sama.
- Pemindaian Relawan mendukung token QR lama (kompatibilitas), QR baru, dan ID Pendaftaran manual. Pemeriksaan tenant, batch tugas, kecocokan ID pendaftaran pada token baru, serta duplikasi penerimaan tetap dijalankan sebelum tombol konfirmasi tersedia.
- `tests/mustahik-registration-card.test.cjs` — menguji format/tanggal/urut, migrasi dan keunikan per tenant, field read-only, prasyarat kartu, isi token, penolakan tenant/ID/batch yang tidak cocok, konfirmasi dan pencegahan duplikasi.
- `tests/workbook-rules.test.cjs` — regresi formula kelayakan dan struktur form Mustahik; formula skor dan prioritas asnaf tidak diubah.

Batas: PNG/PDF, kamera, unggah gambar QR, dan cetak fisik masih membutuhkan UAT pada browser/perangkat nyata. `localStorage` bukan layanan otorisasi atau penomoran terpusat; penguncian nomor urut, validasi penerimaan, tanda tangan QR, serta audit lintas perangkat harus berada di backend sebelum operasional produksi.
