# Kebijakan Password dan Ikon Login Sosial SiZisNur

Pembaruan alur verifikasi: 14 Desember 2026  
Cakupan: prototype browser SiZisNur V5; autentikasi tetap simulasi lokal.

## 1. Aturan password baru

Setiap password yang dimasukkan pengguna pada proses pembuatan atau penggantian password wajib memenuhi seluruh kriteria berikut:

- Minimal 12 karakter.
- Memuat setidaknya satu huruf besar (`A–Z`).
- Memuat setidaknya satu huruf kecil (`a–z`).
- Memuat setidaknya satu angka (`0–9`).
- Memuat setidaknya satu simbol/non-alfanumerik.

Kebijakan ini diterapkan pada:
- Registrasi mandiri Muzakki.
- Pembuatan akun Panitia oleh Admin lembaga dan penggantian password saat edit akun.
- Penetapan password Admin awal melalui konsol Admin SiZisNur.
- Penggantian password pertama setelah login menggunakan kredensial sementara.
- Perubahan password dari menu Akun & Keamanan.
- Pemulihan/reset password setelah verifikasi OTP.

Password login dan password saat ini hanya digunakan untuk autentikasi, sehingga tidak ditampilkan sebagai indikator pembuatan password.

## 2. Progressive UI/UX

`js/password-strength.js` menambahkan lapisan presentasi pada form yang dirender dinamis:
- Meter progres dan status kekuatan berubah ketika pengguna mengetik.
- Lima kriteria ditandai satu per satu ketika terpenuhi.
- Kolom konfirmasi menampilkan status cocok/tidak cocok secara langsung.
- Tombol tampil/sembunyikan password tersedia untuk membantu pemeriksaan input.
- Komponen mengikuti warna tema SiZisNur dan mendukung tampilan gelap.

Validasi otoritatif pada level alur prototype berada di `js/authentication.js` melalui `validateStrongPassword()`. UI progresif bukan pengganti validasi proses: setiap handler pembuatan/perubahan/reset password tetap memeriksa ulang sebelum menyimpan hash atau memulai tahap OTP.

## 3. Simulasi OAuth2 provider

Login sosial dan bagian **Akun tertaut & login cepat** menggunakan provider Google, Facebook, dan Microsoft. Setiap tombol membuka layar persetujuan tiruan yang meniru alur OAuth2 PocketBase. Pengguna dapat menyetujui penautan atau login; status tautan provider disimpan sebagai metadata lokal. Ini belum melakukan OAuth2 aktual: tidak ada redirect provider, callback, SDK, token, endpoint, maupun server PocketBase yang dipanggil. Login sosial simulasi tidak membuat challenge OTP email/WhatsApp tambahan.

## 4. Batas keamanan prototype

Akun, hash PBKDF2, dan state challenge prototype masih diproses di browser/perangkat lokal. Belum ada backend autentikasi, webhook, maupun GOWA gateway yang dikonfigurasi; Reverse OTP WhatsApp hanya simulasi lokal. Produksi memerlukan backend yang memanggil GOWA, bukan kredensial GOWA pada PWA, serta rate limit server-side, pengiriman email terkelola, OAuth2 PocketBase aktual, dan manajemen sesi server. Kebijakan ini meningkatkan konsistensi validasi UX dan proses lokal, tetapi tidak menjadikan prototype siap produksi. Akun demo bawaan yang sudah ada dipertahankan untuk kompatibilitas skenario demonstrasi; jangan gunakan kredensial demo sebagai standar password akun nyata.

## 5. Berkas terkait

- `js/authentication.js` — validasi password, pilihan kanal verifikasi tunggal, dan simulasi OAuth2 provider.
- `js/verification-simulation.js` — pop-up pesan Email OTP; kanal WhatsApp memakai Reverse OTP melalui Kanal Pesan Demo.
- `js/password-strength.js` — interaksi progresif dan konfirmasi password.
- `css/password-strength.css` — styling tema SiZisNur.
- `index.html` — pemuatan aset baru.
- `service-worker.js` — cache shell versi baru.


## 6. Verifikasi kontak pada semua jalur — 14 Desember 2026

Setiap proses verifikasi hanya memakai **satu kanal pilihan**. Jika email dan WhatsApp tersedia, aplikasi menampilkan modal pemilihan sebelum challenge dibuat. Email memakai kode enam digit pada pop-up pesan sementara dengan tombol salin. WhatsApp memakai Reverse OTP: kode ditampilkan pada halaman verifikasi, lalu pengguna mengirim kode melalui chat dari nomor yang sama. Challenge berlaku lima menit, maksimal lima percobaan, maksimal tiga kali penerbitan ulang, dan cooldown penerbitan ulang 30 detik. Prototype memeriksa nomor kontak lokal; produksi harus memvalidasi sender ID dari webhook GOWA. SMS tidak didukung.

Batas simulasi: challenge berlaku 5 menit, maksimal 5 percobaan, maksimal 3 kali kirim ulang, dan jeda kirim ulang 30 detik. Setelah minimal satu kontak akun terverifikasi, login berikutnya tidak memaksa verifikasi kontak kedua. Kontak kedua tetap dapat diverifikasi terpisah melalui **Akun & Keamanan**.

Tautan akun Google/Facebook/Microsoft tetap hanya simulasi OAuth2 PocketBase lokal. Tidak ada koneksi aktual ke PocketBase atau penyedia identitas.
