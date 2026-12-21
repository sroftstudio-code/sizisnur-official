# Arsitektur SiZisNur Prototype

## Tujuan dan batas refactor

SiZisNur saat ini adalah aplikasi web statis Vanilla JavaScript dengan SPA History API, database browser schema V5, `localStorage`, dan Service Worker. Tidak ada backend maupun build system. Arsitektur yang dipakai adalah **Modular Monolith**: modul memiliki kepemilikan tanggung jawab yang jelas, tetapi dipaketkan dan dijalankan sebagai satu aplikasi/browser runtime.

Refactor menjaga UI/UX, kontrak DOM/CSS, route, role, schema V5, format data, key storage, proses migrasi, dan business rules. Tidak ada framework atau dependency runtime baru.

## Composition root dan urutan runtime

`index.html` mengatur urutan script secara eksplisit:

1. helper QR yang menjadi dependency UI.
2. `js/app.js` — core app dan infrastructure browser.
3. `js/domains/tenant-territories.js` — domain Master Wilayah dan Domisili.
4. `js/domains/transaction-calculator.js` — domain kalkulasi dan validasi rincian transaksi.
5. `js/presentation/territory-forms.js` — adapter markup/form domain wilayah.
6. `js/domains/deposits/reconciliation-policy.js` — kebijakan status rekonsiliasi setelah koreksi.
7. `js/infrastructure/repositories/deposit-repository-v5.js` — adapter baca data setoran/transaksi untuk schema V5.
8. `js/application/deposits/sync-after-correction.js` — orkestrasi sinkronisasi berita acara setelah koreksi.
9. `js/revision-v5.js` — composition root operasional, migrasi V5, compatibility host, dan renderer.
10. `js/features/notification-center.js` — monitor antrean notifikasi event-driven; dimuat setelah host V5 agar hook penerbitan kartu dan verifikasi transaksi dapat mendaftarkan event.
11. modul fitur lain (platform admin, kontak, portal publik, pengaturan, kanal pesan, handshake Kartu Mustahik, auth, intake, halaman, error, UI enhancements, simulasi).
12. `js/router.js` — navigasi client-side; sengaja dimuat terakhir.

Urutan di atas adalah kontrak runtime, bukan urutan alfabetis. Factory harus tersedia sebelum composition root membuat service; repository dan application service tidak boleh mendahului domain yang menjadi dependency-nya.

## Lapisan dan tanggung jawab

### Core / infrastructure

`js/app.js` memiliki tanggung jawab bootstrap aplikasi, database lokal, state sesi, persistensi, event dispatch, dan facade `window.__SiZisNurBridge`. Bridge menjadi seam kompatibilitas untuk modul yang masih memakai API legacy. Sumber data aktif dapat diganti oleh sinkronisasi tab; modul yang menyimpan referensi koleksi mendaftarkan callback `A.onDatabaseReplace` agar tidak membaca database lama.

### Domain

`js/domains/tenant-territories.js` memiliki aturan tenant-scoped untuk Area/RW/RT, identitas referensi wilayah penilaian, skor 0/50/100, pemetaan domisili, dan migrasi record V5 lama. Factory menerima bridge sebagai dependency; initializer sengaja dipanggil dari `revision-v5.js` tepat pada titik migrasi semula, sehingga urutan mutasi data dan persistensi tidak bergeser.

Domain tidak membuat markup, mengakses `document`, memanggil selector form, atau memiliki renderer.

`js/domains/deposits/reconciliation-policy.js` memuat keputusan murni untuk menghitung status dan tahap berita acara setelah nominal harapan berubah akibat koreksi. Kebijakan mempertahankan ambang pencocokan uang/beras `0.001` dan status yang sudah digunakan V5 (`menunggu`, `selisih`, `kas_diterima`, `selisih_bank`, `terverifikasi`). Modul tidak mengakses DOM, storage, database, atau audit.

### Transaction domain

`js/domains/transaction-calculator.js` memiliki kalkulasi zakat, estimasi form, normalisasi input multi-rincian, validasi kewajiban minimum, dan pembagian kelebihan pembayaran. Formatter nominal, parser angka/beras, periode aktif, daftar kategori, batas jumlah rincian, serta getter kebijakan diinjeksi oleh composition root. Domain tidak mengakses DOM atau koleksi database; penyimpanan transaksi dan orkestrasi submit tetap dikelola V5.

### Repository adapter

`js/infrastructure/repositories/deposit-repository-v5.js` adalah adapter baca terhadap koleksi `deposits` dan `transactions` schema V5. Tenant filter dan urutan `transactionIds` mengikuti perilaku asal. Referensi database di-resolve setiap pemanggilan agar repository tidak tertahan pada object database lama setelah penggantian data lintas-tab. Adapter tidak menyimpan state, memutuskan status rekonsiliasi, menulis schema baru, atau melakukan mutasi bisnis.

### Application service

`js/application/deposits/sync-after-correction.js` mengorkestrasi sinkronisasi berita acara yang terkait dengan transaksi yang dikoreksi. Service menerima repository, policy, clock, actor resolver, ledger writer, serta audit callback melalui dependency injection. Service memperbarui nilai harapan dan metadata koreksi, menambahkan histori sebelum/sesudah, mempertahankan bukti kas fisik dan rekening, menerapkan status domain, menyelaraskan status transaksi terkait sesuai whitelist lama, lalu memanggil jurnal/audit melalui port yang diberikan. Ia tidak membuat UI atau mengetahui detail bridge V5.

### Presentation adapter

`js/presentation/territory-forms.js` mengubah layanan domain menjadi field markup dan memperbarui pilihan RW/RT pada form. Adapter menerima bridge serta hasil factory domain. Ia tidak membaca/mengubah database secara langsung dan tidak menentukan skor atau kebijakan domisili.

### Feature / application modules

Fitur yang sudah terpisah antara lain `notification-center.js` (proyeksi antrean lokal, consent, preview, pembatalan, aturan retensi, scheduler Ramadhan), `message-center.js` (kanal pesan pengguna bersama untuk Email/WhatsApp), `mustahik-whatsapp-handshake.js` (Consent-Based Delivery dan Two-Factor Handshake kartu), `authentication.js`, `identity-validation.js`, `public-intake.js`, `public-portal.js`, `platform-admin.js`, `prototype-settings.js`, `site-contact.js`, `site-pages.js`, `error-pages.js`, `ui-enhancements.js`, dan `verification-simulation.js`. Modul-modul ini beroperasi dalam aplikasi yang sama dan mempertahankan integrasi bridge yang telah digunakan.

### V5 composition compatibility

`js/revision-v5.js` masih merupakan file terbesar dan menampung renderer serta orkestrasi beberapa fitur operasional. Pada tahap ini, domain wilayah/domisili, kalkulator transaksi, dan adapter presentasi telah dipisahkan secara eksplisit; V5 tetap menjadi host kompatibilitas karena beberapa fungsi lama berbagi lexical state dan urutan migrasi. Pemindahan seluruh sisa fitur V5 membutuhkan ekstraksi per bounded context dengan dependency injection dan characterization tests, bukan pemindahan massal yang berisiko mengubah perilaku.

## Aturan dependency

- Composition root menentukan urutan factory dan lifecycle.
- Domain bergantung pada kontrak core yang diinjeksi, bukan pada markup/renderer.
- Presentation bergantung pada layanan domain, bukan database internal.
- Feature module menggunakan facade layanan yang tersedia; hindari menambah akses lintas-modul melalui global baru tanpa kebutuhan kompatibilitas.
- Tidak menggandakan schema, aturan tarif, perhitungan transaksi, ataupun migrasi.
- Listener yang mempertahankan referensi database harus mengikuti `onDatabaseReplace`.
- Script klasik dipisahkan dengan semicolon boundary pada test harness agar IIFE tidak tersambung secara tidak sengaja.

## Data flow antar-domain

Alur wilayah: `form event → V5 presentation entry point → territory-forms adapter → tenant-territories domain service → core bridge / database V5 → localStorage persist → render ulang`.

Alur kalkulator: `form event → V5 application orchestration → transaction-calculator domain (estimasi/normalisasi/validasi) → V5 transaction workflow → core bridge / localStorage → render ulang`. Domain kalkulator menerima dependensi eksplisit dan tidak menangani persistence.

Alur koreksi → rekonsiliasi: `V5 correction workflow → DepositCorrectionSync application service → DepositRepositoryV5 → V5 deposits/transactions → reconciliation policy → update evidence metadata/status + transaction status → injected ledger/audit ports`. Form Tahap 1 dan Tahap 2, renderer setoran, action/form key, dan workflow persetujuan koreksi tetap berada pada entry point V5 yang sama; ekstraksi ini hanya memindahkan sinkronisasi setelah koreksi.

Migrasi wilayah awal mengambil jalur `app bootstrap → V5 composition → domain.initialize()` pada posisi yang sama seperti implementasi sebelumnya. Adapter presentasi baru dibuat setelah domain terinisialisasi; dengan demikian tidak melakukan migrasi atau mutasi seed.

## Performa dan cache

- Tidak ada framework, bundler, atau runtime library tambahan.
- Pemisahan domain menjadi file tersendiri menambah request script; Service Worker memasukkan modul wilayah, kalkulator transaksi, adapter presentasi, serta tiga modul setoran/rekonsiliasi baru pada shell offline, dengan versi cache dinaikkan agar shell lama dihapus ketika aktivasi.
- Tidak ada benchmark browser, memory profile, atau load test pada refactor ini. Karena itu tidak dinyatakan ada peningkatan angka performa; manfaat terukur tahap ini adalah pemeriksaan sintaks seluruh runtime, batas dependency, dan regresi yang berjalan otomatis.
- Optimasi lanjutan harus berbasis profiling, bukan mengubah kalkulasi atau menghapus render yang mungkin dibutuhkan.

## Pengujian dan perintah

Node.js versi modern dengan test runner built-in diperlukan; tidak ada dependency npm eksternal.

```bash
npm run check:js          # syntax check semua js runtime + service worker
npm run check:architecture # dependency/order/cache/boundary test
npm test                  # seluruh tes regresi
npm run verify            # semua pemeriksaan di atas
```

`tests/architecture-cleanup.test.cjs` memeriksa pemuatan script, ketersediaan aset shell, batas domain/repository/application/presentation, urutan factory, serta sinkronisasi lintas-tab. `tests/deposit-reconciliation-modules.test.cjs` menguji policy status, toleransi nominal, scope/urutan repository, database replacement, preservasi bukti, histori, status transaksi, dan port ledger/audit. `tests/correction-reconciliation.test.cjs` tetap menjadi regression test integrasi alur koreksi dan setoran. `tests/tenant-territories.test.cjs` mengunci aturan wilayah/domisili, sedangkan `tests/transaction-calculator.test.cjs`, `tests/transaction-line-adaptivity.test.cjs`, dan `tests/transaction-rejection.test.cjs` mengunci kalkulasi dan validasi transaksi. Test fungsional lain tetap dijalankan menggunakan urutan script baru agar karakterisasi alur tetap identik.

## Arah refactoring selanjutnya

Roadmap ekstraksi setoran/rekonsiliasi, koreksi/buku sumber dana, alokasi, distribusi, reporting, dan penyusutan V5 dijelaskan pada [`ARAH_PENGEMBANGAN_REFACTORING.md`](ARAH_PENGEMBANGAN_REFACTORING.md). Dokumen tersebut mengunci invariant business logic, strategi migrasi bertahap, regression gate, dan Definition of Done.

## Batas tahap ini / tindak lanjut

V5 masih besar; tidak tepat mengklaim semua fungsi operasional sudah dipindahkan menjadi bounded context mandiri. Domain wilayah/domisili dan kalkulator transaksi telah diekstrak. Pada ekstraksi setoran tahap ini, hanya kebijakan status rekonsiliasi dan sinkronisasi berita acara setelah koreksi yang telah dipisahkan; handler/form Tahap 1/2, workflow persetujuan koreksi, posting jurnal V5, renderer, alokasi/penyaluran, dan laporan masih memiliki host di V5 atau modul fitur yang sudah ada. Tahap berikutnya yang aman adalah melanjutkan bounded context setoran secara bertahap (use case dan adapter pembacaan/penyimpanan berikutnya) lalu koreksi/buku sumber dana, memakai port dependency eksplisit dan characterization tests sebelum file lama dipangkas. Setiap tahap harus menjaga output HTML, urutan migrasi, efek persistensi, role/tenant scope, dan event yang terlihat UI.

## Integrasi WhatsApp: GOWA, Reverse OTP, dan handshake Mustahik

Autentikasi WhatsApp memakai Reverse OTP / Out-of-Band: kode tampil pada halaman verifikasi, lalu pengguna memulai percakapan dan mengirim kode dari nomor yang sama. Tidak ada OTP outbound yang dikirim lebih dahulu. Prototype memeriksa sender melalui kontak di Kanal Pesan Demo; produksi wajib mengambil sender ID dari metadata webhook GOWA yang terautentikasi.

Kartu Mustahik mempunyai state machine terpisah. Verifikasi survei saja tidak menerbitkan kartu. Admin memulai sesi, pengguna mengirim `START`/`MULAI`, memberikan consent khusus dengan `YA`, kemudian memasukkan kode Admin yang disampaikan melalui jalur terpisah pada halaman token sekali pakai. Setelah dua faktor, status survei, relasi person, dan nomor cocok, kartu diterbitkan dan job Email/WhatsApp dibuat. Jalur Email/lokal sengaja Email-only.

`js/features/notification-center.js` mengatur job dan consent; `js/features/message-center.js` menyimulasikan pesan pengguna; `js/features/mustahik-whatsapp-handshake.js` mengatur percakapan kartu; dan `js/authentication.js` / `js/public-intake.js` memproses Reverse OTP. `js/whatsapp-magic-link.js` serta route lama hanya dipertahankan untuk kompatibilitas, bukan jalur verifikasi WhatsApp baru.

Pusat antrean lokal mematuhi maksimal 50 pesan WhatsApp per hari per lembaga, jeda minimum tetap 30 menit per penerima, dan jeda global minimum 60 detik antar-job. Worker simulasi memproses satu job per siklus. Jadwal deterministik `Asia/Jakarta`; tidak memakai jeda acak atau rotasi isi untuk menyamarkan otomasi. Status `simulasi-terkirim` hanya berarti job due muncul di inbox demo, bukan pesan dikirim provider. Menu Notifikasi tidak menyediakan kirim manual/isi bebas. Template dirender per penerima/tenant/kanal dengan footer layanan tenant; setiap struk transaksi pada Email/WhatsApp membawa preview lampiran dengan SVG QR dari token transaksi otoritatif, serta ekspor PNG/cetak-PDF pada Kanal Pesan Demo. File binary/MIME attachment dan media GOWA masih memerlukan backend/provider produksi.

GOWA hanya gateway transport di sisi server. Challenge, TTL, kode/token, rate-limit, consent, tenant scope, idempotency, replay prevention, outbox, opt-out, dan business flow tetap tanggung jawab backend SiZisNur. Repo ini tidak menyertakan backend, worker, instance GOWA, atau webhook aktif. Detail rancangan ada pada [`WHATSAPP_GOWA_INTEGRATION.md`](WHATSAPP_GOWA_INTEGRATION.md), [`VERIFIKASI_AKUN_SIMULASI.md`](VERIFIKASI_AKUN_SIMULASI.md), [`CENTRA_NOTIFIKASI_OTOMATIS.md`](CENTRA_NOTIFIKASI_OTOMATIS.md), dan [`KANAL_PESAN_SIMULASI.md`](KANAL_PESAN_SIMULASI.md).
