# Sistem Tema SiZisNur — Light Mode dan Dark Mode

Tanggal pembaruan: 6 Desember 2026

## Prinsip

Tema aplikasi menggunakan token warna semantik yang terpusat pada `css/style.css`. Komponen tidak boleh mengandalkan warna teks gelap tetap di atas permukaan Dark Mode atau warna latar terang tanpa pasangan warna teks yang sesuai.

## Area yang disesuaikan

- Navigasi, header, kartu, tombol sekunder, tautan, dan aksen teks.
- Field form, label, input, textarea, pencarian, pilihan/dropdown, placeholder, dan kontrol native browser.
- Badge status umum, sukses, menunggu, selisih, dan informasi.
- Indikator progres dan elemen alur kerja.
- Panel pemindaian QR untuk Amil dan Relawan.
- Panduan role, termasuk ilustrasi tampilan menu, nomor langkah, panel tujuan, dan panel hasil yang diharapkan.
- Alert dan toast menggunakan token semantik yang sudah tersedia pada pembaruan sebelumnya.
- Profil Lembaga dan Master Wilayah administratif, termasuk card RW, chip RT, badge jumlah RT, serta tombol pengelolaan yang mengalir ulang pada layar sempit.
- Kartu pencocokan identitas, pencarian Muzakki konter, status tautan akun, dan panel Formulir Publik/QR yang bersifat interaktif.

## Perlakuan khusus

- Landing page mempertahankan desain visual yang telah disetujui dan tidak berubah mengikuti tema dashboard.
- Preview struk/BSZ tetap menggunakan bidang putih dan teks gelap karena merepresentasikan dokumen yang akan dicetak atau disimpan sebagai PDF.
- Kamera preview tetap menggunakan bidang gelap agar area video memiliki kontras yang stabil.
- Warna hijau untuk tombol dan indikator tidak diubah menjadi warna teks. Aksen teks menggunakan token tersendiri agar tetap terbaca di atas panel gelap.

## Standar kontras dan pengujian

Tes `node tests/dark-ui-theme.test.cjs` memeriksa pasangan latar/teks untuk badge status, panel hasil panduan, preview panduan, teks aksen, label formulir, tindakan berbahaya, dan indikator langkah. Tes `node tests/dark-alerts.test.cjs` memeriksa alert dan toast. Tes `node tests/dark-territory-theme.test.cjs` memeriksa alias token permukaan, Master Wilayah, tombol responsif, status akun, dan panel intake; pasangan warna status yang diuji juga harus memenuhi rasio minimum 4,5:1 sesuai WCAG AA.

Tes tersebut memverifikasi token yang didefinisikan pada stylesheet, bukan audit aksesibilitas menyeluruh untuk setiap kemungkinan konten dinamis. Pengujian visual manual tetap diperlukan pada ukuran layar, browser, zoom, dan variasi konten yang berbeda.


## Batas komponen dengan bidang visual tetap

Landing page tetap mempertahankan identitas warna yang disetujui. Preview struk, kartu/QR yang memang merepresentasikan dokumen, dan bidang QR cetak tetap menggunakan permukaan putih agar hasil visual dokumen konsisten; panel kontrol di sekelilingnya tetap mengikuti tema aplikasi.
