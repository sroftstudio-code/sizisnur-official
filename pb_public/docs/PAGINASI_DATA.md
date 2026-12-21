# Paginasi Data SiZisNur

## Aturan tampilan

- Semua tabel data yang memakai helper bersama `table()` / `A.table()` menampilkan maksimal **10 baris per halaman**.
- Tabel dengan 10 baris atau kurang tidak menampilkan kontrol paginasi.
- Tabel dengan lebih dari 10 baris menampilkan informasi rentang data, jumlah total, tombol Sebelumnya/Selanjutnya, dan nomor halaman.
- Kontrol halaman hanya memperbarui tabel yang dipilih. Halaman aplikasi dan data lain tidak perlu dimuat ulang.
- Ketika data hasil pencarian atau filter berubah, daftar dihitung ulang dan rentang halaman mengikuti hasil yang baru. Filter direktori Muzakki dan calon/penerima Mustahik (domisili, RW/RT, asnaf, dan status verifikasi) diterapkan sebelum pemotongan halaman.
- Navigasi tabel mendukung klik tombol serta atribut aksesibilitas untuk pembaca layar.
- Kontrol paginasi mengikuti tema Light Mode dan Dark Mode serta menyesuaikan layar ponsel.

## Cakupan

Paginasi berlaku secara terpusat pada tabel di seluruh role dan halaman, termasuk daftar Mustahik, Muzakki, lembaga yang terhubung pada akun Muzakki, transaksi, serah terima, mutasi rekening, jurnal, koreksi, batch, penyaluran, laporan, notifikasi, dan audit. Tabel yang ditampilkan di modal juga menggunakan aturan yang sama. Formulir yang berisi input yang dapat diedit langsung (misalnya editor anggota keluarga) tetap dipertahankan sebagai satu form agar data yang belum disimpan tidak hilang saat berpindah halaman.

Riwayat audit tidak lagi dipotong pada 150 baris sebelum ditampilkan. Seluruh record lembaga aktif diberikan ke helper paginasi.

## Pencocokan identitas

Paginasi daftar kandidat pencocokan nama terpisah dari paginasi tabel dan menggunakan batas **10 kandidat per halaman** pada dialog internal maupun tahap duplikasi nama di Formulir Publik. Kontrol Sebelumnya/Selanjutnya ditampilkan bila kandidat lebih dari 10. Nama kandidat mengikuti format `Nama Lengkap (Nama Panggilan)` bila panggilan tersedia.

Navigasi hanya mengubah potongan kandidat yang terlihat. Pencarian kandidat tetap dilakukan pada seluruh data person/akun yang memenuhi aturan pencocokan dalam Lembaga aktif. Nilai nama panggilan yang sedang diketik dipertahankan saat berpindah halaman, sedangkan pemilihan orang tetap menggunakan kunci kandidat dan ID person yang stabil. Tidak ada record, hasil pencarian, relasi transaksi, atau batas tenant yang diubah oleh paginasi.

## Filter direktori

- Daftar Muzakki mendukung pencarian dan filter Warga daerah/Non-daerah, RW, serta RT dari Master Wilayah Lembaga aktif.
- Daftar calon/penerima Mustahik mendukung filter yang sama ditambah asnaf hasil klasifikasi dan status verifikasi. RT mengikuti RW yang dipilih; pilihan wilayah dari tenant lain tidak ditampilkan.
- Filter hanya mempersempit data untuk tampilan dan paginasi. Filter tidak menulis ulang identitas, membership, hasil survei/skor, asnaf, status verifikasi, atau catatan operasional. State filter disimpan terpisah per Lembaga.

## Data dan ekspor

Paginasi hanya mengatur jumlah baris yang ditampilkan pada layar. Data sumber tidak dihapus, diubah, atau dipotong. Fitur CSV dan XLSX tetap membaca keseluruhan dataset sesuai filter laporan. Cetak/PDF laporan membangun dokumen dari seluruh hasil `reportRows()`, bukan hanya halaman tabel yang sedang terlihat.

## Pengujian

Jalankan:

```bash
node tests/pagination.test.cjs
```

Tes mencakup renderer HTML 23 baris menjadi 10 + 10 + 3, navigasi halaman pertama/kedua, batas halaman, tabel pendek dan kosong, keberadaan kontrol responsif, daftar lembaga Muzakki, audit tanpa batas 100/150 baris, serta jalur PDF menggunakan seluruh baris laporan.

Tes pencocokan identitas dan Formulir Publik untuk paginasi kandidat dijalankan melalui `node tests/identity-validation.test.cjs` dan `node tests/public-intake.test.cjs`.
