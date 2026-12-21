# Keputusan Stakeholder — Rincian dan Pembayaran Transaksi

**Tanggal pencatatan:** 4 Desember 2026  
**Status:** Diputuskan untuk lingkup prototype dan diterapkan pada mesin transaksi bersama  
**Cakupan:** Layanan Mandiri Muzakki, Input Konter Operator/Amil, dan Formulir Publik

## 1. Batas dan keunikan rincian

Satu pembayar hanya boleh memasukkan maksimal **tujuh kombinasi rincian** dalam satu transaksi, nomor transaksi, dan QR:

1. Zakat Fitrah — uang
2. Zakat Fitrah — beras
3. Zakat Maal — uang
4. Zakat Profesi — uang
5. Fidyah — uang
6. Kafarat — uang
7. Infak/Sedekah — uang

Satu kombinasi hanya boleh muncul satu kali untuk pembayar yang sama dalam satu transaksi. Dengan demikian, Zakat Fitrah dapat muncul pada dua baris hanya bila satu menggunakan media uang dan satu menggunakan media beras. Media beras pada aturan prototype hanya tersedia untuk Zakat Fitrah; enam kombinasi lainnya menggunakan uang.

Form bersifat adaptif: kombinasi yang sudah dipilih tidak tersedia pada pemilih baris lain, tombol tambah menawarkan kombinasi yang belum digunakan, dan pengguna dapat menghapus baris. Setelah baris dihapus, kombinasi tersebut tersedia kembali. Validasi mesin transaksi tetap menolak duplikasi dan lebih dari tujuh rincian sekalipun payload dikirim tanpa melalui antarmuka.

**Batas khusus yang tetap berlaku:** Input Konter untuk identitas Mustahik yang sudah terverifikasi tetap hanya menyediakan Fidyah, Kafarat, dan Infak/Sedekah sesuai aturan bisnis sebelumnya. Masing-masing hanya satu kali, sehingga maksimal tiga rincian untuk konteks tersebut. Keputusan tujuh kombinasi berlaku pada transaksi umum dan tidak membatalkan pembatasan Mustahik.

## 2. Sinkronisasi jumlah jiwa Zakat Fitrah

Jumlah jiwa pada rincian Fitrah uang dan beras tetap disinkronkan terhadap total tanggungan keluarga yang menjadi sumber identitas. Satu baris Fitrah mengambil seluruh jumlah jiwa; bila uang dan beras dipakai bersama, jumlah jiwa dibagi di antara kedua baris sehingga totalnya sama dengan tanggungan. Jumlah baris media Fitrah tidak boleh melampaui jumlah jiwa tanggungan, dan jumlah jiwa tidak boleh melebihi target tersebut. Submit memeriksa ulang nilai ini; validasi tidak hanya mengandalkan pembaruan tampilan form.

Tanggungan yang belum diisi mengikuti fallback prototype yang sudah berlaku, yaitu satu jiwa. Mode jumlah privat tetap hanya menyimpan jumlah, bukan nama anggota keluarga.

## 3. Pembayaran minimum per rincian

Jika mesin kalkulasi menghasilkan kewajiban **lebih besar dari nol** pada sebuah rincian, nominal pembayaran pada rincian itu wajib sekurang-kurangnya sama dengan kewajiban. Pembayaran kurang ditolak sebelum transaksi dibuat. Kelebihan dari kategori lain tidak dapat digunakan untuk menutup kekurangan kategori tersebut.

Ketentuan ini berlaku untuk Zakat Fitrah, Zakat Maal yang memenuhi nisab dan haul, Zakat Profesi yang memenuhi nisab, Fidyah, dan Kafarat yang jenis kasus/tahap serta tarifnya menghasilkan kewajiban positif. Nilai kewajiban nol tidak diberi minimum buatan.

## 4. Perlakuan kelebihan pembayaran

Pembayaran yang melebihi kewajiban positif hanya dapat dilanjutkan dengan mengalihkan selisih menjadi **Infak/Sedekah pada media yang sama**. Tidak tersedia pilihan untuk mempertahankan selisih di kategori asal.

Pengalihan dapat dilakukan melalui persetujuan pada baris atau dialog konfirmasi bersama. Dialog menyediakan tindakan untuk menyetujui pengalihan atau kembali memeriksa formulir. Ketentuan pengalihan berlaku bagi Fitrah, Maal, Profesi, Fidyah, dan Kafarat. Bila kewajiban hasil kalkulasi bernilai nol, sistem tidak membuat kelebihan atau alokasi otomatis dari kategori tersebut.

Rincian Infak/Sedekah yang dihasilkan dari pengalihan adalah baris turunan perhitungan, bukan jenis input tambahan. Kelebihan dengan kategori/media sama digabung dengan input Infak/Sedekah manual yang telah ada. Karena itu, batas tujuh menghitung kombinasi yang dimasukkan pembayar, bukan jumlah baris turunan pembukuan yang mungkin terlihat pada struk.

## 5. Alur yang dipertahankan

Keputusan ini mengubah aturan rincian dan validasi nilai, bukan keseluruhan state machine transaksi. Alur Pending, penerbitan QR, masa berlaku QR, pemeriksaan pembayaran fisik dan akad oleh Amil, struk, pencatatan sumber input, dan aturan satu transaksi aktif per lembaga/periode tetap dipertahankan. Penghapusan baris tetap tersedia selama form belum disubmit.

## 6. Validasi implementasi

Penerapan dilakukan di mesin transaksi bersama pada `js/revision-v5.js`, dengan pemeriksaan pra-submit pada kanal publik di `js/public-intake.js`. Ketiga kanal menggunakan validasi kategori/media yang sama, batas tujuh, keunikan kombinasi, pembayaran minimum, dan pembentukan rincian turunan Infak/Sedekah.

Regresi terkait berada pada:

- `tests/transaction-calculator.test.cjs`
- `tests/transaction-line-adaptivity.test.cjs`
- `tests/public-intake.test.cjs`

Prosedur manual stakeholder/UAT dirujuk pada `docs/SKENARIO_UAT.md`. Panduan fungsional terdapat di `docs/INPUT_TRANSAKSI_TERPADU.md`, `docs/TRANSAKSI_TERPADU_MULTI_JENIS.md`, README, dan tutorial dalam aplikasi.

## 7. Batas sebelum produksi

Implementasi saat ini berjalan pada prototype browser/localStorage. Produksi tetap memerlukan validasi aturan yang otoritatif di server, transaksi atomik dan idempotency, desain jurnal/settlement per kategori dan media, prosedur pengembalian serta koreksi, perlakuan settlement parsial, dan validasi kebijakan oleh pihak berwenang sesuai konteks lembaga. Dokumen ini merekam keputusan fungsional prototype, bukan fatwa atau penetapan hukum syariah.
