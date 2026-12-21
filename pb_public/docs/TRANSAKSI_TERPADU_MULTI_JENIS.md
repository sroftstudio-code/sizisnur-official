# Modul Input Transaksi Terpadu — Multi-Jenis dan Multi-Media

**Status:** implementasi prototype untuk evaluasi dan UAT; belum menggunakan backend produksi.

## Tujuan

Semua jalur pencatatan menggunakan satu modul perhitungan dan struktur rincian transaksi yang sama:

1. Input konter oleh Operator atau Amil.
2. Rencana pembayaran dari akun Muzakki.
3. Formulir publik tanpa login melalui tautan/QR lembaga.

Perbedaan kanal hanya pada cara memperoleh identitas Muzakki dan konteks pencatatan. Komponen kategori, pilihan media, kuantitas, perhitungan, validasi kelebihan, penyimpanan rincian, QR, dan struk menggunakan mesin bersama.

## Bentuk transaksi multi-baris

Satu baris mewakili satu kombinasi **jenis zakat/donasi + media pembayaran**. Pada periode Ramadhan, satu transaksi dapat memuat maksimal **7 rincian input unik**: Fitrah uang, Fitrah beras, Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Di luar Ramadhan, kedua rincian Fitrah tidak ditampilkan maupun diterima oleh validasi sehingga maksimal lima kategori lainnya yang tersedia.

Contoh satu transaksi gabungan:

| Baris | Jenis | Media | Kuantitas | Contoh nilai |
|---|---|---|---:|---:|
| 1 | Zakat Fitrah | Uang | 2 jiwa | Rp90.000 |
| 2 | Zakat Fitrah | Beras | 1 jiwa | 2,5 kg |
| 3 | Fidyah | Uang | 2 hari | Rp130.000 |

Ketiga rincian tersebut tersimpan di bawah satu nomor transaksi, satu status, satu QR, dan satu struk. Sistem menjumlahkan kewajiban dan pembayaran uang serta beras secara terpisah. Jumlah jiwa Fitrah dijumlahkan dari semua baris Fitrah, baik uang maupun beras. Bila identitas Muzakki memiliki data tanggungan, total jiwa semua baris Fitrah disinkronkan ke jumlah tersebut; jumlah tidak digandakan pada tiap media. Lihat `INPUT_TRANSAKSI_TERPADU.md` dan `KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md`.

Kategori yang didukung: Zakat Fitrah (hanya pada periode Ramadhan), Zakat Maal, Zakat Profesi, Fidyah, Kafarat, dan Infak/Sedekah; Fitrah memiliki dua pilihan media sehingga total kombinasi input pada periode Ramadhan menjadi tujuh. Setiap kombinasi hanya boleh muncul satu kali dalam satu transaksi pembayar. Form secara adaptif menonaktifkan jenis/media yang sudah dipakai, tombol tambah memilih kombinasi yang belum digunakan, dan Hapus baris tetap tersedia serta membebaskan pilihan terkait. **Batas aturan prototype saat ini:** pilihan beras hanya tersedia untuk Zakat Fitrah; kategori lain menggunakan uang. Jika ada aturan lembaga yang kelak mengizinkan bentuk natura untuk kategori lain, perubahan itu harus dimodelkan dan disetujui tersendiri, bukan diasumsikan oleh kalkulator.

## Identitas konter, kategori Mustahik, dan pemisahan daftar

Pemilih identitas pada Input Transaksi Konter berlabel **Identitas terdaftar (opsional)** dan memuat person Muzakki serta Mustahik pada Lembaga aktif. Status Mustahik untuk aturan transaksi ini hanya berlaku pada record yang sudah berstatus **terverifikasi**; calon yang belum diverifikasi atau record yang ditolak tidak diperlakukan sebagai penerima zakat.

Jika person terverifikasi sebagai Mustahik dipilih, form konter hanya menyediakan **Fidyah, Kafarat, dan Infak/Sedekah**. Ketiga kategori Zakat Fitrah, Zakat Maal, dan Zakat Profesi tidak disediakan pada dropdown, dan validasi saat submit juga menolak payload yang mencoba mengirim kategori zakat. Field tanggungan keluarga dan sinkronisasi jumlah jiwa Fitrah dinonaktifkan pada mode ini. Saat beralih kembali ke person non-Mustahik atau input identitas baru, keenam kategori dipulihkan pada setiap baris.

Pembatasan tersebut berlaku hanya pada form konter. Layanan Mandiri dan Formulir Publik tetap memakai kalkulator bersama dengan kebijakan tujuh kombinasi unik yang sama. Untuk identitas Mustahik terverifikasi, pilihan yang tersedia memang hanya tiga kombinasi (Fidyah, Kafarat, dan Infak/Sedekah); tombol tambah berhenti ketika ketiganya telah dipakai. Formula tarif, aturan media beras, sinkronisasi tanggungan, penghapusan baris, konfirmasi pengalihan, serta state machine Pending–QR–verifikasi Amil tetap dipertahankan.

Daftar transaksi memisahkan dua kelompok berdasarkan komposisi rincian:

- **Muzakki:** transaksi memuat sedikitnya satu jenis zakat (Fitrah, Maal, atau Profesi). Transaksi gabungan zakat dan Fidyah/Kafarat/Infak tetap masuk kelompok ini.
- **Mufdi/Munfiq:** transaksi tidak memuat zakat dan hanya berisi Fidyah, Kafarat, dan/atau Infak/Sedekah.

Transaksi konter baru menyimpan metadata `payerType`. Untuk data lama atau transaksi dari kanal lain yang belum memiliki metadata tersebut, daftar menurunkan kelompok dari `lines`; jika rincian historis tidak tersedia, record Mustahik terverifikasi yang terhubung menjadi fallback. Data historis tidak dimutasi hanya demi klasifikasi tampilan.

## Kalkulasi adaptif

Setiap baris menampilkan bidang yang sesuai kategorinya:

- Fitrah: jumlah jiwa dan pilihan Uang atau Beras; tarif mengikuti pengaturan Lembaga.
- Maal: nilai harta bersih, status haul, dan parameter nisab/harga emas Lembaga.
- Profesi: penghasilan dan pilihan periode bulanan atau akumulasi tahunan.
- Fidyah: jumlah hari puasa yang ditinggalkan dan tarif per hari.
- Kafarat: jenis kasus, tahap yang relevan, serta biaya makan yang dikonfigurasi Lembaga.
- Infak/Sedekah: nominal sukarela.

**Bidang input ditampilkan sesuai kategori yang dipilih pada setiap baris:**

| Kategori | Bidang yang ditampilkan |
|---|---|
| Zakat Fitrah | Media (uang/beras), jumlah jiwa, dan pembayaran |
| Zakat Maal | Harta bersih, status haul, dan pembayaran |
| Zakat Profesi | Penghasilan pada periode terpilih (bulanan/tahunan) dan pembayaran |
| Fidyah | Jumlah hari puasa yang ditinggalkan dan pembayaran |
| Kafarat | Jumlah kasus, jenis kafarat, konfirmasi tahapan bila relevan, dan pembayaran |
| Infak/Sedekah | Nominal sukarela saja |

Media selain Fitrah ditetapkan sebagai uang oleh aturan prototype, sehingga pilihan media tidak ditampilkan sebagai input yang tidak dapat diubah. Kontrol yang sedang tidak relevan juga dinonaktifkan agar tidak ikut terkirim atau terkena validasi browser.

Penambahan/penghapusan baris, perubahan jenis, kuantitas, harta/penghasilan, haul, tahap kafarat, atau media akan memperbarui pratinjau secara langsung. Ketika kategori/media diubah, nilai otomatis dihitung ulang untuk menghindari nominal lama tertinggal pada pilihan baru. Nilai yang dimasukkan sendiri oleh pengguna tidak ditimpa oleh kalkulasi otomatis.

Semua nominal uang memakai format Rupiah Indonesia dengan titik setiap tiga digit, misalnya `1.250.000`. Pemisah tersebut dibersihkan saat data dibaca untuk perhitungan numerik. Input kilogram memakai koma desimal, misalnya `2,5 kg`.

## Klasifikasi periode dan kebijakan penyaluran dana

Klasifikasi periode disimpan saat Admin membuat draf dan wajib dipilih secara eksplisit: di dalam bulan Ramadhan atau di luar bulan Ramadhan. Kategori transaksi selalu mengikuti periode aktif, bukan nama yang diketik pada transaksi. Pada periode di luar Ramadhan, Zakat Fitrah tidak tersedia pada seluruh kanal (konter, Layanan Mandiri, dan Formulir Publik) dan payload yang memaksakan kategori itu tetap ditolak oleh validasi bersama. Fidyah, Kafarat, Maal, Profesi, dan Infak/Sedekah tetap dapat dicatat pada kedua jenis periode.

Untuk distribusi internal, hanya Zakat Fitrah, Fidyah, dan Kafarat yang dapat menjadi sumber alokasi. Mustahik wajib terverifikasi. Fitrah dapat dialokasikan kepada semua delapan asnaf; Fidyah dan Kafarat hanya kepada Fakir dan Miskin. Maal, Profesi, dan Infak/Sedekah dicatat di dalam periode dan masuk arsip, tetapi tidak menjadi saldo alokasi ataupun batch internal karena penyalurannya dilakukan di luar sistem. Saldo internal dihitung terpisah berdasarkan kategori dari transaksi yang telah direkonsiliasi Bendahara; dana antar kategori tidak dapat dicampur. Validasi sumber dana dan asnaf diulang pada tahap persetujuan, batch, dan konfirmasi Relawan.

Rincian seluruh aturan, penanganan data periode lama, dan batas prototype tersedia pada [`KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md`](KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md).

## Domisili Daerah, RW, dan RT

Pada form Operator/Amil dan formulir publik, identitas dilengkapi pilihan status domisili. Bila memilih warga daerah, pengguna harus memilih RW dan RT dari Master Wilayah yang dikelola Admin untuk Lembaga aktif. Daftar RT berubah mengikuti RW yang dipilih; RT dari RW lain tidak dapat disimpan. Bila memilih Non-daerah, panel RW/RT disembunyikan dan bidang tersebut tidak diwajibkan. Identitas yang dipilih dari daftar person terdaftar mengisi kembali domisili tersimpan agar dapat diperiksa atau diperbarui.

## Konfirmasi kelebihan pembayaran

Untuk setiap baris dengan kewajiban terhitung positif, pembayaran tidak boleh lebih kecil daripada estimasi kewajiban. Kekurangan ditolak saat submit; antarbaris tidak saling menutup kewajiban. Pembayaran yang melebihi kewajiban hanya dapat dilanjutkan dengan mengalihkan selisih ke Infak/Sedekah pada media yang sama. Jika belum ada persetujuan pada kotak baris, dialog bersama menampilkan kategori dan selisih dengan dua tindakan: **Ya, alihkan kelebihan menjadi Infak/Sedekah** atau **Kembali periksa formulir**. Pilihan mempertahankan kelebihan di kategori asal tidak tersedia.

Aturan ini berlaku untuk Fitrah, Maal, Profesi, Fidyah, dan Kafarat selama hasil kalkulasi kewajibannya positif. Jika kewajiban nol, tidak ada minimum pembayaran hasil kalkulasi dan tidak dibuat alokasi kelebihan otomatis. Kelebihan yang dialihkan disimpan sebagai rincian turunan Infak/Sedekah pada media asal; nominal dengan kategori/media yang sama digabung, termasuk dengan input Infak/Sedekah manual. Kalkulasi merupakan alat bantu prototype dan bukan penetapan kewajiban syariah.

## QR dan struk seragam

Ketiga jalur menyimpan array `lines` dan menggunakan perender struk yang sama. Struk menampilkan nama pihak sesuai kelompok transaksi (Muzakki atau Mufdi/Munfiq), seluruh rincian, jenis, media, kuantitas/satuan (misalnya jiwa, hari atau kasus), dasar nilai harta jika relevan, total uang dan total beras, nomor transaksi, serta satu QR. Status Pending diberi label sebagai rencana pembayaran dan bukan bukti pembayaran resmi. QR mengacu pada keseluruhan transaksi gabungan, bukan QR terpisah per baris.

## Istilah antarmuka

Istilah yang ditampilkan kepada pengguna adalah **Lembaga**. `tenantId`, `db.tenants`, dan nama internal lain tetap digunakan sebagai detail implementasi agar kompatibilitas data prototype tidak terputus; istilah teknis tersebut tidak digunakan sebagai label UI.

## Pengujian

- `tests/transaction-calculator.test.cjs`: kalkulasi per jenis, multi-baris, kombinasi Fitrah uang/beras, total uang/beras, kelebihan, pemisahan, modul Operator bersama, format Rupiah, dan perender struk.
- `tests/public-intake.test.cjs`: formulir publik menggunakan data identitas/wilayah dan modul transaksi yang sama, OTP demo, transaksi campuran, konfirmasi kelebihan, struk, privasi, serta pembatalan.
- `tests/tenant-territories.test.cjs`: validasi relasi Daerah/RW/RT, filter RT saat RW berubah, dan Non-daerah tanpa RW/RT.

## Batas prototype

Data disimpan dalam browser lokal. Transaksi dari perangkat warga belum otomatis masuk ke perangkat petugas. Sinkronisasi, verifikasi identitas yang sebenarnya, transaksi atomik, dan otorisasi harus diterapkan pada backend bersama sebelum penggunaan produksi. Gunakan hanya data sintetis pada tahap evaluasi.
