# Pembaruan Panduan Penggunaan per Role

## Tujuan

Panduan penggunaan SiZisNur diperluas agar dapat diikuti oleh pengguna yang belum terbiasa menggunakan aplikasi digital. Pola penyajiannya mengambil inspirasi dari contoh panduan SILAM yang diberikan sebagai referensi, tetapi isi langkah mengikuti menu, label, hak akses, dan alur yang benar-benar tersedia pada prototype SiZisNur.

## Struktur panduan di dalam aplikasi

Setiap role mendapatkan:

1. Ringkasan tanggung jawab role dan batas kewenangan.
2. Checklist persiapan sebelum mulai bekerja.
3. Diagram alur kerja untuk melihat urutan pekerjaan secara keseluruhan.
4. Panduan terpisah untuk setiap menu yang dapat diakses oleh role tersebut.
5. Tujuan setiap menu, langkah bernomor, contoh tampilan ilustratif, hasil yang diharapkan, serta catatan atau peringatan.
6. FAQ khusus role.
7. Formulir bantuan, dukungan, dan umpan balik yang sudah tersedia sebelumnya.

Contoh tampilan pada panduan merupakan ilustrasi pengenal elemen menu, bukan tangkapan layar akun pengguna. Nama menu dan tombol diselaraskan dengan implementasi saat ini. Nilai contoh tidak boleh dianggap sebagai data transaksi sebenarnya.

## Cakupan role

- **Admin** — ringkasan, profil lembaga, akun dan peran, periode zakat, tarif dan rumus, Mustahik dan kelayakan, penerbitan Kartu Mustahik, notifikasi, audit dan arsip, serta acuan workbook.
- **Muzakki** — tiga halaman terpisah: Dashboard Zakat Saya untuk ringkasan dan riwayat pribadi, Layanan Mandiri untuk daftar lembaga/profil/wilayah/Data keluarga tanggungan/kalkulator, serta Rencana Bayar Zakat untuk menyiapkan pembayaran dan memperoleh QR transaksi. Registrasi akun global tidak meminta tanggungan; menu Data keluarga tanggungan tetap menjadi sumber untuk transaksi mandiri.
- **Operator** — ringkasan, Data Muzakki Walk-in dengan input tanggungan opsional (nama+hubungan atau jumlah saja), input transaksi konter dengan sinkronisasi jiwa Fitrah, penolakan transaksi Pending milik sendiri untuk salah input sebelum verifikasi, struk digital dan cetak, serta pengajuan koreksi.
- **Amil** — ringkasan, Mulai Shift, pelacakan shift dan transaksi milik sendiri, input konter saat tidak ada Operator termasuk pendataan tanggungan opsional, pemindaian QR, penolakan transaksi Pending yang belum disahkan bila ada ketidaksesuaian, verifikasi, bukti penerimaan zakat, ketentuan dan akad, serta notifikasi.
- **Bendahara** — ringkasan, serah terima dan rekonsiliasi, jurnal dan laporan keuangan, koreksi, alokasi, batch penyaluran, laporan, audit, dan acuan workbook.
- **Relawan** — ringkasan, daftar batch penyaluran, pemindaian Kartu Mustahik atau ID Pendaftaran, konfirmasi penerimaan, serta panduan kendala kamera atau jaringan.
- **Pengurus** — ringkasan, peninjauan lembaga, pelacakan seluruh shift Amil secara baca-saja, penerimaan, rekonsiliasi, koreksi, persetujuan alokasi, jurnal, laporan, audit, dan acuan workbook dengan akses baca saja kecuali tindakan persetujuan program yang memang disediakan.

## Koreksi Terkendali dan rekonsiliasi

Amil/Operator mengajukan koreksi dari transaksi yang sudah disahkan dengan mengisi **nominal tujuan untuk setiap kategori dan media** yang tampil, bukan hanya total uang/beras. Periksa kembali setiap baris sumber; jumlah semua kategori uang dan beras wajib sama dengan total efektif yang dituju. Beras hanya boleh berasal dari Zakat Fitrah. Perubahan dari Fidyah ke Kafarat, misalnya, harus terlihat sebagai pengurangan Fidyah dan penambahan Kafarat. Satu transaksi hanya boleh memiliki satu pengajuan yang masih menunggu. Selama belum ditinjau, pemohon dapat memilih **Batalkan pengajuan** dengan alasan. Setelah keputusan Bendahara, koreksi tidak dapat ditarik; koreksi balik memerlukan pengajuan baru.

Bendahara membuka **Koreksi Terkendali**, memilih **Tinjau**, memeriksa delta setiap kategori/media dan kecocokan total, serta meninjau bukti pendukung sebelum menyetujui/menolak dengan catatan. Persetujuan memperbarui nilai harapan berita acara dan subbuku sumber dana kategori. Bila kas fisik/rekening tidak lagi cocok, berita acara kembali ke tahap yang perlu diperiksa; bukti sebelumnya tidak boleh diubah agar tampak cocok. Halaman **Jurnal dan Laporan Keuangan** menampilkan enam subbuku sumber dana dari setoran terverifikasi. Maal, Profesi, dan Infak/Sedekah tetap tercatat terpisah meskipun tidak masuk alokasi internal.

Jika koreksi mengurangi kategori yang sudah memiliki alokasi aktif, alokasi yang terdampak berstatus **Ditahan pascakoreksi**. Bendahara harus mencatat pemeriksaan terlebih dahulu, lalu Pengurus meninjau dari akun berbeda. Pelepasan hanya diizinkan ketika buku sumber telah dipetakan dan saldo kategori mencukupi semua komitmen. Penahanan menghentikan batch/konfirmasi lanjutan; histori yang sudah disalurkan tidak diubah. Koreksi historis yang hanya memiliki total harus dipetakan Bendahara berdasarkan bukti dan tidak akan otomatis dibagi ke kategori.

Rujukan terperinci tentang status dan contoh skenario ada pada `KOREKSI_TERKENDALI_DAN_REKONSILIASI.md` dan bagian E `SKENARIO_UAT.md`.

## Pelacakan shift

Amil memulai shift dari tombol **Mulai Shift** pada Penerimaan & Verifikasi; catatan tidak dibuat dari form manual atau jadwal. Transaksi secara otomatis ditautkan ke shift ketika Amil mengesahkan pembayaran menjadi `Paid`. Amil hanya dapat melihat riwayat miliknya sendiri. Admin Lembaga dan Pengurus dapat melihat semua shift pada lembaga aktif, termasuk filter, pengurutan, rincian, dan ekspor CSV/XLSX. Logout dan pergantian akun menutup shift melalui aplikasi; penutupan saat tab ditutup bergantung pada event browser dan bukan jaminan server.

## Penolakan transaksi sebelum verifikasi

Operator dapat menolak transaksi `Pending` yang dicatat oleh akunnya sendiri. Amil dapat menolak transaksi Pending yang terlihat pada daftar miliknya atau ditemukan melalui scan QR/nomor seri dari kanal lain. Buka **Penerimaan & Verifikasi**, tekan **Tolak transaksi**, isi alasan, lalu centang konfirmasi. QR lama langsung dinonaktifkan; record tetap disimpan sebagai arsip dan tidak dihitung sebagai penerimaan. Setelah data diperbaiki, Operator/Amil dapat membuat transaksi baru untuk Muzakki yang sama.

Jangan gunakan penolakan untuk transaksi yang sudah disahkan Amil atau sudah terkait shift/setoran. Untuk transaksi yang telah diproses, gunakan **Koreksi Terkendali** agar catatan sumber dan jejak audit tetap utuh. Operator tidak dapat menolak transaksi milik Operator lain.

## Tarif dan konfigurasi perhitungan (Admin Lembaga)

Menu **Tarif & Konfigurasi Perhitungan** dibuka dalam keadaan read-only. Admin menekan **Ubah** untuk mengaktifkan input; selama masih mengedit, nilai hanya berupa rancangan dan belum dipakai kalkulator. Tombol **Simpan tarif dan parameter lembaga** membuka modal perbandingan yang menampilkan nilai saat ini dan nilai yang akan diterapkan. Tarif baru aktif hanya setelah Admin memilih **Konfirmasi & terapkan tarif**. Membatalkan modal atau mode ubah tidak menerapkan perubahan.

Tombol **Riwayat** di sisi kanan atas header membuka daftar versi yang pernah digunakan pada Lembaga aktif. **Lihat detail** menampilkan seluruh tarif dan parameter, termasuk Sumber/keputusan aturan serta SK wilayah. Replikasi menyalin nilai versi terpilih ke rancangan edit saja. Sebelum versi tersebut dapat diterapkan kembali sebagai kebijakan baru, Admin wajib memperbarui kedua keterangan tersebut. Penyimpanan menghasilkan versi baru dan tidak menimpa versi sumber atau riwayat sebelumnya.

Setiap versi berlaku untuk perhitungan baru pada Lembaga terkait. Perubahan tarif tidak menghitung ulang transaksi, setoran, persetujuan alokasi, atau laporan historis. Pada database lama yang belum mempunyai koleksi riwayat, versi **Snapshot konfigurasi awal** merekam nilai aktif saat fitur riwayat pertama kali dibuka; kebijakan lebih lama yang tidak pernah disimpan tidak dapat direkonstruksi. Riwayat setelah snapshot tersimpan sebagai versi baru dalam database prototype browser dan ikut dalam ekspor database penuh, tetapi belum merupakan arsip immutable/server-side untuk penggunaan produksi.

## Batasan prototype

Panduan menjelaskan kemampuan prototype, bukan menjanjikan layanan produksi. Akun dan data masih berjalan pada lingkungan prototype berbasis browser. Pengiriman email dan WhatsApp masih simulasi; backend produksi harus mengirim WhatsApp melalui GOWA dari sisi server, sedangkan PWA hanya memanggil endpoint aplikasi SiZisNur. Autentikasi produksi, isolasi lembaga server-side, sinkronisasi cloud, serta integrasi dengan layanan eksternal tetap memerlukan backend dan konfigurasi tahap rilis. Kamera pemindai memerlukan konteks HTTPS dan izin perangkat. Seluruh titik scan QR yang mendukung kamera juga menyediakan unggah gambar PNG/JPG/WebP/AVIF; file diproses lokal di browser dan hasil decode tetap masuk ke validasi bisnis yang sama. Pembacaan gambar memerlukan dukungan `BarcodeDetector`; input manual tetap tersedia.

## Pengujian

Jalankan pemeriksaan berikut dari direktori project:

```bash
node --check js/revision-v5.js
node tests/role-guides.test.cjs
node tests/workbook-rules.test.cjs
```

Tes `role-guides.test.cjs` merender panduan untuk ketujuh role dan memeriksa kelengkapan modul, langkah bernomor, ilustrasi UI, FAQ, form feedback, serta tautan navigasi ke masing-masing modul.

## Pembaruan panduan role: Kartu Muzakki dan pencarian QR — 1 Desember 2026

Panduan in-app pada menu **Panduan Penggunaan** diperbarui untuk empat role yang terlibat langsung:

- **Admin:** modul Data Muzakki · Kartu Digital menjelaskan pencarian seluruh identitas pada tenant aktif, pembukaan/penerbitan kartu untuk record legacy, serta opsi PNG/PDF dan simulasi pesan.
- **Muzakki:** modul Layanan Mandiri · Kartu Muzakki menjelaskan prasyarat membership, kartu terpisah per lembaga, PNG/PDF, dan scan QR publik yang tetap melewati OTP.
- **Operator:** modul Input Konter menjelaskan pencarian berdasarkan nama/HP/email/ID/kode, kamera/unggah gambar/token QR, pemilihan person terdaftar atau input data baru, keunikan kontak, serta simulasi delivery kartu.
- **Amil:** modul Bantuan Input Konter memuat cakupan pencarian dan scan yang sama, penerbitan kartu baru, perbedaan QR kartu dan QR transaksi, serta larangan mengesahkan transaksi sebagai Operator.

Tes `node tests/role-guides.test.cjs` memeriksa seluruh panduan tujuh role, langkah, ilustrasi dan tautan navigasi internal. Detail teknis dan batas prototype dijelaskan di `docs/INPUT_TRANSAKSI_TERPADU.md`.


## Keputusan tanggungan keluarga — 3 Desember 2026

Pada pendataan Muzakki per Lembaga, panduan petugas harus menjelaskan bahwa kolom tanggungan **opsional** dan dapat diisi sebagai daftar nama lengkap + hubungan atau jumlah saja bila keluarga menginginkan privasi nama. Jumlah yang tersimpan disinkronkan ke total jiwa seluruh baris Zakat Fitrah uang/beras. Jangan memasukkan jumlah tanggungan ke baris Maal, Profesi, Fidyah, Kafarat, atau Infak/Sedekah.

Untuk Muzakki mandiri, jangan menambahkan panel kedua pada registrasi akun atau form transaksi. Arahkan pengguna ke **Layanan Mandiri → Data keluarga tanggungan**; jumlah dari menu ini menjadi nilai awal transaksi mandiri dan dicerminkan ke data person pada membership terkait. Lihat `KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md`.


## ID Pendaftaran dan Kartu Mustahik — 7 Desember 2026

- **Admin:** pada menu Mustahik, ID Pendaftaran dibuat otomatis saat survei disimpan. Formatnya `DDMMYYNNNN` (tanggal input lokal + nomor urut empat digit), ditampilkan read-only, dan tidak diubah ketika survei diedit. Setelah status Mustahik menjadi **Terverifikasi**, Admin dapat membuka **Kartu Mustahik**, mengunduh PNG, atau mencetak/menyimpan PDF.
- **Kartu Mustahik:** menampilkan nama, ID Pendaftaran, asnaf, lembaga, dan QR. Kartu ini menjadi kupon digital penerimaan zakat; QR terikat pada satu Mustahik di satu lembaga. Kartu tidak mengesahkan penerimaan secara otomatis.
- **Relawan:** pilih batch tugas terlebih dahulu, lalu pindai QR Kartu Mustahik menggunakan kamera/unggah gambar atau masukkan ID Pendaftaran secara manual. Sistem memeriksa tenant, keberadaan Mustahik pada batch akun Relawan, kecocokan ID pada QR, dan apakah bantuan untuk penerima tersebut sudah tercatat pada batch. Setelah identitas cocok, Relawan tetap harus menekan **Konfirmasi bantuan diterima**.
- **Batas prototype:** ID dan penerbitan kartu masih berada pada data browser (`localStorage`). Penomoran lintas perangkat, tanda tangan token, pencabutan kartu, dan catatan penerimaan server harus dibangun sebelum digunakan untuk operasional produksi.
