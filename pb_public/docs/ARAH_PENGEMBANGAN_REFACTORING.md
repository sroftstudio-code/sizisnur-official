# Arah Pengembangan Refactoring SiZisNur

**Status dokumen:** Panduan teknis untuk tahap refactoring berikutnya  
**Ruang lingkup:** Modular Monolith, Clean Architecture, modularity, maintainability, dan performance  
**Basis kondisi:** Prototype SiZisNur hasil refactor bertahap yang didokumentasikan pada `docs/ARCHITECTURE.md` dan `docs/QA_HASIL_PENGUJIAN.md`

---

## 1. Tujuan

Dokumen ini menjadi arah pengembangan refactoring SiZisNur setelah pemisahan awal domain Master Wilayah/Domisili dan kalkulator transaksi. Fokus tahap berikutnya adalah mengurangi tanggung jawab yang masih terkonsentrasi di `js/revision-v5.js`, terutama pada:

1. Setoran dan rekonsiliasi.
2. Koreksi transaksi dan buku sumber dana per kategori.
3. Alokasi dan persetujuan.
4. Batch dan distribusi/penyaluran.
5. Pelaporan, arsip, dan audit.
6. Composition root serta pengurangan compatibility layer V5 secara bertahap.

Tujuan refactoring adalah memperjelas kepemilikan modul, memisahkan aturan bisnis dari orkestrasi dan antarmuka, mengurangi coupling, serta memudahkan pengujian dan pemeliharaan.

**Refactoring tidak dimaksudkan untuk mendesain ulang proses bisnis.** UI/UX, perilaku interaksi, hak akses, urutan proses, hasil kalkulasi, status, struktur data, dan kontrak integrasi yang sedang berlaku harus tetap dipertahankan kecuali ada keputusan perubahan bisnis tersendiri yang disetujui dan diuji sebagai pekerjaan terpisah.

## 2. Prinsip yang tidak boleh dilanggar

### 2.1 Refactor internal, bukan perubahan fitur

- Hasil yang dilihat dan dialami pengguna harus tetap sama.
- Jangan menggabungkan, menghapus, atau mengubah langkah proses bisnis hanya karena struktur kode sedang dipisah.
- Jangan mengubah teks UI, markup, class CSS, selector, action key, form key, route, maupun urutan pemuatan tanpa kebutuhan teknis yang jelas dan test pembanding.
- Jangan mengganti format nominal, pembulatan, satuan uang/beras, status, atau aturan tanggal.

### 2.2 Pertahankan kompatibilitas data

- Database prototype tetap menggunakan schema V5.
- Nama koleksi, properti record, ID relasi, nilai enum/status, format tanggal, key `localStorage`, serta proses migrasi lama harus diperlakukan sebagai kontrak.
- Jangan melakukan rename atau migrasi schema sebagai bagian dari ekstraksi modul biasa.
- Jangan mengubah data historis untuk membuatnya tampak konsisten. Kasus legacy harus ditangani dengan adapter/pemetaan eksplisit dan jejak audit.

### 2.3 Batas tenant dan role wajib tetap identik

- Setiap pembacaan dan mutasi tetap dibatasi oleh tenant yang sedang aktif, sesuai aturan role yang berlaku.
- Data keuangan lintas role hanya boleh menggunakan query sumber yang memang ditentukan oleh aturan bisnis saat ini.
- Pemeriksaan role tidak boleh hanya berada di UI. Validasi saat menjalankan use case tetap diperlukan.
- Persetujuan yang membutuhkan dua pihak berbeda tetap harus menolak aktor yang sama.

### 2.4 Tidak menebak data keuangan

- Jangan menurunkan kategori sumber dana dari total agregat bila detail sumber tidak tersedia.
- Jangan mengubah koreksi historis tanpa pemetaan yang dapat dibuktikan.
- Jangan menggunakan saldo satu kategori untuk menutup kekurangan kategori lain.
- Jangan menimpa bukti fisik, mutasi rekening, atau histori penyaluran ketika nilai harapan berubah akibat koreksi.

### 2.5 UI adalah kontrak eksternal

Pemisahan presentation tidak boleh mengubah tampilan atau interaksi. Adapter baru harus menerima input dari event/UI yang sudah ada dan menghasilkan markup/aksi yang kompatibel. Seluruh perubahan tampilan yang disengaja harus menjadi pekerjaan terpisah dari refactor ini.

---

## 3. Kondisi arsitektur saat ini

### 3.1 Fondasi runtime

SiZisNur adalah aplikasi web Vanilla JavaScript dengan script klasik, SPA berbasis History API, penyimpanan browser lokal, dan Service Worker. Belum ada backend terpusat maupun bundler/framework runtime. Karena itu, pendekatan yang paling sesuai adalah **Modular Monolith pada satu browser runtime**, bukan memecah aplikasi menjadi microservices.

`index.html` bertindak sebagai pengatur urutan pemuatan script. Urutan tersebut merupakan bagian dari kontrak runtime. `js/app.js` menyediakan bootstrap, database lokal, state, persistensi, serta facade `window.__SiZisNurBridge`. Modul fitur dan `js/revision-v5.js` masih menggunakan sebagian kontrak kompatibilitas tersebut.

### 3.2 Bagian yang sudah dipisahkan

- `js/domains/tenant-territories.js`: aturan Master Wilayah, RW/RT, domisili, dan migrasi terkait.
- `js/domains/transaction-calculator.js`: kalkulasi, normalisasi, dan validasi rincian transaksi.
- `js/presentation/territory-forms.js`: adapter field dan kontrol form wilayah.
- Modul fitur yang sudah terpisah, termasuk autentikasi, portal publik, administrasi platform, pengaturan, halaman, dan routing.

Ekstraksi tersebut menjadi pola awal untuk pekerjaan berikutnya: domain menerima dependency melalui kontrak, presentation menangani markup/interaksi, dan V5 tetap menjadi host selama adapter kompatibilitas masih dibutuhkan.

### 3.3 Bagian yang masih terkonsentrasi di V5

`js/revision-v5.js` masih menampung renderer, event/action handler, form handler, dan sejumlah alur operasional yang saling berhubungan. Contoh tanggung jawab yang masih berada di sana:

- halaman dan proses setoran/rekonsiliasi;
- jurnal dasar dan jurnal penyesuaian;
- koreksi transaksi dan pemetaan koreksi historis;
- saldo kategori, komitmen, dan penahanan alokasi;
- pembuatan/persetujuan alokasi;
- pembuatan batch dan pencatatan penyaluran;
- sejumlah agregasi dashboard, laporan, dan arsip.

Fungsi-fungsi terkait dapat ditemukan antara lain pada `depositsPageV5`, `depositStage1Modal`, `depositStage2Modal`, `syncDepositAfterCorrection`, `ledgerRecordForDeposit`, `reconciledCategorySourceBalances`, `distributionFundBalances`, `flexibleAllocationModal`, `createFlexibleAllocation`, `allocationPageV5`, `distributionPageV5`, `addDistributionRecord`, `correctionPage`, `openBatchModal`, dan `batchView`.

Nama dan lokasi fungsi tersebut merupakan peta awal untuk inspeksi, bukan kontrak API modul baru. Kontrak final harus dirancang setelah seluruh pemanggil, mutasi data, event, dan side effect ditelusuri.

### 3.4 Test yang sudah tersedia dan harus dipertahankan

Test yang paling berkaitan dengan roadmap ini mencakup:

- `tests/correction-reconciliation.test.cjs`
- `tests/ramadan-fund-policy.test.cjs`
- `tests/amil-shifts.test.cjs`
- `tests/period-archive-export.test.cjs`
- `tests/period-draft-delete.test.cjs`
- `tests/dashboard-analytics.test.cjs`
- `tests/transaction-actor-scope.test.cjs`
- `tests/architecture-cleanup.test.cjs`

Suite lainnya tetap menjadi bagian dari regression gate karena proses setoran, alokasi, dan distribusi memengaruhi role, tenant, dashboard, arsip periode, autentikasi, dan alur transaksi lintas kanal.

---

## 4. Arsitektur target

Struktur berikut adalah **arah tujuan bertahap**, bukan instruksi untuk membuat semua direktori kosong atau memindahkan semua fungsi sekaligus.

```text
js/
├── core/
│   ├── database/
│   ├── state/
│   ├── events/
│   ├── errors/
│   └── utils/
│
├── domains/
│   ├── identity/
│   ├── tenants/
│   ├── territories/
│   ├── transactions/
│   ├── deposits/
│   ├── reconciliation/
│   ├── corrections/
│   ├── fund-ledger/
│   ├── allocation/
│   ├── distribution/
│   └── reporting/
│
├── application/
│   ├── deposits/
│   ├── reconciliation/
│   ├── corrections/
│   ├── allocation/
│   ├── distribution/
│   └── reporting/
│
├── infrastructure/
│   ├── repositories/
│   ├── persistence/
│   ├── storage/
│   └── adapters/
│
├── presentation/
│   ├── pages/
│   ├── forms/
│   ├── tables/
│   ├── modals/
│   └── adapters/
│
├── modules/
│   ├── authentication/
│   ├── public-portal/
│   ├── platform-admin/
│   └── settings/
│
├── app.js
├── revision-v5.js  # compatibility host sementara
└── router.js
```

Pembagian lapisan:

| Lapisan | Tanggung jawab | Tidak boleh menjadi tempat untuk |
|---|---|---|
| `core` | Kontrak runtime umum, tipe error, event, dan utilitas lintas fitur | Aturan bisnis ZIS yang spesifik |
| `domains` | Entity/value, aturan, kebijakan, validasi bisnis, kalkulasi murni | DOM, markup, localStorage, atau detail UI |
| `application` | Use case dan orkestrasi antar-domain | HTML, selector DOM, atau query database langsung |
| `infrastructure` | Adapter database V5, repository, storage, sinkronisasi, dan integrasi browser | Memutuskan kebijakan bisnis |
| `presentation` | Form, modal, tabel, halaman, event adapter, dan rendering | Menghitung saldo atau menetapkan kebijakan dana |
| `modules` | Composition/feature modules untuk kapabilitas aplikasi | Menjadi tempat penampungan fungsi tanpa batas domain |

### 4.1 Dependency rule

Arah dependensi yang diharapkan:

```text
Presentation
     ↓
Application  →  Domain
     ↓             ↑
Ports / Contracts ┘
     ↑
Infrastructure adapters
```

- Domain tidak mengimpor atau memanggil presentation, DOM, storage, atau bridge aplikasi.
- Application menerima repository, clock, actor context, audit/event publisher, dan dependency lain melalui port yang eksplisit.
- Infrastructure mengimplementasikan port menggunakan database V5 dan API browser yang tersedia.
- Presentation memanggil use case dan menerjemahkan hasil menjadi UI yang sudah ada.
- Composition root menyusun dependency konkret dan urutan lifecycle.
- Hindari global baru per domain. Jika compatibility global masih dibutuhkan, aksesnya harus dibatasi pada adapter dan composition root.

### 4.2 Tetap menggunakan script klasik selama belum ada keputusan migrasi build

Refactor ini tidak mensyaratkan penambahan bundler, framework, atau dependency eksternal. Factory/IIFE dan pola pemuatan script klasik dapat dipertahankan sementara. Setiap modul baru harus:

- memiliki kontrak factory/initializer yang jelas;
- tidak bergantung pada urutan global yang tidak terdokumentasi;
- didaftarkan dalam urutan yang eksplisit pada composition root;
- disertakan dalam Service Worker bila menjadi bagian shell offline;
- diuji pada browser harness dengan batas file dan semicolon yang benar.

Perubahan ke ES Modules/bundler, bila kelak dibutuhkan, harus menjadi proyek migrasi tersendiri dengan test kompatibilitas dan analisis offline/cache.

---

## 5. Peta bounded context dan batas tanggung jawab

### 5.1 Setoran dan rekonsiliasi

Kandidat modul:

```text
 domains/deposits/
   ├── deposit-record.js
   └── deposit-policy.js
 domains/reconciliation/
   ├── reconciliation-policy.js
   └── reconciliation-result.js
 application/deposits/
   ├── create-deposit.js
   └── record-physical-handover.js
 application/reconciliation/
   └── reconcile-bank-record.js
 infrastructure/repositories/
   └── deposit-repository-v5.js
 presentation/pages/
   └── deposits-page.js
```

Pemisahan ini harus tetap menghormati alur yang sekarang berjalan:

1. Berita acara setoran dibuat terhadap transaksi/shift yang memenuhi syarat.
2. **Tahap 1** mencatat kas fisik dan beras yang diterima serta membandingkannya dengan nilai harapan sistem.
3. **Tahap 2** mencocokkan mutasi rekening/logistik terhadap penerimaan fisik.
4. Status akhir `terverifikasi` menjadi sumber bagi perhitungan penerimaan terverifikasi.
5. Perbedaan nilai tetap dapat membuka tahap pemeriksaan yang sesuai, bukan disamarkan sebagai cocok.

Aturan status, nilai default form, kewenangan Bendahara/Pengurus, catatan, aktor, timestamp, dan audit yang sudah ada harus dikarakterisasi sebelum dipindahkan.

### 5.2 Koreksi dan buku sumber dana

Koreksi transaksi sebaiknya menjadi bounded context tersendiri karena menghubungkan transaksi asal, berita acara, jurnal, buku kategori, dan alokasi.

```text
 domains/corrections/
   ├── correction-policy.js
   ├── correction-category-ledger.js
   └── legacy-category-mapping.js
 domains/fund-ledger/
   ├── category-ledger.js
   └── source-balance.js
 application/corrections/
   ├── request-correction.js
   ├── review-correction.js
   ├── cancel-correction.js
   └── map-legacy-correction.js
```

Pemisahan ini bukan izin untuk mengubah model koreksi. Kontrak saat ini yang harus dipertahankan dijelaskan pada `docs/KOREKSI_TERKENDALI_DAN_REKONSILIASI.md`.

### 5.3 Alokasi

Kandidat modul:

```text
 domains/allocation/
   ├── allocation-policy.js
   ├── allocation-commitment.js
   └── allocation-correction-hold.js
 application/allocation/
   ├── create-allocation.js
   ├── submit-allocation.js
   ├── review-allocation.js
   ├── calculate-fund-availability.js
   └── review-correction-hold.js
 infrastructure/repositories/
   └── allocation-repository-v5.js
 presentation/pages/
   └── allocation-page.js
```

Domain allocation bertanggung jawab atas validitas sumber dana, status komitmen, dan kebijakan penerima. Application mengorkestrasi pembuatan, pengajuan, persetujuan, dan peninjauan hold. Query saldo sebaiknya menggunakan port buku sumber dana, bukan menyalin rumus saldo ke beberapa layar.

### 5.4 Batch dan distribusi

Kandidat modul:

```text
 domains/distribution/
   ├── distribution-policy.js
   ├── batch-policy.js
   └── recipient-eligibility.js
 application/distribution/
   ├── create-batch.js
   ├── assign-volunteer.js
   ├── record-delivery.js
   └── complete-batch.js
 infrastructure/repositories/
   └── distribution-repository-v5.js
 presentation/pages/
   ├── distribution-page.js
   └── volunteer-page.js
```

Batas ini harus mempertahankan relasi batch → alokasi → penerima, assignment Relawan, kemajuan/completed count, dan pencegahan pencatatan penerima dua kali pada alokasi/batch yang sama sesuai perilaku yang sedang berlaku.

### 5.5 Reporting, dashboard, arsip, dan audit

Reporting sebaiknya menjadi read model/query module yang membaca hasil domain operasional, bukan tempat untuk menjalankan atau memperbaiki transaksi.

Kandidat tanggung jawab:

- query ringkasan penerimaan, saldo, alokasi, dan penyaluran;
- agregasi per kategori, periode, tenant, role, dan media;
- sumber data dashboard dan grafik;
- ekspor arsip periode;
- penyajian riwayat audit.

Read model tidak boleh menghitung ulang kebijakan bisnis secara berbeda dari domain operasional. Formula agregasi harus diuji dengan fixture yang sama dengan sumber transaksi.

---

## 6. Invariant business logic yang wajib dikunci

Invariant berikut berasal dari perilaku prototype yang saat ini dijelaskan pada kode dan dokumen kebijakan. Setiap ekstraksi modul wajib menjaga invariant yang relevan.

### 6.1 Setoran dan rekonsiliasi

- Setoran menghubungkan transaksi dengan tenant, periode, shift, dan aktor sesuai relasi yang sudah tersimpan.
- Pencocokan membedakan nilai harapan, kas/beras fisik yang diterima, dan mutasi rekening/logistik.
- Status `terverifikasi` hanya dicapai setelah tahapan yang diwajibkan selesai dan nilai cocok sesuai kebijakan.
- Nilai aktual fisik maupun rekening adalah bukti historis. Koreksi nilai harapan tidak boleh menimpa bukti tersebut.
- Jika nilai harapan berubah setelah koreksi, tahap yang terdampak harus dibuka ulang sebagaimana aturan yang ada.
- Verifikasi ulang harus idempoten: jurnal dasar `ZIS-IN` dan `ZIS-RICE-IN` tidak boleh terduplikasi.

### 6.2 Koreksi dan jurnal

- Rincian sumber transaksi `transactions.lines` tidak ditimpa oleh koreksi.
- Pengajuan koreksi menyimpan target per kategori/media; persetujuan menghitung delta terhadap buku kategori efektif terkini.
- Jumlah kategori uang dan beras harus tie-out dengan total transaksi efektif.
- Beras hanya valid untuk kategori Zakat Fitrah.
- Koreksi yang ditolak/dibatalkan tidak mengubah saldo atau membuat jurnal penyesuaian.
- Jurnal dasar merekam nilai transaksi asal; jurnal koreksi agregat merekam delta. Jangan mencatat delta kategori sekali lagi sebagai jurnal kas agregat karena akan menggandakan nilai.
- Koreksi lama tanpa `categoryDeltas` harus dipetakan berdasarkan bukti. Sistem tidak boleh menebak komposisi kategori.
- Pengajuan aktif ganda untuk satu transaksi tetap ditolak; aktor, waktu, alasan, dan status keputusan tetap tercatat.

### 6.3 Buku sumber dana dan saldo tersedia

- Penerimaan kategori yang menjadi dasar saldo hanya berasal dari transaksi tenant/periode yang terkait dengan setoran `terverifikasi`.
- Saldo dipisah per kategori dan media; uang dan beras tidak dijumlahkan menjadi satu kuantitas.
- Hanya Zakat Fitrah, Fidyah, dan Kafarat yang menjadi sumber alokasi internal menurut kebijakan saat ini.
- Zakat Maal, Zakat Profesi, dan Infak/Sedekah tetap tercatat pada subbuku/arsip tetapi tidak masuk alokasi internal.
- Zakat Fitrah hanya dapat menjadi sumber alokasi internal pada periode yang secara eksplisit ditandai Ramadhan.
- Fidyah dan Kafarat hanya memiliki saldo uang internal; beras hanya untuk Zakat Fitrah.
- Saldo tersedia kategori = penerimaan terverifikasi kategori dikurangi komitmen alokasi aktif pada kategori yang sama.
- Alokasi yang ditolak, batal, atau expired tidak dihitung sebagai komitmen sesuai aturan saat ini.
- Data koreksi/alokasi historis yang belum terpetakan menahan proses yang relevan; jangan menyelesaikannya dengan asumsi atau default.

### 6.4 Kelayakan penerima dan distribusi

- Penerima harus berstatus `terverifikasi`.
- Zakat Fitrah memperbolehkan seluruh delapan asnaf yang sudah didefinisikan sistem.
- Fidyah dan Kafarat hanya memperbolehkan Fakir dan Miskin.
- Kelayakan harus diperiksa di semua titik yang relevan: pemilihan penerima, pengajuan alokasi, persetujuan, pembentukan batch, dan konfirmasi penyaluran.
- Penerima yang sudah tercatat tersalurkan tidak boleh dicatat dua kali pada alokasi yang sama.
- Pencatatan distribusi yang sudah terjadi adalah histori; koreksi sumber dana tidak boleh menghapus atau menulis ulang penyaluran tersebut.

### 6.5 Hold akibat koreksi

- Koreksi yang mengurangi kategori dengan alokasi aktif menempatkan alokasi terdampak dalam `correctionHold`.
- Hold menghentikan proses lanjutan yang sudah dilindungi sistem, termasuk pengajuan/persetujuan atau pembentukan batch dan konfirmasi penyaluran.
- Pelepasan memerlukan pemeriksaan Bendahara, tinjauan Pengurus setelahnya oleh akun berbeda, buku kategori yang sudah dipetakan/valid, dan saldo kategori yang cukup terhadap seluruh komitmen.
- Hold tidak boleh dilepas hanya karena total dana gabungan mencukupi bila kategori sumbernya tidak cukup.

### 6.6 Multi-tenancy, role, dan audit

- Setiap repository query/mutasi harus mempertahankan tenant scope.
- Visibility role tidak boleh dipakai sebagai pengganti perhitungan sumber dana tenant-wide yang memang diwajibkan untuk hasil sama lintas role.
- Otorisasi diperiksa kembali saat use case dijalankan, bukan hanya saat tombol dirender.
- Audit event, actor ID, waktu, alasan, dan event sinkronisasi yang sudah digunakan tidak boleh hilang atau berubah tanpa kontrak migrasi dan test.

---

## 7. Strategi ekstraksi bertahap

### Fase 0 — Baseline dan peta dependensi

**Tujuan:** mengetahui perilaku sebenarnya sebelum memindahkan kode.

Pekerjaan:

1. Jalankan `npm run verify` dan simpan hasilnya sebagai baseline.
2. Baca alur setoran, koreksi, saldo, alokasi, batch, distribusi, dan laporan dari UI sampai mutasi data/persistensi.
3. Petakan setiap fungsi yang dibagikan, variabel closure, event, collection, global bridge, audit, enqueue sync, serta pemanggilnya.
4. Buat diagram status transition dan tabel input/output untuk tiap use case.
5. Identifikasi invariant yang belum punya test otomatis; tambahkan test karakterisasi sebelum ekstraksi.

**Kriteria selesai:** tidak ada fungsi kritis yang dipindahkan hanya berdasarkan nama atau tebakan. Semua side effect penting sudah tercatat.

### Fase 1 — Setoran dan rekonsiliasi

**Tujuan:** memisahkan aturan setoran/reconciliation dari form, renderer, dan event handler.

Urutan:

1. Ekstrak kalkulasi nilai harapan, pembandingan toleransi nominal, dan aturan transisi status ke domain service murni.
2. Ekstrak use case pembuatan berita acara dan pencatatan Tahap 1.
3. Ekstrak use case pencatatan Tahap 2 dan finalisasi rekonsiliasi.
4. Pisahkan pencatatan jurnal ke port/application service tanpa mengubah kode jurnal atau referensinya.
5. Buat repository adapter untuk koleksi V5; jangan mengubah schema.
6. Hubungkan UI lama melalui adapter, pertahankan nama action/form dan urutan render.

**Gerbang penerimaan:** seluruh test setoran/koreksi lulus; transisi status, bukti fisik/bank, audit, jurnal, idempotensi, serta perilaku role/tenant sama dengan baseline.

### Fase 2 — Koreksi dan buku sumber dana

**Tujuan:** membuat koreksi dan perhitungan saldo kategori menjadi layanan terpisah yang dapat digunakan alokasi dan laporan.

Urutan:

1. Pisahkan fungsi normalisasi/validasi category targets, category deltas, dan tie-out.
2. Pisahkan pembentukan effective category ledger dan pemetaan koreksi legacy.
3. Pisahkan query penerimaan kategori dari transaksi yang sudah terverifikasi.
4. Ekstrak saldo kategori, committed amount, shortfall, serta deteksi over-commitment ke satu implementasi kanonis.
5. Pisahkan mekanisme `correctionHold` sebagai policy/use case, bukan mutasi tersebar pada UI.
6. Pertahankan journal posting, category subledger, dan aggregate totals sebagai jalur yang berbeda sebagaimana kontrak saat ini.

**Gerbang penerimaan:** test koreksi sebelum/sesudah rekonsiliasi, koreksi per kategori, legacy mapping, saldo lintas role, dan hold/release berjalan identik.

### Fase 3 — Alokasi

**Tujuan:** memisahkan aturan dana dan penerima dari pembuatan/persetujuan rencana.

Urutan:

1. Gunakan port buku sumber dana dari Fase 2; jangan duplikasi query saldo.
2. Ekstrak validasi sumber dana, periode Ramadhan, kategori internal, media, dan kelayakan Mustahik.
3. Ekstrak komitmen dan perhitungan saldo tersedia per kategori.
4. Ekstrak use case membuat, mengajukan, menyetujui/menolak, serta mengaudit alokasi.
5. Pastikan `correctionHold` diperiksa pada setiap use case yang saat ini dilindungi.
6. Pertahankan tampilan saldo, label, urutan daftar, dan aksi role yang sama.

**Gerbang penerimaan:** tidak ada over-allocation; dana lintas kategori tidak bercampur; saldo dan penerima sesuai hasil baseline pada dataset yang sama.

### Fase 4 — Batch dan distribusi

**Tujuan:** memisahkan pembentukan batch, penugasan relawan, dan konfirmasi penerimaan.

Urutan:

1. Ekstrak kebijakan pembentukan batch dari alokasi yang berstatus dan bersumber sah.
2. Ekstrak validasi penugasan Relawan dan daftar penerima.
3. Ekstrak pencarian/validasi Mustahik terhadap batch yang ditugaskan.
4. Ekstrak use case pencatatan distribusi dan perubahan progres batch.
5. Pertahankan deteksi penerima duplikat, pemeriksaan asnaf, tenant scope, serta status batch.
6. UI Relawan tetap menggunakan alur scan QR/manual yang sama.

**Gerbang penerimaan:** setiap penerima yang sudah tersalurkan tidak dapat dicatat ulang pada alokasi yang sama; hanya Relawan yang berwenang dapat mencatat penerima sesuai batch tugasnya.

### Fase 5 — Reporting, audit, dan arsip periode

**Tujuan:** memisahkan query/read model dari command/use case.

Urutan:

1. Inventarisasi semua metrik dashboard, grafik, ringkasan, laporan, dan export.
2. Definisikan sumber data resmi untuk setiap metrik (verified deposits, approved allocations, delivered distributions, dan relasi historis yang sudah ditentukan).
3. Ekstrak query read-only tanpa menambahkan efek samping atau menormalisasi data saat render.
4. Pastikan filter periode, tenant, role, kategori, media, dan status menghasilkan output yang sama.
5. Pertahankan referensi arsip dan hubungan lintas record dalam ekspor periode.

**Gerbang penerimaan:** angka dashboard, tabel, chart, CSV/XLSX/PDF, dan arsip cocok dengan baseline pada fixture yang sama.

### Fase 6 — Final cleanup dan penyusutan V5

**Tujuan:** mengurangi V5 menjadi compatibility shell minimal, lalu menghapusnya hanya saat seluruh pemanggil telah dipindahkan.

Pekerjaan:

1. Pindahkan page renderer dan event adapter ke `presentation/` setelah use case domain stabil.
2. Buat composition root eksplisit yang merakit repository, use case, dan page adapter.
3. Alihkan pemanggil satu per satu; jangan mengganti semua action handler sekaligus.
4. Tambahkan test yang memastikan modul baru menjadi satu-satunya implementasi untuk setiap use case.
5. Hapus forwarding/legacy function hanya setelah pencarian pemanggil, test, dan browser smoke test membuktikan tidak ada consumer tersisa.
6. Perbarui urutan script, Service Worker cache, dokumentasi, dan pemeriksaan arsitektur.

**Gerbang penerimaan:** tidak ada business logic duplikat atau import/global silang yang tidak disetujui; semua test dan smoke test lulus; file lama dapat dihapus tanpa perubahan perilaku.

---

## 8. Strategi pengujian dan perlindungan regresi

Pengujian harus berjalan sebelum, selama, dan sesudah ekstraksi. Jangan menunggu sampai semua modul selesai dipindahkan.

### 8.1 Jenis test

| Jenis | Sasaran | Contoh pemeriksaan |
|---|---|---|
| Characterization | Mengunci perilaku lama | input yang sama menghasilkan output/status/mutasi yang sama |
| Domain unit | Aturan murni | nilai, kategori, satuan, eligibility, pembulatan, transisi status |
| Application/use-case | Urutan orkestrasi | otorisasi, urutan repository, audit, event, persistensi |
| Repository contract | Adapter V5 | tenant scope, mapping field, urutan baca/tulis, legacy record |
| Integration | Antar bounded context | koreksi → setoran → saldo kategori → hold alokasi |
| Regression | Seluruh aplikasi | seluruh suite `tests/*.test.cjs` |
| Architecture | Batas dependensi | domain tanpa DOM/storage, application tanpa UI, script order/cache benar |
| Browser smoke/UAT | Runtime nyata | login role, alur setoran, approval, batch, scan/konfirmasi, navigasi |

### 8.2 Test pembanding sebelum/sesudah

Untuk setiap use case yang diekstrak, jalankan skenario yang sama terhadap implementasi lama dan baru menggunakan fixture yang identik. Bandingkan setidaknya:

- nilai return dan pesan validasi;
- status sebelum/sesudah;
- record yang ditambah, diubah, atau tetap tidak berubah;
- total uang dan beras secara terpisah;
- jurnal dan referensinya;
- audit log dan actor/timestamp fields;
- event/queue yang dihasilkan;
- HTML/aksi UI yang relevan.

Perbandingan harus mengabaikan hanya nilai nondeterministik yang memang diinjeksikan (misalnya waktu/ID), bukan mengabaikan perubahan bisnis.

### 8.3 Test transaksi keuangan yang perlu diperluas

Pastikan suite mencakup paling tidak:

- selisih kas fisik dan beras;
- selisih rekening/logistik;
- koreksi sebelum Tahap 1 dan sesudah Tahap 2;
- bukti aktual yang tidak tertimpa koreksi;
- verifikasi ulang yang idempoten;
- jurnal dasar dan jurnal penyesuaian tidak terduplikasi;
- koreksi antar kategori dengan total tetap seimbang;
- koreksi historis belum dipetakan;
- saldo kategori dan komitmen aktif;
- over-commitment dan hold;
- review hold oleh Bendahara dan Pengurus yang berbeda;
- perubahan status/eligibility Mustahik setelah draft alokasi dibuat;
- penerima duplikat pada batch/alokasi;
- akses tenant/role negatif (unauthorized access ditolak).

### 8.4 Regression gate wajib

Perintah verifikasi yang tersedia:

```bash
npm run check:js
npm run check:architecture
npm test
npm run verify
```

`npm run verify` harus lulus sebelum setiap tahap digabungkan. Test baru harus dimasukkan ke `npm test`; hindari test yang hanya dijalankan manual tanpa tercatat pada pipeline verifikasi.

### 8.5 Batas test otomatis

Test Node dengan mock browser membuktikan aturan dan perilaku yang dimodelkan di harness, tetapi bukan pengganti uji browser nyata. Setiap tahap besar tetap memerlukan smoke test manual di browser, termasuk layout desktop/mobile, modal/form, cetak bila terkait, offline/cache, dan alur role.

---

## 9. Panduan performa

Tujuan performance adalah mengurangi kerja yang tidak perlu tanpa mengubah output atau urutan efek samping.

Prioritas:

1. Ukur dahulu: waktu render halaman, jumlah pemanggilan query/selector, jumlah iterasi koleksi besar, ukuran script, cache hit, dan memory profile bila tersedia.
2. Hindari menghitung buku kategori/saldo yang sama berkali-kali pada satu render. Pertimbangkan read model/cache per periode dengan invalidation yang jelas saat transaksi, koreksi, setoran, alokasi, atau distribusi berubah.
3. Gunakan `Map`/`Set` untuk lookup berulang pada koleksi besar bila hasilnya identik dan tidak mengubah urutan output.
4. Pisahkan query read-only dari mutasi agar render tidak memicu normalisasi/persistensi tersembunyi.
5. Pertahankan pagination, filter, dan ekspor seluruh record sesuai perilaku sekarang.
6. Hindari lazy loading yang mengubah urutan inisialisasi atau memutus dukungan offline. Ukur dampak tambahan request file script.
7. Pastikan listener, subscription, dan callback database replacement tidak terdaftar ganda.

Tidak boleh mengklaim performa meningkat hanya karena file lebih kecil atau jumlah modul bertambah. Klaim peningkatan harus didukung benchmark yang dapat diulang dan dataset uji yang dicatat.

---

## 10. Compatibility layer dan strategi migrasi

Karena V5 masih menjadi host bagi fungsi yang memakai closure/state bersama, adapter kompatibilitas merupakan bagian dari strategi migrasi, bukan kegagalan arsitektur.

Aturannya:

- Pertahankan API bridge dan entry point legacy selama masih dipakai modul lain.
- Adapter lama hanya meneruskan input ke use case baru; jangan menyimpan aturan bisnis duplikat di adapter.
- Gunakan repository adapter untuk mengakses koleksi V5, bukan memberikan seluruh database ke semua domain.
- Jangan menyimpan referensi array/collection yang dapat diganti saat sinkronisasi tab tanpa mengikuti hook/callback penggantian database yang sudah ada.
- Pertahankan nama action/form/route sampai seluruh UI adapter selesai dimigrasikan.
- Buat daftar consumer setiap fungsi legacy sebelum dihapus.
- Jangan mencampur migrasi schema V5 dengan ekstraksi domain.

`revision-v5.js` baru boleh dihapus atau dipecah total bila seluruh pemanggil telah dipetakan, tidak ada duplikasi logic, semua test karakterisasi/regresi lulus, dan browser smoke test membuktikan alur aktual tetap sama.

---

## 11. Definition of Done setiap fase

Satu fase refactoring dinyatakan selesai hanya bila seluruh kriteria berikut terpenuhi:

- [ ] Alur lama dan pemanggil fungsi sudah dipetakan.
- [ ] Aturan bisnis/invariant yang terdampak sudah ditulis dan punya test.
- [ ] Domain tidak mengakses DOM, localStorage, atau bridge secara langsung.
- [ ] Use case tidak melakukan rendering atau query selector.
- [ ] Repository/adapter menjaga schema dan kontrak data V5.
- [ ] Tenant scope, role authorization, audit, dan event sinkronisasi tetap benar.
- [ ] Action key, form key, route, markup, dan perilaku UI tidak berubah.
- [ ] Tidak ada implementasi business logic ganda antara modul baru dan V5.
- [ ] Test domain, use case, integration, architecture, dan seluruh regression suite lulus.
- [ ] Browser smoke test untuk skenario terkait telah dilakukan.
- [ ] Service Worker cache dan script loading diperbarui jika ada file runtime baru.
- [ ] Dokumentasi arsitektur, QA, dan roadmap diperbarui.
- [ ] Tidak ada klaim performa tanpa benchmark.

---

## 12. Prioritas kerja yang direkomendasikan

| Prioritas | Bounded context | Alasan urutan |
|---|---|---|
| P0 | Peta dependensi dan characterization test | Mengurangi risiko ekstraksi tanpa pemahaman side effect |
| P1 | Setoran dan rekonsiliasi | Menjadi dasar transaksi terverifikasi dan sumber dana |
| P2 | Koreksi dan buku sumber dana | Menentukan saldo kategori efektif dan hold alokasi |
| P3 | Alokasi | Bergantung pada saldo sumber dana dan kelayakan penerima |
| P4 | Batch dan distribusi | Bergantung pada alokasi yang disetujui |
| P5 | Reporting, audit, arsip | Membaca hasil proses yang sudah stabil |
| P6 | Penyusutan V5 dan final cleanup | Dilakukan setelah seluruh consumer dan kontrak teruji |

Urutan ini penting: **setoran/rekonsiliasi → koreksi/buku sumber dana → alokasi → batch/distribusi → laporan/arsip**. Memindahkan distribusi lebih awal tanpa kontrak saldo/alokasi yang stabil akan meningkatkan risiko duplikasi aturan dan ketidakkonsistenan.

## 13. Hal yang bukan bagian dari refactor ini

Pekerjaan berikut tidak otomatis termasuk dalam roadmap refactor internal:

- mengganti `localStorage` dengan backend/database server;
- menambahkan API sinkronisasi produksi atau transaksi ACID;
- mengubah schema V5 atau format arsip;
- mengubah kebijakan ZIS, asnaf, tarif, atau formula;
- mengubah role/otorisasi;
- mengubah desain UI/UX;
- menambahkan framework, bundler, atau dependency runtime;
- menjadikan prototype siap untuk mengelola dana/data riil.

Perubahan tersebut memerlukan keputusan, desain, threat/security review, rencana migrasi, dan test tersendiri. Validasi di browser tetap tidak dapat menggantikan otorisasi server-side untuk sistem produksi.

## 14. Dokumen acuan

Dokumen ini harus dibaca bersama:

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — kondisi arsitektur hasil refactor awal dan kontrak runtime.
- [`QA_HASIL_PENGUJIAN.md`](QA_HASIL_PENGUJIAN.md) — hasil pengujian dan batas verifikasi.
- [`KOREKSI_TERKENDALI_DAN_REKONSILIASI.md`](KOREKSI_TERKENDALI_DAN_REKONSILIASI.md) — aturan koreksi, subbuku kategori, jurnal, hold, dan rekonsiliasi.
- [`KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md`](KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md) — klasifikasi periode, kategori dana, kelayakan penerima, dan saldo distribusi.
- [`CAKUPAN_FITUR.md`](CAKUPAN_FITUR.md) — cakupan fitur dan batas prototype.
- [`SKENARIO_UAT.md`](SKENARIO_UAT.md) — skenario pengujian manual lintas role/alur.

Jika terdapat perbedaan antara roadmap dan kebijakan bisnis yang sudah disahkan/didokumentasikan, **dokumen kebijakan bisnis dan perilaku implementasi yang sedang berjalan menjadi acuan untuk characterization test**. Roadmap tidak berwenang mengubah kebijakan tersebut.

---

## 15. Keputusan teknis utama

1. Pertahankan **Modular Monolith**; tidak ada kebutuhan memecah runtime menjadi microservices.
2. Ekstrak domain berdasarkan bounded context dengan urutan dependency bisnis, bukan sekadar memindahkan fungsi berdasarkan ukuran file.
3. Gunakan Clean Architecture secara pragmatis: domain murni, application use case, infrastructure adapter V5, dan presentation adapter.
4. Pertahankan schema/database V5 dan kompatibilitas global sampai seluruh consumer dipindahkan.
5. Gunakan characterization test dan differential test sebagai syarat sebelum menghapus implementasi legacy.
6. Lakukan optimasi performa setelah baseline/profiling tersedia.
7. Pisahkan refactor dari perubahan kebijakan, fitur, UI/UX, dan migrasi platform.

**Prinsip penutup:** struktur internal boleh berubah secara bertahap dan menyeluruh; perilaku eksternal harus tetap sama. Setiap ekstraksi harus dapat dibuktikan ekuivalen melalui test, bukan hanya dinilai lebih rapi secara visual.
