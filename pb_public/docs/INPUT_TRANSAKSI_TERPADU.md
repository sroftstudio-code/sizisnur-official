# Modul Input Transaksi Terpadu SiZisNur

**Status: tahap evaluasi prototype.** Dokumen ini menjelaskan perilaku form yang dipakai oleh Operator/Amil, Muzakki yang login, dan warga melalui Formulir Publik. Seluruh data masih disimpan di browser; jangan gunakan untuk pembayaran atau identitas warga yang sebenarnya.

## 1. Prinsip satu modul

Ketiga kanal input memakai satu komponen pembangun form, parser rincian, mesin kalkulasi, pemeriksaan kelebihan pembayaran, pembentukan model transaksi, dan renderer struk yang sama:

| Kanal | Pemakai | Cara membuka form | Status awal |
|---|---|---|---|
| Input petugas | Operator atau Amil | Menu transaksi/input konter | `pending` |
| Layanan Mandiri | Muzakki terhubung ke Lembaga | Menu Rencana Bayar Zakat | `pending` |
| Formulir Publik | Warga tanpa akun/login | Tautan atau QR Formulir Publik Lembaga setelah OTP demo | `pending` |

Formulir ketiga kanal tidak mempunyai rumus dan template struk terpisah. Perbedaan antar kanal dibatasi pada cara mengidentifikasi orang, izin akses, sumber transaksi, dan metadata kanal. Nomor transaksi, rincian kategori/media, perhitungan, QR, dan struk mengikuti model transaksi yang sama.

### Identitas pada input konter dan batas kategori Mustahik

Pada Input Transaksi Konter, pemilih **Identitas terdaftar (opsional)** dan pencarian identitas dapat menemukan person Muzakki maupun Mustahik pada Lembaga aktif. Label identitas menunjukkan jenis record yang dikenali sistem. Hanya record Mustahik berstatus **terverifikasi** yang diperlakukan sebagai penerima zakat; calon yang belum diverifikasi atau record yang ditolak tidak otomatis dianggap penerima.

Untuk person yang memiliki record Mustahik terverifikasi, rincian konter hanya menyediakan **Fidyah, Kafarat, dan Infak/Sedekah**. Pilihan Zakat Fitrah, Zakat Maal, dan Zakat Profesi disembunyikan dari daftar kategori dan komposisi yang sama tetap ditolak saat form dikirim. Pembatasan ini diterapkan berdasarkan person dan Lembaga aktif, bukan sekadar label yang tampil di browser. Editor tanggungan keluarga serta sinkronisasi jiwa Fitrah tidak digunakan pada transaksi Mustahik. Person non-Mustahik dan input data baru tetap menggunakan keenam kategori sebagaimana kalkulator bersama.

Pembatasan di atas khusus untuk Input Transaksi Konter. Mesin hitung multi-rincian yang dipakai Layanan Mandiri dan Formulir Publik tetap generik dan tidak diubah oleh aturan konter ini.

### Klasifikasi transaksi dan daftar terpisah

Transaksi dengan setidaknya satu rincian zakat (Fitrah, Maal, atau Profesi) dikelompokkan sebagai **Muzakki**. Transaksi yang tidak berisi kategori zakat dan hanya memuat Fidyah, Kafarat, atau Infak/Sedekah dikelompokkan sebagai **Mufdi/Munfiq**. Jika satu transaksi menggabungkan zakat dengan pembayaran/donasi non-zakat, transaksi tersebut tetap berada pada kelompok Muzakki karena memuat kewajiban zakat.

Halaman transaksi menampilkan dua daftar terpisah: **Daftar transaksi Muzakki** dan **Daftar transaksi Mufdi/Munfiq**. Klasifikasi transaksi lama yang belum memiliki metadata `payerType` diturunkan dari rincian kategori dan, bila rincian lama tidak tersedia, dari record Mustahik terverifikasi yang terkait; data lama tidak perlu diubah hanya untuk ditampilkan. Transaksi baru konter menyimpan `payerType` agar klasifikasi tercatat secara eksplisit.

## 2. Satu transaksi berisi beberapa rincian

Satu formulir dapat memuat maksimal **7 rincian input**, sesuai tujuh kombinasi yang ditetapkan stakeholder. Satu baris mewakili satu jenis zakat/donasi dan medianya. Semua baris input disimpan pada satu transaksi, satu nomor transaksi, dan satu QR.

Tujuh kombinasi yang tersedia:

1. Zakat Fitrah — uang.
2. Zakat Fitrah — beras.
3. Zakat Maal — uang.
4. Zakat Profesi — uang.
5. Fidyah — uang.
6. Kafarat — uang.
7. Infak/Sedekah — uang.

Setiap kombinasi hanya boleh diinput satu kali oleh satu pembayar dalam satu transaksi. Zakat Fitrah boleh memiliki dua rincian hanya jika satu menggunakan media uang dan satu menggunakan media beras. Kategori lain hanya boleh memiliki satu rincian karena media prototype-nya tetap uang. Setelah kombinasi dipakai, pilihan tersebut dinonaktifkan pada baris lain; tombol tambah memilih kombinasi berikutnya yang belum dipakai. Menghapus baris membebaskan kombinasi itu untuk dipilih kembali.

Jumlah jiwa pada baris Fitrah uang dan beras tetap dijumlahkan dan disinkronkan ke total tanggungan keluarga yang tersimpan. Pembagian lintas dua media tidak menggandakan jumlah tanggungan. Sistem menolak bila jumlah baris media Fitrah melebihi jumlah jiwa tanggungan, dan memastikan total jiwa tidak melampaui target.

Bila kelebihan dari satu atau beberapa kewajiban dialihkan ke Infak/Sedekah, rincian alokasi tersebut merupakan baris turunan perhitungan, bukan input jenis tambahan. Alokasi dengan kategori dan media sama digabung dengan rincian Infak/Sedekah manual yang sudah diinput. Karena itu, maksimal tujuh berlaku untuk **rincian input pembayar**, bukan jumlah baris akuntansi turunan yang dapat tampil pada struk.

## 3. Kalkulasi adaptif per baris

Parameter tarif diambil dari konfigurasi Lembaga tempat form dibuka. Tarif satu Lembaga tidak dipakai untuk menghitung transaksi Lembaga lain.

| Jenis | Input utama | Perhitungan prototype | Media |
|---|---|---|---|
| Zakat Fitrah | Jumlah jiwa | Jiwa × tarif uang atau kilogram per jiwa | Uang atau beras |
| Zakat Maal | Nilai harta bersih dan status haul | Kadar zakat bila nisab dan syarat haul terpenuhi | Uang |
| Zakat Profesi | Nilai penghasilan, bulanan/tahunan | Kadar zakat bila mencapai nisab yang ditetapkan | Uang |
| Fidyah | Jumlah hari | Hari × tarif fidyah per hari | Uang |
| Kafarat | Jenis kasus, jumlah kasus, konfirmasi tahapan | Porsi sesuai jenis kasus × biaya makan per orang | Uang |
| Infak/Sedekah | Nominal sukarela | Tidak ada kewajiban minimum otomatis | Uang |

Setiap baris memperlihatkan estimasi kewajiban, nilai dibayarkan, dan selisih kurang/lebih bila ada. Ringkasan formulir menjumlahkan total kewajiban dan pembayaran dalam dua ukuran terpisah: Rupiah dan kilogram beras. Sistem tidak menjumlahkan Rupiah dan kilogram menjadi satu nominal.

Nilai perhitungan tetap merupakan estimasi prototype dan harus disahkan otoritas syariah serta pengelola Lembaga sebelum digunakan di luar evaluasi.

## 4. Domisili dan Master Wilayah

Input identitas pada form konter Operator/Amil dan Formulir Publik memakai kontrol domisili yang sama.

- **Warga daerah:** memilih RW, kemudian RT yang berada di bawah RW tersebut. Pilihan berasal dari Master Wilayah Lembaga; pengguna tidak mengetik kode RW/RT sendiri.
- **Non-daerah:** pilihan RW dan RT disembunyikan dan nilai `areaId`, `rwId`, serta `rtId` khusus Lembaga tidak disimpan pada identitas tersebut.
- Daftar RT diperbarui mengikuti RW yang dipilih. Relasi RW/RT divalidasi terhadap Lembaga aktif.
- Bila Master Wilayah belum disiapkan Admin, pilihan Warga daerah tidak dapat dipakai. Warga luar daerah masih dapat memilih Non-daerah.
- Muzakki yang sudah login tetap memakai alamat/domisiIi per Lembaga melalui membership Layanan Mandiri.

Validasi ini berjalan di sisi browser prototype. Pada produksi, ID daerah/RW/RT harus divalidasi kembali oleh API agar tidak dapat dimanipulasi dari browser.

## 5. Format nominal

Semua kolom nominal Rupiah pada modul transaksi menggunakan teks terformat dan pemisah ribuan titik sesuai lokal Indonesia.

| Jenis nilai | Contoh input/tampilan | Aturan |
|---|---|---|
| Rupiah | `1.250.000` | Titik setiap tiga digit; tidak memakai pecahan Rupiah |
| Beras | `2,5` kg | Koma sebagai tanda desimal, sampai tiga angka pecahan |
| Dasar harta Maal/Profesi | `100.000.000` | Mengikuti format Rupiah |

Parser kalkulasi mengubah string terformat menjadi angka sebelum menghitung. Struk, ringkasan, dan pratinjau selalu menggunakan formatter Indonesia agar angka yang dibaca konsisten dengan angka yang tersimpan pada model transaksi.

## 6. Konfirmasi kelebihan pembayaran

Satu dialog bersama dipakai oleh ketiga kanal input. Setiap rincian yang memiliki **kewajiban terhitung positif** (Zakat Fitrah, Maal yang memenuhi nisab dan haul, Profesi yang memenuhi nisab, Fidyah, serta Kafarat yang kasus/tahap dan tarifnya sudah menghasilkan nilai) wajib dibayar minimal sebesar kewajiban pada rincian tersebut. Pembayaran yang kurang ditolak saat pembentukan transaksi; kekurangan pada satu kategori tidak dapat ditutup dengan kelebihan kategori lain.

- Pembayaran sama dengan kewajiban diterima tanpa pemisahan kelebihan.
- Pembayaran di atas kewajiban hanya diterima dengan mengalihkan selisih ke **Infak/Sedekah** pada media yang sama. Tidak tersedia pilihan untuk mempertahankan kelebihan sebagai pembayaran kategori asal.
- Bila kotak persetujuan pengalihan belum dicentang, dialog **Konfirmasi pengalihan kelebihan** menampilkan kategori dan nilai selisih. Pilih **Ya, alihkan kelebihan menjadi Infak/Sedekah** untuk melanjutkan atau **Kembali periksa formulir** untuk membatalkan submit sementara.
- Jika pembayar mengubah isian setelah konfirmasi, keputusan pengalihan sebelumnya dibatalkan dan sistem meminta konfirmasi ulang bila masih ada kelebihan.
- Kelebihan dari Fidyah dan Kafarat mengikuti aturan yang sama dengan Fitrah, Maal, dan Profesi selama kewajiban positif benar-benar terhitung. Jika kewajiban suatu kategori bernilai nol (misalnya Maal belum mencapai nisab/haul atau tarif kafarat belum disahkan), sistem tidak membuat minimum atau alokasi kelebihan yang tidak berdasar.

Konfirmasi tidak mengesahkan pembayaran. Seluruh transaksi tetap berstatus `pending` sampai petugas Amil menyelesaikan pemeriksaan dan penerimaan fisik sesuai alur operasional.

## 7. Struk yang seragam

Satu sumber data/aturan struk menghasilkan pratinjau, cetak/simpan PDF melalui dialog cetak browser, gambar PNG, dan tampilan cetak thermal 80 mm. Versi thermal menggunakan layout satu kolom bergaya POS dengan font monospace, header rata tengah, metadata dan nilai sejajar, pemisah ASCII, rincian pembayaran yang ringkas, total rata kanan, dan QR sekitar 28 mm. Lebar konten thermal 74 mm untuk kertas roll 80 mm. Aturan `@page` diletakkan di `<head>` dokumen cetak dan memakai `size: auto` agar ukuran lembar mengikuti media dari driver printer; area isi dibatasi 74 mm. Format PDF tetap menggunakan layout dokumen biasa, tetapi seluruh fakta transaksi dan token QR-nya sama. Renderer dipakai untuk transaksi yang berasal dari:

- Input petugas Operator/Amil.
- Layanan Mandiri Muzakki.
- Formulir Publik.

Struk menampilkan identitas dan nama Lembaga, nomor dan ID transaksi, tanggal, nama pihak pembayar (Muzakki atau Mufdi/Munfiq), sumber input, status, batas waktu QR, setiap rincian jenis/media, jumlah dan satuan bila relevan, dasar perhitungan harta jika ada, total uang, total beras, dan QR selama transaksi masih aktif. Jika transaksi batal/kedaluwarsa/ditolak, QR aktif tidak ditampilkan dan struk menjadi catatan arsip.

**Format Sumber Input:** nilai yang ditampilkan memakai format `Amil (INISIAL)`, `Konter (INISIAL)`, `Mandiri (INISIAL)`, atau `Publik (INISIAL)`. Inisial dibentuk dari huruf awal setiap bagian nama pelaku/pemilik transaksi: nama Amil untuk input oleh Amil, nama Operator untuk input konter, nama Muzakki untuk layanan mandiri, dan nama Muzakki yang mengisi formulir publik. Format yang sama dipakai pada struk layar/PDF, thermal, PNG, daftar transaksi, verifikasi Amil, riwayat Muzakki, ringkasan, dan laporan. Label tampilan disimpan sebagai `sourceLabel` pada transaksi baru; enum teknis `source` tetap dipertahankan karena dipakai aturan alur, izin, filter, dan pembatalan.

Pada transaksi lama tanpa `sourceLabel`, aplikasi berusaha menyimpulkan kanal/pelaku dari enum sumber, nomor seri, dan referensi akun yang tersedia. Jika data lama tidak cukup untuk memastikan asal atau nama pelaku, aplikasi menampilkan `Sumber lama (—)` daripada mengarang atribusi. Data historis tersebut dapat diperbarui melalui mekanisme migrasi data yang tervalidasi setelah sumber aslinya diketahui.

Struk berstatus Pending untuk transaksi yang memuat zakat diberi label **STRUK RENCANA ZAKAT**; transaksi non-zakat memakai label rencana pembayaran/donasi yang sesuai. Keduanya bukan bukti pembayaran resmi. Bukti penerimaan hanya dapat diterbitkan setelah proses penerimaan dan verifikasi Amil yang berlaku.

Pada thermal, rincian panjang dapat membungkus ke baris berikutnya tanpa menghilangkan nilai atau satuan. Pratinjau layar dibatasi ke lebar 74 mm dan dipusatkan pada jendela khusus, agar tidak tampak seperti potongan kecil di kiri halaman A4. Aturan halaman cetak diletakkan pada stylesheet di bagian `<head>` (bukan di dalam `<body>`) dan memakai `size: auto`, sehingga ukuran kertas mengikuti media yang dipilih pada driver. CSS tidak dapat menyatakan lebar roll 80 mm dengan tinggi otomatis melalui campuran `80mm auto`; satu nilai `80mm` justru membentuk halaman persegi. Saat mencetak, pilih printer thermal, ukuran kertas/roll 80 mm, skala 100% atau Actual size, dan nonaktifkan header/footer browser bila tersedia. Cetak thermal dijalankan melalui dialog cetak browser dengan CSS yang meniru tata letak POS/ESC-POS; prototype belum mengirim byte/perintah ESC/POS langsung, sehingga pilihan kertas 80 mm, densitas, pemotongan kertas, dan dukungan QR tetap mengikuti driver printer yang digunakan. Jika driver hanya menyediakan A4/Letter, ukuran media perlu ditambahkan pada preferensi printer terlebih dahulu; bila tidak, browser dapat tetap menampilkan area kosong atau mengecilkan struk.

### Penolakan transaksi Pending oleh Operator/Amil

Untuk mengatasi salah input atau ketidaksesuaian sebelum pembayaran disahkan, halaman **Penerimaan & Verifikasi** menyediakan tindakan **Tolak transaksi** pada transaksi yang memenuhi syarat. Operator hanya dapat menolak transaksi `pending` yang dicatat oleh akunnya sendiri. Amil dapat menolak transaksi Pending yang terlihat pada daftar miliknya atau yang ditemukan dari kanal lain melalui scan QR/nomor seri. Petugas wajib mengisi alasan penolakan dan mencentang konfirmasi sebelum menyimpan keputusan.

Penolakan mengubah status menjadi `ditolak`; record transaksi tidak dihapus. Sistem mencatat `rejectedAt`, `rejectedBy`, `rejectedByRole`, dan `rejectionReason`, menambahkan jejak audit, antrean sinkronisasi, serta notifikasi lokal kepada pembayar. QR transaksi lama langsung tidak berlaku, status pada struk/Portal Publik ditampilkan sebagai **Ditolak petugas**, dan struk menjadi arsip tanpa QR aktif. Transaksi berstatus `ditolak` dikecualikan dari agregat penerimaan, grafik, serta laporan, dan diperlakukan sebagai tidak aktif oleh pembatasan satu transaksi aktif per identitas/periode. Karena itu, petugas dapat membuat transaksi pengganti untuk Muzakki yang sama setelah data diperbaiki.

Penolakan hanya tersedia sebelum transaksi disahkan Amil dan sebelum transaksi dikaitkan ke shift atau berita acara setoran. Transaksi `paid`, `disetor`, `kas_diterima`, atau `terverifikasi`, serta Pending yang sudah memiliki penanda pengesahan/shift/setoran, tidak dapat ditolak melalui tombol ini. Untuk transaksi yang sudah diproses, gunakan mekanisme **Koreksi Terkendali** yang tetap mempertahankan transaksi sumber. Penolakan bukan penghapusan data dan tidak membatalkan/mengubah transaksi lain.

## 8. Tombol konfirmasi transaksi

Kalkulator bersama mempertahankan tombol default **Konfirmasi Zakat** agar Layanan Mandiri dan Formulir Publik tidak berubah. Pada Input Transaksi Konter, saat person Mustahik terverifikasi dipilih, label tombol berubah menjadi **Konfirmasi Pembayaran** karena pilihan zakat tidak tersedia. Keterangan di bawah tombol tetap menjelaskan bahwa tindakan hanya mencatat rencana transaksi dan menerbitkan QR. Tombol ini tidak mengesahkan pembayaran: transaksi tetap berstatus `pending` sampai Amil menerima, memeriksa, dan mengesahkannya.

## 9. Aturan transaksi dan batas prototype

- Satu transaksi gabungan memiliki satu serial dan satu QR; setiap rincian kategori/media berada di array `lines`.
- Satu orang dibatasi satu transaksi aktif per Lembaga/periode sesuai aturan prototype yang sedang berlaku. Beberapa kategori pembayaran digabung sebagai baris dalam transaksi yang sama, bukan dibuatkan transaksi aktif terpisah.
- Operator hanya mencatat rencana transaksi; Amil memeriksa QR, akad, uang/beras yang diterima, lalu mengesahkan sesuai alur.
- Formulir Publik membutuhkan verifikasi satu kanal pilihan: OTP email melalui pop-up pesan sementara atau WhatsApp Reverse OTP user-initiated melalui kanal pesan simulasi. Kode Reverse OTP ditampilkan di halaman dan dikirim pengguna dari chat; simulasi tidak mengirim pesan sungguhan dan bukan bukti kepemilikan kontak produksi. SMS tidak didukung.
- Penyimpanan memakai `localStorage`, sehingga transaksi publik tidak muncul otomatis pada HP warga lain atau perangkat petugas yang berbeda.
- Tidak ada backend, database server, penguncian transaksi atomik, maupun otorisasi server. Manipulasi browser masih mungkin.

## 10. Kebutuhan sebelum produksi

1. **Sumber data bersama:** API dan database relasional untuk Lembaga, periode, identitas, membership, transaksi induk, dan rincian transaksi.
2. **Isolasi Lembaga:** setiap request menentukan Lembaga dari sesi/tautan tervalidasi di server; jangan mempercayai `tenantId` dari payload browser.
3. **Validasi server:** schema, jumlah baris maksimal, jenis/media yang diizinkan, tarif, kuantitas, status domisili, relasi Master Wilayah, nominal, serta formula dihitung ulang di server.
4. **Idempotensi dan anti-duplikasi:** idempotency key, unique/partial index, transaksi database atomik, dan penguncian saat dua kanal mengirim bersamaan.
5. **State machine:** server menentukan transisi Pending, diproses, Paid, setoran, batal, dan kedaluwarsa; QR harus ditandatangani atau opaque token yang diperiksa server.
6. **Verifikasi kontak produksi:** provider email dan GOWA WhatsApp API Gateway melalui backend. Reverse OTP harus dibuat dan divalidasi server-side, disimpan dalam bentuk terlindungi/hash, terikat ke challenge/purpose/destination/tenant, memiliki TTL, batas percobaan dan invalidasi sekali pakai. Webhook inbound memverifikasi signature/replay serta sender JID/nomor dari metadata provider; jangan percaya nomor dari body pesan. Terapkan rate limit, anti-enumeration, cooldown, audit, dan prosedur kontak bersama. SMS bukan kanal verifikasi pada tahap ini.
7. **Pembayaran multi-rincian:** keputusan stakeholder tentang tujuh kombinasi unik, larangan duplikasi, larangan kurang bayar atas kewajiban positif, dan pengalihan seluruh kelebihan ke Infak/Sedekah telah dicatat pada `KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md`. Sebelum produksi, tata buku per kategori/media, proses pengembalian, settlement parsial, dan apakah seluruh rincian harus diselesaikan sekaligus tetap harus dirancang serta disetujui.
8. **Bukti dan audit:** renderer server mengambil snapshot transaksi immutable; kuitansi resmi berbeda dari struk rencana. Audit append-only merekam perubahan setiap rincian.
9. **Privasi dan keamanan:** minimisasi data, pemberitahuan privasi, retensi/penghapusan, enkripsi TLS dan at-rest, RBAC server-side, MFA Admin, CSP, monitoring, backup dan pemulihan.
10. **Pengujian pra-rilis:** uji integrasi dan concurrency untuk input lintas kanal, perubahan tarif, transaksi ganda, pembatalan vs verifikasi yang bersamaan, QR lintas Lembaga, dan ekspor/cetak struk.

Untuk Portal Publik, rujuk juga `docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md` yang berisi checklist keamanan terperinci.

## 11. Pencarian Muzakki, kartu QR per Lembaga, dan simulasi pengiriman — 1 Desember 2026

### Pencarian identitas pada Input Transaksi Konter

Pilihan **Identitas terdaftar (opsional)** dan **Input data baru** tetap dipertahankan; identitas terdaftar mencakup Muzakki dan Mustahik yang sudah tercatat di Lembaga. Di samping pilihan tersebut, form konter menyediakan pencarian langsung dengan kunci nama, nomor HP, email, ID person, atau kode kartu. Hasil Mustahik terverifikasi diberi label Mustahik dan otomatis memakai pembatasan kategori pembayaran non-zakat. Daftar hasil hanya berasal dari `persons` pada tenant aktif. Pemilihan hasil mengisi identitas ke form; Operator/Amil harus tetap mencocokkan nama dan kontak sebelum menyimpan transaksi.

Input konter juga menerima QR kartu melalui kamera perangkat, unggah gambar PNG/JPG/WebP/AVIF, atau token QR yang ditempel secara manual. Gambar dibaca lokal di browser dengan batas ukuran dan resolusi frontend; hasilnya tetap melewati validasi tenant/person/kode kartu yang sama. QR diverifikasi menggunakan kombinasi tenant, person, dan kode kartu. Token kartu dari Lembaga lain, kartu tidak aktif, atau data yang tidak cocok ditolak. QR kartu berbeda dari QR transaksi: yang pertama mengidentifikasi membership Muzakki, sedangkan QR transaksi mengidentifikasi rencana pembayaran Pending.

### Identitas kontak dan batas keunikan

Nomor HP dinormalisasi menjadi format digit Indonesia untuk pemeriksaan duplikasi dan email dibandingkan tanpa membedakan huruf besar/kecil. Pada input konter—baik Input data baru maupun identitas pada transaksi—nomor HP/WhatsApp dan email sama-sama opsional; warga walk-in boleh tidak memiliki/mengingat kontak. Tidak ada OTP pada jalur konter; petugas mengonfirmasi identitas serta perubahan kontak secara langsung dan tatap muka dengan warga yang hadir. Bila salah satu atau keduanya diisi, setiap nilai wajib lolos validasi format dan harus unik terhadap person lain dalam **Lembaga yang sama**. Nomor HP hanya menerima digit beserta pemisah yang wajar (opsional tanda `+` di awal), bukan huruf. Jika kontak sudah digunakan, pendaftaran atau pembaruan ditolak dan petugas harus memeriksa apakah warga sudah memiliki data. Sistem tidak otomatis menggabungkan person lama atau mengklaim data walk-in berdasarkan kontak saja.

Saat Operator/Amil mengirim transaksi untuk **Muzakki terdaftar**, sistem membandingkan data identitas yang akan disimpan dengan data person saat ini (nama, HP, email, alamat, domisili/wilayah, serta tanggungan keluarga). Bila ada perubahan, konfirmasi tambahan ditampilkan sebelum penyimpanan. Persetujuan membolehkan perubahan identitas dan transaksi diproses; pembatalan menghentikan submit tanpa menyimpan perubahan identitas maupun transaksi. Gerbang konfirmasi ini hanya berlaku pada input konter, bukan pada pembaruan profil mandiri atau formulir publik. Karena warga hadir langsung, petugas dapat mencocokkan perubahan dengan yang bersangkutan; konfirmasi UI bukan verifikasi identitas/OTP dan tidak menandai kontak sebagai terverifikasi.

Keunikan tersebut bersifat tenant-scoped. Satu akun global Muzakki dapat mendaftar pada lebih dari satu Lembaga; tiap membership memiliki person, kartu, kode, dan QR terpisah. Kontak yang sama antar-Lembaga tidak dianggap duplikasi lintas tenant pada prototype. Perlu dibedakan: **input tanggungan keluarga (nama+hubungan atau jumlah saja) telah menjadi keputusan stakeholder pada 3 Desember 2026**, sedangkan kebijakan keluarga yang berbagi satu nomor HP/email, wali, dan kontak alternatif masih memerlukan kajian serta persetujuan sebelum produksi. Keputusan input tanggungan tidak mengubah aturan keunikan kontak person.

### Penerbitan dan pemakaian kartu digital

Kartu diterbitkan satu kali saat identitas baru tercatat sebagai anggota Lembaga melalui salah satu jalur berikut:

1. Operator/Amil membuat person baru pada Input Transaksi Konter atau Admin/Operator/Amil menambahkan person melalui Data Muzakki.
2. Warga mengisi Formulir Publik dan menyelesaikan OTP; person dan kartu dibuat setelah OTP berhasil, sebelum rencana transaksi dibuat.
3. Akun Muzakki mandiri menyelesaikan persetujuan dan memilih Gabung Lembaga. Akun global yang belum bergabung tidak memiliki kartu lembaga.

Admin lembaga dapat membuka kartu dari Data Muzakki dan menerbitkan kartu untuk record legacy yang belum memilikinya. Muzakki mandiri dapat membuka kartu dari Layanan Mandiri pada membership lembaga aktif. Kartu dapat diunduh sebagai PNG dan dicetak/disimpan sebagai PDF melalui dialog cetak browser. Setiap file memuat QR yang sama dengan token `SIZISNUR|MUZAKKI|tenantId|personId|cardCode`; token bukan QR transaksi dan hanya diterima pada tenant yang sama.

### Simulasi pesan otomatis

Ketika kartu pertama kali dibuat dan person mempunyai kontak, pusat notifikasi otomatis membuat job lokal Email dan/atau WhatsApp sesuai persetujuan transaksional yang tercatat. Preview job menampilkan isi pesan dan lampiran kartu sebagai gambar dengan QR. Tombol PNG dan Cetak / Simpan PDF tetap tersedia pada modal kartu. Job ini belum mengirim file atau pesan ke perangkat penerima karena worker/provider produksi belum tersedia.

Tidak ada provider, email, WhatsApp, transport attachment, atau pesan yang benar-benar dikirim pada Repo ini. Pusat notifikasi event-driven sekarang membuat job lokal per kanal; status awal antrean bukan tanda delivery. Gambar kartu yang disimpan pada job adalah markup pratinjau lokal, bukan bukti lampiran telah dikirim ke perangkat penerima.

### Batas keamanan dan keputusan yang perlu disahkan

Token saat ini memuat ID tenant/person dan kode kartu yang dapat dibaca setelah QR didekode. Pada produksi, gunakan token opaque atau signed yang dibuat server, masa berlaku/rotasi dan pencabutan kartu, validasi server-side, rate limit, log pemindaian, serta prosedur kartu hilang/pergantian kontak. Stakeholder masih perlu menyepakati apakah satu orang dapat memakai kontak keluarga bersama melalui verifikasi wali/alternatif, siapa yang berwenang mencetak ulang atau menonaktifkan kartu, masa berlaku, persetujuan pemrosesan, retensi, serta kanal notifikasi yang disetujui. Keputusan tanggungan keluarga opsional dan sinkronisasi jiwa Fitrah telah ditetapkan terpisah; rinciannya ada pada `docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md`.

## 12. Tanggungan keluarga pada identitas Muzakki — keputusan stakeholder 3 Desember 2026

### Cakupan input identitas

Form identitas yang membuat atau memperbarui person Muzakki pada Data Muzakki/registrasi konter, Input Transaksi Konter, dan Formulir Publik menyediakan panel **Tanggungan keluarga (opsional)**. Pilihan metode:

- **Isi nama lengkap dan hubungan anggota:** setiap anggota memiliki nama lengkap dan hubungan keluarga. Jumlah tanggungan dihitung dari anggota yang valid.
- **Isi jumlah saja (privasi nama keluarga):** hanya bilangan tanggungan yang disimpan. Aplikasi tidak meminta atau menyimpan nama anggota dari panel ini.
- **Tidak diisi:** atribut tanggungan tidak ditambahkan untuk identitas baru. Jika belum ada data tanggungan tersimpan, form transaksi Fitrah memakai default satu jiwa.

Data disimpan pada `persons[].familyDependents` per Lembaga. Contoh struktur:

```js
// Mode bernama
{ mode: 'named', count: 2, members: [
  { name: 'Nama Anggota A', relationship: 'Pasangan' },
  { name: 'Nama Anggota B', relationship: 'Anak' },
] }

// Mode jumlah privat
{ mode: 'count', count: 4, members: [] }
```

Maksimum jumlah pada prototype adalah 1.000. Mode bernama menolak baris yang hanya berisi nama atau hanya hubungan; mode jumlah menerima bilangan bulat 1–1.000.

### Perilaku setiap kanal

| Kanal | Perilaku |
|---|---|
| Data Muzakki / registrasi konter | Admin/Operator/Amil dapat mencatat identitas baru beserta tanggungan opsional. Ringkasan jumlah/nama tampil sebagai kolom Tanggungan keluarga pada direktori. |
| Input Transaksi Konter | Person terdaftar dapat dicari atau dipilih melalui QR; sistem memuat tanggungan person ke panel. Identitas baru dapat dibuat beserta tanggungan dalam form transaksi yang sama. |
| Formulir Publik | Panel tersedia pada langkah identitas. Nilai input dipertahankan melewati OTP demo dan dipakai saat kalkulator transaksi dibuka. Bila person sudah menyimpan tanggungan, data person menjadi fallback saat form tidak mengirim nilai baru. |
| Akun Muzakki mandiri | Registrasi akun global tetap tidak menampilkan panel ini. Data keluarga dikelola pada Layanan Mandiri → Data keluarga tanggungan; daftar akun tersebut dicerminkan ke person seluruh membership yang dimiliki akun. Form transaksi mandiri mengambil jumlah keluarga dari menu ini. |

### Sinkronisasi jumlah jiwa Fitrah

Jumlah tanggungan menjadi target total jiwa seluruh baris **Zakat Fitrah** dalam satu transaksi. Contoh: apabila identitas menyimpan 4 tanggungan dan transaksi terdiri atas Fitrah uang + Fitrah beras, jumlah jiwa kedua baris jika dijumlahkan harus tepat 4, bukan masing-masing 4. Sistem menyelaraskan nilai lintas media sebelum kalkulator menyimpan transaksi. Jumlah rincian Fitrah tidak boleh melebihi jumlah target jiwa; bila melebihi, submit ditolak dan pengguna harus menggabungkan/mengurangi rincian. Media uang dan beras tetap dihitung serta dicatat terpisah sesuai struktur transaksi bersama. Kategori selain Fitrah tidak memakai jumlah tanggungan.

Untuk identitas baru yang tidak mengisi tanggungan dan person terdaftar yang belum mempunyai atribut tersebut, default transaksi adalah satu jiwa. Default ini hanya nilai awal transaksi; bukan pembuatan anggota keluarga sintetis. Akun mandiri memakai jumlah baris pada Data keluarga tanggungan sebagai jumlah awal transaksi.

### Referensi dan batasan

Kebijakan fungsional telah disahkan stakeholder; bukan pertanyaan terbuka lagi. Privasi, persetujuan, hak koreksi/penghapusan, akses petugas, retensi, enkripsi dan validasi server tetap harus diselesaikan sebelum produksi. Seluruh data prototype berada di browser; jangan mengisi identitas keluarga yang sebenarnya. Lihat [`docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md`](/docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md) untuk keputusan lengkap dan jejak test.
