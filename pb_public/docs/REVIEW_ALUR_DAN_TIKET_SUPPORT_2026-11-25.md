# Review Alur SiZisNur dan Keputusan Implementasi Tiket Support — 25 November 2026

## 1. Konteks arsitektur yang dipertahankan

SiZisNur pada arsip ini merupakan prototype web statis berbasis HTML, CSS, dan JavaScript tanpa framework. `index.html` memuat modul secara berurutan: `app.js` sebagai inti aplikasi, `revision-v5.js` untuk alur V5, `platform-admin.js` untuk aktor root, lalu modul portal publik, pengaturan prototype, autentikasi, dan intake publik.

Database demo disimpan pada `localStorage` dengan key `sizisnur_demo_database_v5`. Modul-modul memakai bridge bersama `window.__SiZisNurBridge` untuk mengakses database, pengguna aktif, data tenant-scoped, audit, modal, render, dan persistensi. `service-worker.js` hanya menyimpan shell aplikasi; keberadaan service worker tidak berarti data database sudah menjadi cloud database.

### Pemisahan aktor

- **Tujuh role Lembaga:** Admin, Pengurus, Operator, Amil, Bendahara, Relawan, dan Muzakki. Hak akses halaman operasional ditentukan melalui matriks `PAGES`/fungsi `can()` dan data operasional dibatasi oleh `tenantId`.
- **Admin SiZisNur:** aktor platform terpisah dengan `scope: platform`, disimpan pada `platformAdmins`, tanpa `tenantId`, dan tidak dimasukkan ke `users` Lembaga. Konsol root memakai `platformSettings` dan `platformAudit` sendiri.
- **Lembaga/tenant:** tetap menggunakan identitas teknis `tenantId` dan koleksi tenant yang sudah ada. Label antarmuka menggunakan istilah Lembaga.

### Alur operasional yang tidak diubah

Pembaruan tiket tidak mengubah alur penerimaan transaksi Pending dan verifikasi Amil, masa berlaku QR dua jam, serah terima dan rekonsiliasi Bendahara, jurnal/koreksi, persetujuan alokasi oleh Pengurus, batch/penyaluran Relawan, data Mustahik, laporan, workbook 1447H, onboarding lembaga, atau Portal Publik. Tidak ada perubahan pada koleksi transaksi/ledger atau rumus bisnis zakat.

## 2. Kondisi fitur support sebelum pembaruan

Form bantuan berada di halaman **Panduan Demo** pada semua role Lembaga. Pengiriman sudah membuat record pada `supportTickets` yang menyimpan `tenantId`, `userId`, role, jenis laporan, prioritas, judul, uraian, kontak, status `baru`, dan waktu pembuatan. Event `support.created` juga masuk ke antrean sinkronisasi lokal.

Namun, belum ada inbox global untuk Admin SiZisNur, belum ada balasan, belum ada percakapan, dan tidak ada halaman riwayat tiket bagi pelapor. Akibatnya, Admin platform belum dapat meninjau tiket lintas Lembaga secara terpusat.

## 3. Keputusan desain

**Memperluas `supportTickets` yang sudah ada, bukan membuat koleksi atau alur laporan baru.** Ini menjaga kompatibilitas data demo dan menghindari duplikasi fitur.

Satu tiket tetap memiliki satu `tenantId` dan satu pemilik/pelapor awal (`userId`). Pesan percakapan ditambahkan pada `messages[]` dengan struktur:

| Field | Keterangan |
|---|---|
| `id` | ID pesan |
| `senderId` | ID pengguna pengirim |
| `senderName` | Nama tampilan pengirim |
| `senderRole` | Role pengirim |
| `senderScope` | `tenant` atau `platform` |
| `body` | Isi pesan |
| `createdAt` | Waktu pengiriman |

Field tiket lama seperti `subject`, `description`, `kind`, `priority`, `status`, `tenantId`, `userId`, dan `createdAt` tetap dipertahankan. Tiket lama tanpa `messages[]` menggunakan `description` sebagai pesan pertama ketika riwayat dibuka atau ketika balasan pertama ditambahkan.

### Status dan arah tindak lanjut

| Status | Makna |
|---|---|
| `baru` | Laporan baru dari Lembaga |
| `diproses` | Sedang ditangani Admin SiZisNur |
| `menunggu_tenant` | Admin SiZisNur menunggu jawaban/informasi dari Lembaga |
| `menunggu_admin` | Lembaga sudah membalas; perlu ditindaklanjuti root |
| `selesai` | Tiket ditandai selesai |

Root mengirim jawaban dan memilih status tindak lanjut. Balasan baru dari Lembaga mengubah status menjadi `menunggu_admin`; bila tiket sebelumnya `selesai`, tiket dibuka kembali. Prioritas tetap Normal/Tinggi/Mendesak dan dapat disesuaikan root.

### Aturan visibilitas

- **Admin SiZisNur:** dapat melihat seluruh tiket lintas Lembaga dan identitas asalnya.
- **Admin Lembaga:** dapat melihat dan membalas semua tiket dalam `tenantId` Lembaga aktif.
- **Role Lembaga selain Admin:** hanya dapat melihat dan membalas tiket yang diajukannya sendiri.
- **Aktor root tetap tidak menjadi anggota tenant:** jawaban root dicatat sebagai pesan `senderScope: platform` dan aktivitasnya masuk `platformAudit`.

Pembatasan di atas diterapkan pada alur UI prototype. Pada produksi, aturan yang sama wajib ditegakkan di backend untuk setiap operasi baca, balas, dan perubahan status.

## 4. Alur pengguna

1. Pengguna Lembaga membuka **Panduan Demo → Bantuan, dukungan dan umpan balik**, lalu mengirim laporan.
2. Tiket baru muncul pada konsol **Admin SiZisNur → Tiket Bantuan**. Inbox menunjukkan nama dan ID Lembaga, pelapor/role, kategori, prioritas, status, dan waktu aktivitas terakhir.
3. Root membuka tiket, membaca seluruh percakapan, mengirim jawaban, mengatur prioritas, dan memilih status.
4. Pengguna/pelapor membaca jawaban di halaman Bantuan dan dapat mengirim informasi tambahan.
5. Balasan Lembaga mengembalikan tiket ke antrean root. Root dapat menindaklanjuti atau menandai selesai.
6. Balasan root dicatat ke `platformAudit`. Pembuatan dan balasan dari Lembaga dicatat pada audit tenant serta antrean sinkronisasi lokal.

## 5. Batas prototype dan pekerjaan produksi

Pada mode saat ini, `localStorage` hanya dibagikan oleh sesi/browser yang menggunakan database lokal yang sama. Tiket tidak otomatis dikirim ke server monitoring dan jawaban root tidak otomatis sampai ke browser Lembaga pada perangkat lain. Tidak ada notifikasi email/WhatsApp, lampiran, SLA, penugasan petugas, atau eskalasi insiden.

Sebelum rilis produksi, perlu disediakan layanan backend tiket dengan:
- autentikasi dan otorisasi server-side berdasarkan `scope: platform` atau membership `tenantId`;
- penyimpanan tiket dan pesan transaksional, dengan validasi status serta kontrol akses di setiap endpoint;
- notifikasi dan delivery status;
- audit append-only untuk balasan, perubahan prioritas/status, serta pembukaan kembali tiket;
- retensi, penghapusan/ekspor data, pembatasan file/lampiran, serta SOP khusus laporan keamanan;
- rate limiting, validasi input, sanitasi output, dan proteksi informasi sensitif.

**Jangan menganggap perubahan localStorage ini sebagai kanal support lintas perangkat yang sudah aktif.** Implementasi di arsip ini menyiapkan alur UI dan struktur percakapan untuk diuji; backend dan kontrol produksi tetap merupakan pekerjaan terpisah.

## 6. Verifikasi yang dijalankan

`tests/support-tickets.test.cjs` menguji pembuatan tiket, pencatatan Lembaga/pelapor, inbox root lintas tenant, kebijakan visibilitas Admin/non-Admin, balasan root, balasan tenant, status selesai dan buka kembali, kompatibilitas tiket legacy, serta jejak audit dan antrean sinkronisasi lokal. Semua berkas `tests/*.test.cjs` dan pemeriksaan sintaks JavaScript lulus pada pembaruan ini.


## 7. Keputusan stakeholder — penghapusan fitur insentif dan pelacakan shift Amil — 27 November 2026

### Alur yang dipertahankan

Audit implementasi memastikan koleksi `shiftSessions` sudah digunakan oleh workflow V5 dan transaksi yang disahkan Amil sudah menyimpan `shiftId`. Relasi ini juga menjadi dasar berita acara serah-terima Bendahara. Oleh karena itu, pelacakan shift memakai kembali sumber data dan ID relasi yang sama; tidak dibuat tabel transaksi shift duplikat dan tidak diubah status/rumus transaksi, deposit, atau jurnal.

### Keputusan lingkup

Tidak ada penjadwalan, perhitungan, pembagian, maupun pembayaran insentif Amil pada sistem aktif. Route/menu yang terkait, aturan konfigurasi, modul panduan, dan entrypoint interaksi insentif dihapus dari aplikasi. Koleksi `schedule` lama dipertahankan sebagai data legacy agar catatan lama tidak hilang, tetapi tidak lagi dirender atau menerima input baru.

Shift baru hanya dibuat dari tombol **Mulai Shift** yang sudah ada di halaman Penerimaan & Verifikasi. Saat transaksi menjadi `Paid` melalui pengesahan Amil, transaksi otomatis mengacu pada `shiftId` aktif. Rekap menghitung transaksi `Paid` dan tahap lanjutannya (`disetor`, `kas_diterima`, `terverifikasi`), sementara transaksi Pending/batal/kedaluwarsa tidak dihitung. Nilai uang dan beras berasal dari rincian transaksi dan memasukkan koreksi berstatus `disetujui`.

### Hak akses

- **Amil:** melihat riwayat shift dan transaksi miliknya sendiri. Filter `amilId` tidak dapat memperluas cakupan tersebut.
- **Admin Lembaga dan Pengurus:** melihat seluruh shift pada tenant aktif, filter Amil/tanggal/status, sortir waktu/durasi/jumlah transaksi/total uang/beras, rincian transaksi, ekspor CSV/XLSX. Keduanya tidak memiliki aksi mengubah atau membuat shift.

### Penutupan shift

Shift ditutup saat tombol Tutup Shift dipakai, logout dipanggil, akun berganti dari Amil ke akun lain, atau pengguna keluar dari area akun menuju landing/public. Listener `pagehide` mencoba menutup shift saat tab/dokumen ditinggalkan. Penutupan saat logout dan pergantian akun berjalan sebelum sesi dihapus/diganti; `pagehide` tetap best-effort karena perilaku browser. Jika ditemukan lebih dari satu shift terbuka lama untuk akun yang sama, operasi penutupan menutup semuanya agar tidak ada sesi yang tertinggal.

### Batasan produksi

Project tetap prototype statis browser dengan `localStorage`, bukan backend/cloud. Oleh sebab itu, filter dan role di sini adalah batas UI, bukan kontrol keamanan server; `pagehide` tidak dapat dijamin jika proses browser mati mendadak/perangkat kehilangan daya. Sebelum produksi perlu endpoint logout yang menutup shift secara transaksional, heartbeat/lease atau aturan sesi kedaluwarsa, database server, otorisasi server-side per tenant/Amil, audit immutable, dan ekspor dari server.

Tes otomatis baru `tests/amil-shifts.test.cjs` mencakup start, perhitungan transaksi dan koreksi, akses tiga role, filter, ekspor dua format, logout, account switch, serta fallback pagehide.

## 8. Keputusan desain evaluasi stakeholder — kartu Muzakki, QR, dan keunikan kontak — 1 Desember 2026

### Konteks alur yang dipertahankan

Pemeriksaan code path memastikan akun Muzakki adalah identitas login global, sedangkan `persons`, `muzakkiMemberships`, dan kartu Muzakki merupakan data keanggotaan tenant. Pendaftaran akun global tidak boleh memilih tenant atau membuat kartu. Person/kartu baru hanya dibuat ketika membership lembaga terbentuk atau ketika warga baru selesai diverifikasi pada jalur publik. Transaksi tetap mengikuti state Pending → verifikasi Amil → setoran/rekonsiliasi; QR kartu tidak menggantikan QR transaksi atau tahapan pengesahan pembayaran.

### Keputusan implementasi prototype pada 1 Desember

1. **Pencarian konter:** selector lama untuk Muzakki terdaftar/Input data baru dipertahankan. Search tambahan mencari nama, nomor HP, email, ID person/Muzakki, dan kode kartu dengan batas tenant aktif.
2. **Scan QR kartu:** konter menyediakan kamera dan token manual. Formulir Publik juga menyediakan scan/token QR untuk mengisi awal identitas, namun setelah scan tetap wajib melalui OTP. Token dari tenant lain ditolak.
3. **Kartu per membership:** satu person pada satu tenant mempunyai satu kartu aktif dengan QR yang mencantumkan relasi tenant/person/kode kartu. Satu akun global dapat bergabung pada beberapa tenant dengan kartu terpisah.
4. **Penerbitan otomatis:** kartu dibuat ketika person baru dibuat pada konter, OTP publik berhasil, atau akun mandiri bergabung ke tenant. Admin dapat membuka/menerbitkan kartu untuk person legacy; Muzakki melihat dan mengunduh kartu dari Layanan Mandiri.
5. **Format dan simulasi delivery:** tersedia PNG dan cetak/simpan PDF. Notifikasi WhatsApp untuk nomor HP dan email bila tersedia disimpan sebagai simulasi lokal dengan pratinjau kartu gambar/QR. Tidak ada pesan atau attachment eksternal yang dikirim.
6. **Kontak unik prototype:** setiap nomor HP/email yang diisi pada person harus unik pada tenant yang sama, dengan normalisasi nomor dan email. Kontak yang sama pada tenant berbeda tetap diizinkan. Pencocokan legacy yang ambigu tidak boleh auto-merge.

### Keputusan stakeholder yang belum boleh dianggap final

| Topik | Perilaku evaluasi saat ini | Validasi yang masih dibutuhkan |
|---|---|---|
| Kontak keluarga bersama | Ditolak bila identik pada person lain dalam tenant sama | Apakah wali boleh berbagi HP/email; bukti hubungan dan siapa pemilik identitas utama |
| Kontak alternatif | Hanya kontak yang ada pada person menjadi kunci pencarian | Apakah perlu kontak sekunder, wali, atau prosedur warga tanpa HP/email |
| Perubahan kontak | Validasi unik berjalan pada person; jalur OTP akun terpisah | Otorisasi, bukti perubahan, histori, OTP ulang, dan persetujuan Admin |
| Kartu hilang/duplikat | Kartu unik per person-tenant; legacy dapat diterbitkan jika belum ada | Reissue, revokasi kartu lama, masa berlaku, rotasi token, dan log scan |
| Hak penerbitan | Penerbitan otomatis dari jalur pendaftaran; Admin dapat membuka/menerbitkan legacy; Muzakki mengakses kartu sendiri | Apakah Operator/Amil boleh melakukan reissue, siapa menyetujui, dan kontrol dual approval |
| Delivery | Modal/popup simulasi; WhatsApp/email tidak dikirim | Provider resmi, persetujuan kanal, lampiran gambar, status delivered/failed, retry dan biaya |
| Data QR | Token berisi tenantId/personId/cardCode, tanpa nama/kontak eksplisit | Desain opaque/signed, minimisasi, expiry, proteksi replay dan audit server |
| Retensi & privasi | Kartu/notifikasi tersimpan pada localStorage prototype | Periode retensi, hak akses, ekspor/penghapusan, dasar pemrosesan dan SOP insiden |

### Batas implementasi dan hasil pemeriksaan

Perubahan berada pada modul V5, Portal Publik, CSS, panduan role, dan tes. Koleksi transaksi, kalkulator, verifikasi Amil, shift, setoran, jurnal, alokasi, distribusi, dan hak role keuangan tidak dimaksudkan berubah. QR kartu berbeda dari QR transaksi. Browser-only `localStorage` bukan sumber data terpusat atau kontrol keamanan; token QR dapat dibaca setelah didekode dan belum ditandatangani server. Kamera membutuhkan HTTPS/localhost dan dukungan `BarcodeDetector`; PNG memakai Canvas; PDF memakai dialog cetak.

Tes otomatis yang menjadi bukti implementasi: `tests/muzakki-registration.test.cjs`, `tests/public-intake.test.cjs`, dan `tests/role-guides.test.cjs`. UAT nyata untuk kamera dan cetak belum menggantikan tes mock. Seluruh keputusan di tabel di atas harus dibawa ke stakeholder sebelum sistem dipakai dengan data atau layanan nyata.


## 9. Keputusan stakeholder — tanggungan keluarga pada identitas Muzakki — 3 Desember 2026

### Keputusan fungsional

Stakeholder memutuskan bahwa semua jalur pendataan identitas Muzakki per Lembaga menyediakan input tanggungan keluarga yang bersifat opsional. Metodenya berupa (a) nama lengkap + hubungan setiap anggota atau (b) jumlah saja tanpa nama untuk menjaga privasi. Data menjadi bagian dari person/kepala keluarga di Lembaga aktif bersama kontak, domisili, dan alamat.

Keputusan berlaku untuk Data Muzakki/registrasi konter, identitas baru pada Input Transaksi Konter, dan Formulir Publik. Registrasi akun Muzakki global tetap dikecualikan: akun mandiri mengelola keluarga melalui Layanan Mandiri → Data keluarga tanggungan. Data akun tersebut dicerminkan ke person pada seluruh membership dan tetap menjadi acuan transaksi mandiri.

### Dampak pada kalkulasi fitrah

Jumlah tanggungan yang tersimpan menjadi target total jiwa seluruh rincian Zakat Fitrah dalam satu transaksi, baik uang maupun beras. Jumlah tidak disalin penuh pada setiap baris media. Jika data tanggungan tidak diisi, form memakai default satu jiwa tanpa menyimpan data anggota keluarga. Jika jumlah baris media Fitrah melebihi target jiwa, sistem menolak submit. Kuantitas kategori lain tidak terpengaruh.

### Pemisahan dari keputusan yang masih terbuka

Keputusan input tanggungan dan opsi privasi (nama atau jumlah) **telah final untuk lingkup prototype** dan tidak boleh dicatat kembali sebagai pertanyaan stakeholder yang belum dijawab. Namun, hal-hal berikut tetap terbuka untuk produksi: dasar/tujuan pemrosesan, pemberitahuan privasi, retensi dan penghapusan, akses petugas, pencatatan akses, koreksi, ekspor/cadangan, enkripsi dan validasi backend. Kebijakan HP/email keluarga bersama, wali/pengasuh, kontak alternatif, verifikasi kepemilikan, serta pengecualian dari aturan unik kontak juga tetap menjadi isu terpisah.

### Implementasi dan bukti regresi

- `js/revision-v5.js`: panel bersama, validasi, penyimpanan `persons[].familyDependents`, ringkasan direktori, pemuatan data person terpilih, sinkronisasi seluruh baris Fitrah, dan pencerminan dari Data keluarga tanggungan akun mandiri.
- `js/public-intake.js`: input pada tahap identitas, pemeliharaan data melewati OTP, simpan/perbarui person, sinkronisasi sebelum kalkulator transaksi.
- `tests/muzakki-registration.test.cjs`: memastikan form akun global tetap tanpa input tanggungan serta mode bernama/jumlah pada konter.
- `tests/public-intake.test.cjs`: memastikan kedua mode publik tersimpan dan sinkron lintas rincian Fitrah uang/beras.
- `tests/transaction-calculator.test.cjs`: validasi total jumlah jiwa lintas media dan penolakan rincian Fitrah yang melampaui target.

Dokumen keputusan kanonis: `docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md`. Kesimpulan fungsional ini tidak mengubah state machine transaksi, penerimaan/verifikasi Amil, setoran, rekonsiliasi Bendahara, alokasi, distribusi, maupun hak akses role.
