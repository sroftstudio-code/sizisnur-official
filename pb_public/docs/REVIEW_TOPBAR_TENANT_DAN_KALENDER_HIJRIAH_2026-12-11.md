# Review Topbar Tenant, Jam Hijriah, dan Logo Membership — 11 Desember 2026

## 1. Konteks yang dipertahankan

SiZisNur tetap memakai shell workspace bersama untuk seluruh role lembaga dan akun Muzakki, sedangkan konsol Admin SiZisNur/root memiliki shell platform yang terpisah. Identitas lembaga dibaca dari tenant aktif; untuk akun Muzakki, tenant aktif tetap mengikuti membership yang dipilih oleh alur layanan mandiri. Akun Muzakki yang belum bergabung tidak mewarisi tenant default.

Project tetap memakai Vanilla JavaScript, database demo schema V5 di `localStorage`, dan Service Worker untuk cache shell. Tidak ada backend atau sumber waktu eksternal baru.

## 2. Perubahan presentasi topbar

- Label kecil di bawah identitas lembaga sekarang menampilkan `ID Publik Lembaga · Daerah/Kawasan`, dengan ID dari `publicCode` (fallback ke ID tenant) dan kawasan dari master `areas` (fallback ke `tenant.daerah`).
- Panel tengah menampilkan jam perangkat dan tanggal Hijriah aktif. Waktu diformat memakai zona waktu lokal perangkat/browser. Kalender menggunakan `Intl.DateTimeFormat` dengan prioritas kalender `islamic-umalqura`, lalu fallback ke `islamic` atau `islamic-civil` bila tidak tersedia. Tampilan diperbarui berkala tanpa merender ulang workspace.
- Pada lebar layar mobile, panel jam disembunyikan, label konteks kecil disembunyikan, dan bagian kiri mempertahankan logo/nama lembaga serta judul halaman.
- Tombol Tema, Portal Publik, dan Keluar tetap tersedia. Pada layar lebar tombol tampil di topbar; pada layar sempit tombol yang sama tersedia melalui dropdown modern dari satu Account Chip. Dropdown mendukung klik di luar area dan tombol Escape.
- Navigasi samping berubah menjadi drawer pada layar kecil agar workspace tidak terjepit di samping sidebar permanen.

## 3. Logo pada daftar lembaga Muzakki

Pada **Layanan Mandiri → Lembaga yang terhubung**, logo masing-masing tenant ditampilkan di bawah badge status (Aktif/Terhubung) pada kolom status. Sumber logo adalah `tenants[].logoUrl`. Tenant contoh Masjid An-Nur memakai aset lokal `assets/masjid-annur.avif` sebagai fallback bila URL logo belum diset; tenant lain yang tidak memiliki URL logo menampilkan monogram nama lembaga sebagai fallback visual.

## 4. Batas perubahan

Perubahan dibatasi pada template shell/header, CSS responsif, renderer baris daftar membership, cache Service Worker, dokumentasi dan pengujian. Tidak ada perubahan pada:

- schema V5, key penyimpanan, akun, atau relasi membership;
- pilihan/switch tenant, `tenantId`, role access, dan tenant isolation;
- workflow transaksi Pending/Paid, QR, masa berlaku, penerimaan Amil, serah-terima dan rekonsiliasi Bendahara;
- kalkulasi zakat, alokasi/distribusi, audit trail, atau aturan persistensi.

Tanggal Hijriah browser dapat berbeda satu hari dari kalender rukyat/penetapan resmi Indonesia. Tampilan ini adalah kalender aktif yang disediakan Intl pada perangkat/browser, bukan pengganti keputusan resmi Kementerian Agama.

## 5. Pemeriksaan

Ditambahkan `tests/topbar-tenant-context.test.cjs` untuk memastikan label tenant sesuai tenant aktif bagi seluruh role panitia, perilaku akun Muzakki yang terhubung/tidak terhubung, panel kalender, kontrol dropdown, dan logo membership. Pemeriksaan sintaks JS dan Service Worker serta seluruh suite `tests/*.test.cjs` dijalankan setelah perubahan.
