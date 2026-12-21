# Keputusan Stakeholder — Tanggungan Keluarga pada Identitas Muzakki

**Tanggal keputusan:** 3 Desember 2026  
**Status:** Diputuskan stakeholder dan telah diterapkan pada prototype SiZisNur V5.  
**Ruang lingkup:** Identitas Muzakki per Lembaga dan sinkronisasi jumlah jiwa Zakat Fitrah.

## 1. Keputusan yang disahkan

Setiap jalur pendataan **identitas Muzakki terdaftar (person/kepala keluarga) pada Lembaga** menyediakan pengisian tanggungan keluarga yang bersifat **opsional**. Pengguna/petugas dapat memilih salah satu cara berikut:

1. **Data bernama:** mengisi nama lengkap setiap anggota keluarga beserta hubungan keluarganya (misalnya pasangan, anak, atau orang tua). Setiap baris yang diisi wajib memiliki nama dan hubungan.
2. **Jumlah saja:** mengisi jumlah tanggungan tanpa nama anggota. Mode ini disediakan untuk menjaga privasi keluarga yang tidak ingin mencatat nama satu per satu.

Keputusan ini berlaku pada input identitas di Data Muzakki/registrasi konter, identitas baru pada Input Transaksi Konter, serta Formulir Publik. Data tersimpan pada identitas Muzakki terdaftar sebagai bagian dari detail identitas di Lembaga yang bersangkutan, berdampingan dengan nama, kontak, domisili, dan alamat.

**Pengecualian yang disengaja:** form registrasi akun global Muzakki mandiri tidak ditambah input tanggungan. Akun mandiri sudah mempunyai menu **Layanan Mandiri → Data keluarga tanggungan**. Menu tersebut tetap menjadi tempat pengelolaan keluarga untuk akun mandiri; daftar yang disimpan dipakai untuk nilai awal transaksi mandiri dan dicerminkan ke person pada seluruh membership Lembaga yang terhubung. Formulir registrasi akun global tetap berisi data akun, bukan data keluarga.

## 2. Cakupan jalur input

| Jalur | Perilaku tanggungan |
|---|---|
| **Data Muzakki → Tambah Muzakki** (Admin/Operator/Amil sesuai hak akses) | Form identitas menyediakan pilihan opsional bernama atau jumlah saja. Ringkasan tanggungan ditampilkan pada direktori Muzakki. |
| **Input Transaksi Konter** | Pada identitas baru tersedia pilihan yang sama. Saat memilih Muzakki terdaftar, data tanggungan dari person dimuat kembali ke form; data itu menjadi acuan transaksi fitrah. |
| **Formulir Publik** | Pada langkah identitas tersedia pilihan yang sama. Data identitas/tanggungan dipertahankan melewati OTP demo dan dipakai pada langkah rencana transaksi. |
| **Registrasi akun Muzakki global** | Tidak menampilkan form tanggungan. Data keluarga dikelola setelah login melalui Layanan Mandiri. |
| **Layanan Mandiri → Data keluarga tanggungan** | Tetap menjadi sumber pengelolaan keluarga akun mandiri. Perubahan dicerminkan ke person pada membership akun tersebut agar direktori per Lembaga tetap konsisten. |

## 3. Struktur data identitas

Atribut opsional disimpan pada `db.persons[].familyDependents` dan mengikuti person pada satu `tenantId`:

- Mode bernama: `{ mode: 'named', count: N, members: [{ name, relationship }, ...] }`.
- Mode jumlah privat: `{ mode: 'count', count: N, members: [] }`.
- Belum diisi: atribut `familyDependents` tidak dibuat/bernilai kosong; ini tidak menghasilkan daftar nama fiktif.

Validasi prototype membatasi jumlah pada bilangan bulat 1–1.000. Pada mode bernama, jumlah dihitung dari anggota yang valid dan setiap anggota yang diisi harus mempunyai nama lengkap serta hubungan. Pada mode jumlah, hanya angka yang disimpan—nama tidak dikumpulkan.

Atribut ini berada pada person per Lembaga; ia bukan pengganti akun login global, bukan tabel transaksi, dan tidak mengubah identitas teknis atau relasi transaksi yang sudah ada.

## 4. Sinkronisasi ke Zakat Fitrah

Jumlah tanggungan yang tersimpan menjadi **target total jiwa Zakat Fitrah** pada transaksi terkait:

- Mode bernama memakai jumlah anggota yang tersimpan.
- Mode jumlah memakai angka yang dimasukkan.
- Jika data tanggungan belum diisi, form transaksi menggunakan nilai awal **1 jiwa**. Nilai default ini tidak berarti satu anggota tambahan telah disimpan pada identitas.
- Untuk transaksi dengan beberapa rincian Fitrah, jumlah jiwa dijumlahkan lintas seluruh baris Fitrah, baik media uang maupun beras. Sistem menyelaraskan total lintas media ke jumlah tanggungan, bukan menggandakan seluruh jumlah pada setiap baris.
- Jika jumlah rincian media Fitrah lebih banyak daripada target jiwa, sistem menolak penyimpanan dan meminta pengguna menggabungkan atau mengurangi baris Fitrah agar pembagian jiwa tetap valid.
- Kategori selain Zakat Fitrah (Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah) tidak menggunakan jumlah tanggungan sebagai kuantitasnya.

Untuk akun mandiri, nilai awal form transaksi dibaca dari **Data keluarga tanggungan**. Untuk konter dan Formulir Publik, nilai dibaca dari `familyDependents` pada person yang sedang dibuat atau dipilih.

## 5. Privasi dan batas penggunaan

Pilihan **Jumlah saja** merupakan cara mengurangi pengumpulan nama anggota keluarga; mode itu tetap menyimpan angka tanggungan pada identitas kepala keluarga/Muzakki di Lembaga. Mode **Data bernama** menyimpan nama dan hubungan keluarga sehingga informasinya harus diperlakukan sebagai data pribadi.

Prototype saat ini menyimpan data di `localStorage` browser. Tidak ada enkripsi database, kontrol akses server-side, backend bersama, sinkronisasi lintas perangkat yang dijamin, atau tata kelola retensi produksi. Gunakan data sintetis saja; jangan memasukkan nama keluarga, nomor kontak, alamat, atau transaksi nyata pada prototype publik.

Sebelum produksi, tetapkan pemberitahuan dan dasar pemrosesan, tujuan penggunaan, akses petugas, koreksi, retensi/penghapusan, ekspor, audit akses, keamanan server, serta prosedur hak subjek data. Keputusan fungsional mengenai adanya input tanggungan opsional dan dua metode di atas **tidak lagi menjadi pertanyaan terbuka**; yang masih memerlukan kajian adalah pengamanan dan tata kelola data pada layanan produksi.

Kebijakan kontak HP/email keluarga bersama, wali/pengasuh, kontak alternatif, dan verifikasi kontak merupakan topik terpisah. Keputusan tentang bentuk input tanggungan tidak dengan sendirinya mengubah aturan keunikan kontak person per Lembaga.

## 6. Jejak implementasi dan pengujian

| Komponen | Tanggung jawab |
|---|---|
| `js/revision-v5.js` | Komponen input bernama/jumlah, validasi, ringkasan person, pemuatan ulang pada pemilihan person konter, sinkronisasi form transaksi, dan pencerminan keluarga mandiri ke person membership. |
| `js/public-intake.js` | Input pada langkah identitas publik, mempertahankan data saat OTP, menyimpan/memperbarui atribut person, serta sinkronisasi jumlah sebelum kalkulator transaksi publik berjalan. |
| `tests/muzakki-registration.test.cjs` | Memastikan form akun global tidak diduplikasi, input konter bernama/jumlah privat tersimpan, dan transaksi konter memakai jumlah tanggungan. |
| `tests/public-intake.test.cjs` | Memastikan input publik bernama/jumlah privat, penyimpanan ke person, serta sinkronisasi lintas rincian Fitrah. |
| `tests/transaction-calculator.test.cjs` | Memastikan jumlah jiwa Fitrah lintas media dan aturan validasi jumlah baris. |

Perintah verifikasi seluruh suite: `node --test tests/*.test.cjs` atau `for f in tests/*.test.cjs; do node "$f"; done`.

Dokumen terkait: `README.md`, `docs/INPUT_TRANSAKSI_TERPADU.md`, `docs/TRANSAKSI_TERPADU_MULTI_JENIS.md`, `docs/NAVIGASI_AKUN_MUZAKKI.md`, `docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md`, `docs/KEBIJAKAN_PRIVASI_PROTOTYPE.md`, `docs/LEGAL_READINESS.md`, `docs/SKENARIO_UAT.md`, dan `docs/QA_HASIL_PENGUJIAN.md`.
