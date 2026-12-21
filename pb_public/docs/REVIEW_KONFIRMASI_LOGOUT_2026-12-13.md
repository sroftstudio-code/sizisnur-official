# Review Konfirmasi Logout Lintas Role — 13 Desember 2026

## Konteks alur yang dipertahankan

SiZisNur tetap menggunakan SPA Vanilla JavaScript dengan sesi browser bersama untuk tujuh role lembaga dan shell terpisah untuk aktor **Admin SiZisNur** (`scope: platform`). Logout aktual tetap melalui `A.logout()` yang dibungkus hook V5 agar shift Amil ditutup sebelum sesi dihapus.

## Implementasi

- Seluruh tombol logout yang dipilih pengguna diarahkan ke satu entrypoint `A.requestLogout()`.
- Dialog memakai modal bersama (`state.modal` / `renderModal`) sehingga tampil konsisten pada workspace tenant, dropdown akun mobile, konsol root, Pengaturan Prototype, dan layar akses lembaga yang dibatasi.
- **Tetap di sini** menutup dialog tanpa mengubah sesi atau shift. **Ya, keluar** memanggil `logout()` existing; untuk Amil, wrapper V5 menutup shift dengan alasan `logout` sebelum sesi dihapus.
- Logout programatik untuk sesi demo yang kedaluwarsa dan pemulihan konteks 401 tetap memanggil `A.logout()` langsung tanpa konfirmasi. Pergantian akun tetap menggunakan alur `login()`/`account-switch` yang sudah ada.

## Batas perubahan

Tidak ada perubahan pada database/schema V5, session key, autentikasi/OTP, hak akses role, tenant membership, state transaksi, QR, penerimaan, serah-terima, rekonsiliasi, jurnal, koreksi, alokasi, atau distribusi.

## Pemeriksaan

- `tests/logout-confirmation.test.cjs`: cakupan seluruh tujuh role lembaga, akun root, tombol topbar/dropdown, tombol logout pada konsol root dan Pengaturan Prototype, pembatalan, konfirmasi, layar akses terbatas, dan pemisahan logout programatik.
- `tests/amil-shifts.test.cjs`: regresi penutupan shift Amil ketika logout aktual dijalankan.
- Cache Service Worker diperbarui agar browser memuat JavaScript dan stylesheet terbaru.
