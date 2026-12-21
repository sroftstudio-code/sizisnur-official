# Admin SiZisNur — Akun Root Platform

**Status:** interaktif untuk demonstrasi lokal; belum merupakan autentikasi atau otorisasi produksi.

## 1. Tujuan aktor root

Admin SiZisNur adalah aktor pengelola platform secara global. Akun ini berbeda dari Admin lembaga dan tidak menjadi role operasional kedelapan pada lembaga. Admin lembaga tetap mengelola kebijakan dan operasional lembaganya masing-masing.

## 2. Akun demonstrasi

| Atribut | Nilai |
|---|---|
| Nama | Admin SiZisNur |
| Role | `Admin SiZisNur` |
| Email demo | `root@sizisnur.demo` |
| ID | `PA-SIZISNUR-ROOT` |
| Scope | `platform` |
| Lembaga | Tidak terikat lembaga (`tenantId` tidak tersedia) |
| Lokasi data | `db.platformAdmins` — terpisah dari `db.users` |

Pada halaman pilihan akses, buka **Akses Demo Langsung** lalu pilih tile **Admin SiZisNur**. Akun root sengaja tidak masuk ke jalur Login Panitia. Jangan mempublikasikan akun ini sebagai kredensial produksi.

## 3. Menu konsol root

| Menu | Kemampuan |
|---|---|
| Ringkasan | Melihat jumlah lembaga aktif, pengajuan menunggu, akun lembaga, transaksi agregat, dan aktivitas root terbaru. |
| Lembaga terdaftar | Melihat seluruh lembaga, ringkasan akun/transaksi, metadata lembaga, serta mengaktifkan atau menangguhkan akses lembaga. |
| Pengajuan lembaga | Meninjau pengajuan dari portal publik; menyetujui dan membuat lembaga beserta Admin awal, atau menolak dengan catatan. |
| Akun pengguna lembaga | Melihat pengguna lintas lembaga dan mengaktifkan/menonaktifkan akun. Akun root ditampilkan terpisah. |
| **Tiket Bantuan** | Menerima tiket bantuan, bug, saran, dan dugaan masalah keamanan dari semua Lembaga; membaca identitas Lembaga/pelapor; membalas dalam satu percakapan; mengatur prioritas serta status tindak lanjut. |
| Pengaturan sistem | Mengubah nama platform, email dukungan, buka/tutup pendaftaran, status default lembaga baru, pengumuman global, dan mode pemeliharaan. |
| Audit platform | Melihat catatan aktivitas yang dibuat melalui konsol root. |
| Akun root | Mengubah profil/kontak, memverifikasi email/HP, mengubah password dengan OTP, memulihkan password, serta memeriksa pemisahan kewenangan. |

Saat lembaga baru dibuat, prototype juga membuat satu akun Admin lembaga, menyalin parameter aturan awal dari lembaga contoh, dan menambahkan satu periode draf. Admin lembaga harus memeriksa serta mengesahkan tarif dan parameter lokal sebelum dipakai.


### Halaman Maintenance operasional

Mode pemeliharaan tetap dikendalikan dari **Pengaturan Sistem** pada konsol Admin SiZisNur root (`platformSettings.maintenanceMode` dan `platformSettings.maintenanceMessage`). Ketika aktif, renderer mengarahkan pengguna Panitia dan Muzakki yang sudah memiliki konteks Lembaga ke halaman SPA `maintenance`. Akun Muzakki bersifat global sehingga konteks lembaga dibaca melalui resolver tenant V5 dari membership/session; akun yang belum terhubung ke Lembaga tidak diblokir hanya karena memiliki akun global. Halaman ini tidak menghapus atau mengubah data operasional. Mode pemeliharaan tidak memblokir landing page, halaman publik, maupun konsol root. Ketika mode dinonaktifkan, pengguna kembali ke halaman operasional sebelumnya atau halaman awal sesuai role.

Pemisahan status dipertahankan: lembaga berstatus `ditangguhkan` tetap menampilkan blokir akses lembaga yang sudah ada, bukan halaman pemeliharaan global. Route `/app/pemeliharaan` adalah state SPA bersama dan bukan menu pengaturan; pengaturan tidak ditambahkan ke akun Panitia/Muzakki.

### Akun & Keamanan Root

Bagian **Akun root** menggunakan komponen keamanan akun bersama. Root dapat memeriksa status kontak, memverifikasi email dan nomor WhatsApp yang tersedia, memperbarui kontak setelah OTP simulasi, mengubah password dengan password saat ini + satu kanal verifikasi pilihan, atau memulai pemulihan password dari halaman tersebut. Root tetap terpisah dari role lembaga dan tidak masuk melalui Login Panitia.

Verifikasi root pada prototype memakai satu kanal pilihan: kode email enam digit di pop-up pesan sementara atau WhatsApp Reverse OTP (kode tampil pada halaman dan dikirim pengguna melalui chat simulasi dari nomor yang sama). SMS tidak didukung untuk OTP. Tidak ada provider email/WhatsApp sungguhan, backend pemulihan, MFA, atau sesi terpusat. Untuk produksi, pemulihan root wajib memakai backend platform khusus, MFA, notifikasi, rate limit, audit, dan prosedur break-glass.


## 4. Alur Tiket Bantuan lintas Lembaga

1. Pengguna dari salah satu role Lembaga mengirim laporan dari **Panduan Demo → Bantuan, dukungan dan umpan balik**.
2. Tiket membawa `tenantId`, `userId`, role dan nama pelapor, jenis laporan, prioritas, judul, uraian, serta waktu pembuatan. Tiket masuk ke menu **Tiket Bantuan** pada konsol Admin SiZisNur.
3. Admin SiZisNur membuka tiket untuk melihat nama dan ID Lembaga, pelapor, kontak yang diberikan, prioritas, dan seluruh pesan.
4. Root membalas langsung pada tiket dan memilih status tindak lanjut:
   - `diproses` — sedang ditangani Admin SiZisNur.
   - `menunggu_tenant` — Admin SiZisNur meminta/menunggu informasi dari Lembaga.
   - `selesai` — penyelesaian ditandai selesai.
5. Pelapor dapat membaca jawaban dan mengirim balasan tambahan. Balasan Lembaga mengubah status menjadi `menunggu_admin`, sehingga tiket kembali masuk daftar yang perlu ditangani root. Admin Lembaga dapat melihat dan membalas semua tiket pada Lembaganya; role lain hanya melihat tiket yang mereka ajukan sendiri.
6. Tiket lama yang hanya memiliki `description` tetap ditampilkan sebagai pesan awal agar kompatibel; pesan baru disimpan dalam array `messages`.

`supportTickets` tetap koleksi terpisah dari transaksi dan audit operasional. Aksi root dicatat di `platformAudit`; balasan pengguna Lembaga dicatat di audit Lembaga dan antrean sinkronisasi lokal.

**Batas prototype:** data tiket dan percakapan masih berada pada `localStorage` browser. Root dan pengguna Lembaga hanya dapat melihat pembaruan pada database browser yang sama. Pengiriman lintas perangkat, notifikasi, lampiran, SLA, penugasan petugas, dan eskalasi keamanan memerlukan backend/ticket API, otorisasi server-side, kebijakan retensi, dan kanal pemberitahuan produksi.

### Tiket dari formulir Contact situs publik

Formulir Kontak di halaman awal SiZisNur juga membuat tiket pada `supportTickets`, dengan `source: public_site`, tanpa `tenantId` atau `userId`. Tiket diberi label **Situs publik SiZisNur**, menampilkan email/nomor kontak pengirim, dan menyediakan tautan **Balas via email**. Balasan di konsol tetap tercatat sebagai pesan root dan aktivitas `SUPPORT_REPLY` pada Audit Platform. Status khusus tiket publik adalah `diproses`, `menunggu_pelapor`, dan `selesai`; status tiket tenant tetap mengikuti alur sebelumnya.

**Batas penting:** tiket form publik hanya tersimpan dalam `localStorage` browser. Admin root hanya melihatnya pada database/browser yang sama; tidak ada pengiriman email atau notifikasi otomatis. Rincian isi form, kontak, batas prototipe, dan langkah produksi ada di `docs/IDENTITAS_KOLABORASI_DAN_KONTAK.md`.

## 5. Aturan akses prototype

- Akun root disimpan di `platformAdmins`, sedangkan semua akun lembaga tetap berada di `users` dengan `tenantId`.
- `scope: platform` dan role `Admin SiZisNur` menjadi penanda aktor root pada UI prototype.
- Admin SiZisNur mengelola status dan metadata lembaga serta pengaturan platform, tetapi tidak mengelola transaksi, kas, tarif zakat, Mustahik, atau penyaluran sebagai operator lembaga.
- Lembaga berstatus `ditangguhkan` tidak dapat membuka workspace. Saat `platformSettings.maintenanceMode` aktif, akun Panitia dan Muzakki yang memiliki konteks Lembaga diarahkan ke halaman SPA `maintenance` (`/app/pemeliharaan`) dengan pesan dari `maintenanceMessage`. Akun Muzakki menggunakan konteks tenant dari membership/session aktif, bukan mengandalkan `user.tenantId`. Landing page dan halaman publik, serta akun Admin SiZisNur root, tetap dapat diakses; pengaturan hanya tersedia pada konsol root.
- Pengajuan publik disimpan dengan status `menunggu` dan hanya diputuskan dari konsol root. Jalur pemeriksaan platform publik yang lama telah ditutup.
- `platformSettings` menyimpan konfigurasi global dan `platformAudit` menyimpan catatan aktivitas root, terpisah dari pengaturan dan audit lembaga.

## 6. Uji cepat UAT

1. Buka halaman login dan pastikan tile Admin SiZisNur terlihat terpisah dari tujuh peran lembaga.
2. Masuk sebagai Admin SiZisNur. Pastikan header menunjukkan **KONSOL PLATFORM / ROOT** dan menu global tersedia.
3. Buat lembaga uji beserta Admin awal. Pastikan lembaga muncul di daftar dan akun Admin baru berada pada `users` dengan `tenantId` lembaga tersebut.
4. Tangguhkan lembaga uji. Coba masuk sebagai Admin lembaga tersebut dan pastikan workspace diblokir. Aktifkan kembali lembaga.
5. Kirim pengajuan dari portal publik. Pastikan statusnya `menunggu`, lalu setujui/tolak melalui menu Pengajuan Lembaga.
6. Aktifkan mode pemeliharaan dan pastikan akun lembaga dibatasi sementara root tetap dapat masuk. Matikan kembali mode pemeliharaan setelah uji.
7. Buka **Akun root**; pastikan profil, status kontak, tombol verifikasi, ubah password, dan lupa password tampil. Uji alur OTP hanya dengan data sintetis.
8. Periksa Audit Platform untuk melihat rekam perubahan yang dilakukan selama pengujian.

## 7. Keamanan sebelum produksi

Fitur ini belum boleh digunakan sebagai superadmin produksi. Prototype berjalan dengan JavaScript dan `localStorage`; pengguna yang memiliki akses ke browser dapat memeriksa atau mengubah data, memalsukan sesi, dan memodifikasi koleksi platform. Belum ada MFA, backend, otorisasi server-side, maupun audit immutable. Form login dan hash PBKDF2 pada browser hanya simulasi; localStorage/sessionStorage masih dapat dimodifikasi oleh pemilik perangkat. Pemisahan koleksi hanya pemisahan logis pada data demo.

Sebelum produksi, minimal implementasikan:

1. Identitas root pada layanan autentikasi backend terpisah dari lembaga; gunakan password kuat, MFA wajib, pemulihan akun terkontrol, rate limit, dan notifikasi login.
2. RBAC/ABAC server-side dengan scope platform yang eksplisit. Jangan mempercayai `role`, `scope`, `tenantId`, atau status akun dari browser.
3. Isolasi lembaga di lapisan API/database. Semua operasi lembaga harus memeriksa lembaga context server-side; operasi root harus memakai endpoint khusus dan prinsip least privilege.
4. Audit platform append-only di server, mencatat aktor, waktu, IP/perangkat, nilai sebelum/sesudah, alasan, serta hasil tindakan. Pertimbangkan persetujuan ganda untuk tindakan sensitif seperti suspend, penghapusan, atau perubahan kebijakan global.
5. Prosedur break-glass, backup teruji, pemantauan aktivitas anomali, manajemen secrets, retensi log, dan rencana pemulihan insiden.
6. Workflow onboarding legal untuk lembaga: verifikasi badan/lembaga, penanggung jawab, kontak, dokumen, persetujuan layanan, serta proses deaktivasi dan ekspor data.

Pengujian otomatis `tests/platform-admin.test.cjs` memeriksa pemisahan akun root, konsol, pembuatan lembaga, pencatatan audit, dan pemblokiran lembaga yang ditangguhkan. Tes ini tidak menggantikan penetration test, review backend, atau UAT browser.


## Pengaturan visibilitas Portal Publik

Pada **Lembaga Terdaftar → Detail Lembaga**, Admin SiZisNur dapat menyalakan atau mematikan opsi **Tampilkan lembaga pada Portal Publik**. Lembaga aktif dipublikasikan secara default. Lembaga berstatus ditangguhkan tidak tampil, sekalipun opsi publikasinya aktif. Setiap perubahan visibilitas tercatat pada Audit Platform.

Portal publik hanya menampilkan ringkasan agregat. Admin root tidak mengubah transaksi lembaga; angka yang tampil berasal dari transaksi yang sudah disahkan Amil dan catatan penyaluran berstatus selesai. Rincian identitas Muzakki/Mustahik tidak dipublikasikan.
