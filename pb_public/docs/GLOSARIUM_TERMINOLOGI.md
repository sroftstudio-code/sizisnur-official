# Glosarium Istilah SiZisNur

| Istilah antarmuka | Makna dalam sistem |
|---|---|
| **Lembaga** | Organisasi pengelola zakat, infak, dan sedekah yang terdaftar pada platform, misalnya masjid, mushala, atau komunitas. |
| **Admin Lembaga** | Pengguna yang mengelola profil, pengguna, tarif, periode, dan operasional dalam satu lembaga. |
| **Admin SiZisNur** | Pengelola platform tingkat global yang mengelola pendaftaran, status, visibilitas, dan pengaturan sistem seluruh lembaga. |
| **Portal Publik** | Halaman baca-saja untuk melihat ringkasan transparansi agregat dari lembaga yang mengizinkan publikasi. |
| **Tanggungan keluarga** | Anggota keluarga yang jumlahnya menjadi acuan total jiwa Zakat Fitrah; pada identitas per Lembaga dapat dicatat sebagai nama+hubungan atau jumlah saja. |
| **Person / identitas terdaftar** | Data seseorang pada satu Lembaga yang memuat nama, kontak, domisili, dan alamat. Satu person dapat dikenali sebagai Muzakki atau mempunyai record Mustahik terverifikasi. Berbeda dari akun login Muzakki global. |
| **Muzakki** | Pihak pada transaksi yang memuat sedikitnya satu jenis zakat (Fitrah, Maal, atau Profesi). Bila satu transaksi menggabungkan zakat dengan pembayaran lain, transaksi tetap berada pada kelompok Muzakki. |
| **Mustahik** | Penerima zakat yang terdaftar dan telah berstatus terverifikasi pada Lembaga. Calon yang belum diverifikasi atau record yang ditolak tidak otomatis diperlakukan sebagai Mustahik pada pembatasan transaksi konter. |
| **Mufdi/Munfiq** | Label kelompok transaksi tanpa rincian zakat, yaitu transaksi yang hanya berisi Fidyah, Kafarat, dan/atau Infak/Sedekah. Istilah ini digunakan untuk membedakan daftar pembayaran/donasi dari daftar transaksi Muzakki. |

## Catatan kompatibilitas

Istilah **Lembaga** digunakan pada antarmuka dan dokumentasi. Nama teknis internal seperti `tenantId`, `db.tenants`, dan bagian dari token QR tetap dipertahankan agar data lama, relasi transaksi, serta proses verifikasi QR tetap kompatibel. Pengguna tidak perlu mengubah data yang sudah tersimpan.

## Kartu Muzakki

Kartu identitas digital yang diterbitkan untuk satu person/membership pada satu Lembaga. QR kartu mengikat `tenantId`, `personId`, dan kode kartu, sehingga tidak berlaku pada Lembaga lain. Kartu berbeda dari QR formulir publik dan QR transaksi; kartu bukan bukti pembayaran. File dapat diunduh sebagai PNG atau dicetak/disimpan sebagai PDF pada prototype.


## Tanggungan keluarga dan privasi nama

**Mode bernama** menyimpan nama lengkap dan hubungan anggota. **Mode jumlah saja** menyimpan angka tanpa nama anggota. Keduanya opsional untuk input identitas Muzakki per Lembaga. Akun Muzakki mandiri tetap mengelola nama anggota melalui Layanan Mandiri → Data keluarga tanggungan.
