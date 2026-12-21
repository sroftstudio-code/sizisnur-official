# Identitas Kolaborasi, Contact & About Us SiZisNur

**Pembaruan:** 29 November 2026  
**Status:** materi identitas dan alur kontak untuk prototype; bukan pengesahan badan hukum, izin pengelolaan ZIS, atau perjanjian kepemilikan kekayaan intelektual.

## 1. Narasi yang digunakan pada situs

SiZisNur ditampilkan sebagai nama platform digital yang sedang dikembangkan untuk membantu administrasi zakat tingkat masjid, perumahan, dan komunitas. Gagasan awal dibahas bersama antara SroftStudio dan Yayasan Masjid An-Nur Villa Pesona Asri & Marbella 2 Batam.

Pembagian peran yang ditampilkan saat ini: 

| Pihak | Penyebutan pada prototype | Ruang lingkup narasi saat ini |
|---|---|---|
| SroftStudio | **Technology Partner** | Perancangan, pengembangan prototype, dan dukungan teknis platform. |
| Yayasan Masjid An-Nur Villa Pesona Asri & Marbella 2 Batam | **Stakeholder & Mitra Domain** | Membawa konteks kebutuhan masjid/komunitas dan memberi masukan domain untuk arah layanan serta evaluasi prototype. |
| SiZisNur | Nama platform/prototype | Platform kolaboratif yang masih dalam pengembangan, bukan badan hukum tersendiri yang telah dibentuk. |

Penyebutan ini sengaja tidak menyatakan bahwa pendiri dan co-founder telah ditetapkan. Status Founder/Co-Founder, pembagian saham atau kepemilikan, pemilik merek, hak cipta kode dan desain, pengendali/prosesor data, tanggung jawab operasional, serta entitas yang akan menjadi pihak dalam kontrak perlu ditetapkan dalam MoU/PKS dan dokumen legal yang sesuai.

### Footer yang digunakan

> © 2026 SiZisNur · Prototype dalam pengembangan. Dikembangkan oleh SroftStudio bersama Yayasan Masjid An-Nur. Belum menerima ZIS atau transaksi nyata.

Frasa “dikembangkan bersama” menyatakan konteks kolaborasi pengembangan; frasa itu tidak dengan sendirinya mengalihkan atau menetapkan kepemilikan hak cipta.

## 2. Jalur kontak yang ditampilkan

### Yayasan Masjid An-Nur Villa Pesona Asri & Marbella 2 Batam

- Email: `admin@masjidannur.or.id`, `masjidannurvpamarbel2@gmail.com`, `info@masjidannur.or.id`
- Telepon: `+62 …` — placeholder; nomor resmi perlu dikonfirmasi sebelum publikasi final.
- Jam operasional: 24 jam, Senin–Minggu — sesuai informasi yang diberikan untuk prototype.
- Alamat: Villa Pesona Asri – Marbella 2, RW 10, Kelurahan Belian, Kecamatan Batam Kota, Kota Batam, Kepulauan Riau, Indonesia.
- Website: https://www.masjidannur.or.id
- YouTube: https://www.youtube.com/@MasjidAnnurVPAMarbella2
- Facebook: https://www.facebook.com/masjid_annur.villapesonaasri/

### SroftStudio

- Email: `sroftstudio@sroft.my.id`, `sroftstudio@gmail.com`
- Telepon/WhatsApp: `082172437617`
- Website: https://sroftstudio.com

### Kanal resmi SiZisNur

- Email: `sizisnur.official@gmail.com`
- Telepon, YouTube, Instagram, Facebook, Discord, X, TikTok, dan LinkedIn: belum ditetapkan/diumumkan.

Tidak ada URL atau handle media sosial SiZisNur yang dibuat-buat. Tautan ditambahkan hanya setelah akun resmi benar-benar dibuat dan diverifikasi oleh pengelola.

## 3. Alur formulir kontak publik

1. Pengunjung mengisi nama, email, topik, subjek, dan pesan. Organisasi dan nomor HP bersifat opsional.
2. Form memeriksa panjang field, pola email, topik yang diizinkan, dan persetujuan penggunaan data kontak. Field honeypot disediakan sebagai penyaring spam dasar di sisi browser.
3. Modul `js/site-contact.js` membuat record di `db.supportTickets`, dengan `source: 'public_site'`, `tenantId: null`, `userId: null`, email/telepon kontak, serta pesan awal dengan `senderScope: 'public'`.
4. Admin SiZisNur membuka **Konsol Platform → Tiket Bantuan**. Daftar menampilkan asal “Situs publik SiZisNur”, pengirim, organisasi, kategori, dan status. Detail tiket menampilkan kontak serta tautan `mailto:`.
5. Balasan root disimpan sebagai pesan `senderScope: 'platform'`, dicatat dalam `platformAudit`, dan status tiket publik dapat diatur menjadi `diproses`, `menunggu_pelapor`, atau `selesai`. Tidak ada perubahan pada data transaksi zakat.

### Batas pengiriman pada prototype

Project saat ini merupakan aplikasi front-end statis yang menyimpan data dalam `localStorage`. Artinya, form hanya menulis ke database lokal browser. Tiket terlihat pada inbox root hanya jika root membuka database/browser yang sama. Form belum mengirim email atau notifikasi ke alamat `sizisnur.official@gmail.com`, dan balasan root belum dikirim otomatis kepada pelapor. Tautan “Balas via email” hanya membuka aplikasi email pada perangkat root.

Jangan menyebut form ini sebagai pengiriman server atau notifikasi email aktif. Sebelum produksi, implementasikan API penerimaan tiket, penyimpanan backend, notifikasi email terverifikasi, proteksi CSRF, validasi server-side, rate limiting, anti-spam, otorisasi root server-side, audit, retensi dan penghapusan data, serta pemberitahuan privasi yang sesuai.

## 4. Keamanan dan batas penggunaan

- Jangan meminta atau mengirim password, OTP, NIK, data identitas Muzakki/Mustahik, rekening, atau bukti transaksi sensitif melalui form kontak publik.
- Jangan memakai koleksi tiket sebagai ledger atau sumber transaksi keuangan. `supportTickets` adalah komunikasi dukungan yang terpisah.
- Jangan menyimpulkan bahwa organisasi saat ini memiliki izin atau status kelembagaan tertentu hanya berdasarkan pencantuman kontak pada website. Verifikasi badan hukum, kewenangan, status UPZ/LAZ/BAZNAS, dan pihak penerima dana secara terpisah sebelum layanan ZIS nyata dibuka.
- Penetapan peran pengendali dan prosesor data, tujuan pemrosesan, dasar pemrosesan, jangka retensi, hak subjek data, dan tata cara insiden harus diselesaikan sebelum formulir menerima data publik dalam skala operasional.
- Lakukan review hukum dan syariah dengan pihak berwenang sebelum mengiklankan layanan penghimpunan atau penyaluran ZIS.

## 5. Penempatan halaman informasi

- Konten Tentang SiZisNur, kolaborasi, alamat kontak dan formulir tetap dipertahankan pada halaman khusus **Tentang & Hubungi Kami** (`state.page = site-contact`).
- Landing page berakhir pada CTA hijau yang sudah ada. Navigasi ke halaman informasi ditempatkan di footer, bukan navbar utama.
- Navbar landing hanya memuat Fitur, Cara kerja, Aktor layanan, dan Tentang platform serta Portal publik dan Masuk/Coba Demo. Pada layar kecil, menu utama berubah menjadi menu dropdown yang dapat dibuka/tutup.
- Halaman **Kebijakan Privasi** (`state.page = privacy-policy`) menjelaskan batas penyimpanan lokal dan status prototype berdasarkan implementasi saat ini.

## 6. File implementasi

| File | Perubahan |
|---|---|
| `js/revision-v5.js` | Renderer landing page, CTA, navbar utama, dan footer. |
| `js/site-contact.js` | Validasi form dan penyimpanan tiket publik ke koleksi yang ada. |
| `js/site-pages.js` | Halaman Tentang & Hubungi Kami, Kebijakan Privasi, routing halaman publik, active nav state, dan menu mobile. |
| `js/platform-admin.js` | Tampilan tiket publik dan penanganan/balasan oleh root. |
| `css/style.css` | Gaya responsif navbar, halaman kolaborasi/kontak, dan kebijakan privasi. |
| `service-worker.js` | Cache shell versi baru, modul kontak, dan halaman informasi publik. |
| `tests/site-contact.test.cjs` | Regresi alur form publik, inbox root, balasan, dan isolasi transaksi. |

## 7. Pengujian UAT yang disarankan

1. Buka halaman awal. Pastikan CTA hijau menjadi akhir konten landing page dan footer menyediakan tautan **Tentang & Hubungi Kami** serta **Kebijakan Privasi**. Pastikan navbar utama tidak memuat tautan tersebut.
2. Periksa nomor telepon yayasan dan kanal sosial SiZisNur tetap ditandai belum tersedia, bukan tertaut ke nomor/akun yang belum disahkan.
3. Buka halaman **Tentang & Hubungi Kami** melalui footer, lalu kirim form dengan data sintetis dan persetujuan tercentang. Pastikan nomor tiket muncul.
4. Masuk melalui tile **Admin SiZisNur** dan buka **Tiket Bantuan**. Pastikan tiket situs publik terlihat, tanpa ID tenant.
5. Buka halaman **Kebijakan Privasi** dari footer dan pastikan penjelasan localStorage, keterbatasan sinkronisasi, serta penggunaan data sesuai batas prototype. Buka detail tiket dan pastikan tombol email mengarah ke alamat pengirim. Tambahkan balasan dan pilih status tindak lanjut.
6. Pastikan tiket tenant lama tetap tampil serta dapat dibalas seperti sebelumnya.
7. Bandingkan jumlah dan isi transaksi sebelum/sesudah pengiriman form; data keuangan tidak boleh berubah.
8. Uji form tanpa persetujuan dan dengan input tidak valid; tiket tidak boleh dibuat.

Tes otomatis: `node tests/site-contact.test.cjs`. Jalankan seluruh suite menggunakan `for f in tests/*.test.cjs; do node "$f"; done`.
