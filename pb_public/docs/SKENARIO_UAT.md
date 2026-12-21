# Skenario UAT Manual SiZisNur V5 — Revisi 7 Actor

Semua data pada prototype adalah data demo lokal. Jangan memakai identitas warga, kontak, NIK, uang, atau beras aktual. UAT ini menguji rancangan alur, bukan penerimaan operasional atau kepatuhan produksi.

## Persiapan

1. Jalankan `index.html` melalui server lokal untuk menguji PWA, kamera, dan unggah gambar QR. Kamera memerlukan izin perangkat dan secure context; pembacaan gambar juga memerlukan `BarcodeDetector`.
2. Pilih **Masuk / Coba Demo**, lalu masuk sesuai role.
3. Dataset awal adalah **Dataset Masjid An-Nur** (satu lembaga dengan acuan workbook). Untuk mengulang skenario ini, login sebagai **Admin SiZisNur** lalu buka **Pengaturan Prototype → Kembali ke data default An-Nur**. Untuk uji multi-tenant pilih **Dataset Multi-Lembaga**; untuk uji satu lembaga pilih **Dataset Masjid An-Nur**. Ekspor cadangan terlebih dahulu bila perubahan sebelumnya masih diperlukan.
4. Sebelum skenario transaksi mandiri, login sebagai Admin Lembaga dan periksa konfigurasi tarif serta riwayat pada menu **Tarif & Konfigurasi Perhitungan**. Jalankan skenario UAT tarif di bawah hanya pada dataset/lembaga uji; jangan mengubah data yang sedang dipakai untuk demonstrasi lain.
5. Catat hasil, browser, perangkat, tanggal, dan temuan yang memerlukan keputusan stakeholder.

## UAT mode pemeliharaan platform

1. Login sebagai **Admin SiZisNur** root, buka **Pengaturan Sistem**, lalu pastikan pengaturan **Mode pemeliharaan** dan **Pesan pemeliharaan** hanya tersedia pada konsol root.
2. Aktifkan mode pemeliharaan dan simpan pesan uji yang mudah dikenali. Pastikan Audit Platform mencatat pembaruan pengaturan global.
3. Buka landing page dan halaman publik. Pastikan keduanya tetap tampil normal saat mode pemeliharaan aktif. Login kembali ke konsol root dan pastikan root tetap dapat mengelola pengaturan serta menonaktifkan mode.
4. Login sebagai Admin Lembaga atau role Panitia lain pada lembaga aktif. Pastikan halaman operasional diarahkan ke tampilan **Pemeliharaan Layanan** pada route SPA `/app/pemeliharaan`, pesan root tampil, dan tombol **Periksa kembali** serta **Keluar dari akun** tersedia.
5. Login sebagai Muzakki yang sudah memiliki membership. Pastikan tenant aktif dari membership/session menjadi konteks halaman pemeliharaan, walaupun akun Muzakki tidak menyimpan `tenantId` global. Ulangi dengan akun Muzakki yang belum terhubung ke lembaga; akun tersebut tidak boleh dikunci hanya karena mode global aktif.
6. Dari sesi tenant, buka landing page lalu kembali ke route operasional. Pastikan landing page tetap normal dan halaman operasional kembali diarahkan ke maintenance.
7. Nonaktifkan mode melalui Admin SiZisNur root, lalu muat ulang sesi Panitia dan Muzakki. Pastikan masing-masing kembali ke halaman awal sesuai role.
8. Tangguhkan satu lembaga tanpa mengaktifkan maintenance. Pastikan layar blokir status lembaga tetap berbeda dan tidak tertukar dengan halaman pemeliharaan global.
9. Pastikan pengaktifan/penonaktifan maintenance tidak menghapus, mengubah, atau mereset transaksi, periode, membership, maupun data operasional lainnya.

## UAT tarif, parameter, riwayat, dan replikasi kebijakan

1. Login sebagai Admin Lembaga pada dataset uji, lalu buka **Tarif & Konfigurasi Perhitungan**. Pastikan seluruh input disabled/read-only, tombol simpan tidak tampil, serta tombol **Riwayat** berada di kanan atas sejajar dengan header halaman.
2. Buka **Riwayat**. Pastikan versi aktif ditandai, snapshot awal pada database lama dijelaskan sebagai nilai saat fitur riwayat pertama dibuka (bukan rekonstruksi kebijakan lebih lama), riwayat hanya menampilkan versi lembaga aktif, dan setiap item dapat dibuka melalui **Lihat detail**. Periksa semua tarif, nisab, kadar, bobot, ambang skor, Sumber/keputusan aturan, SK wilayah, waktu, dan pelaku penerapan.
3. Kembali ke halaman konfigurasi dan tekan **Ubah**. Pastikan input dapat diedit dan ada keterangan bahwa nilai masih berupa rancangan. Ubah satu tarif pada dataset uji, lalu tekan **Batalkan perubahan**; pastikan tarif aktif dan riwayat tidak berubah.
4. Tekan **Ubah** lagi, lakukan perubahan uji, isi Sumber/keputusan aturan dan SK wilayah terbaru, lalu tekan **Simpan tarif dan parameter lembaga**. Pastikan modal menampilkan tiap nilai lama dan nilai baru secara berdampingan.
5. Pada modal, pilih **Kembali mengubah**. Pastikan belum ada penerapan. Ulangi penyimpanan dan kali ini pilih **Konfirmasi & terapkan tarif**. Pastikan versi baru menjadi aktif, form kembali read-only, audit mencatat penerapan, dan riwayat lama tetap tersedia.
6. Pastikan transaksi, rincian transaksi, setoran, persetujuan alokasi, dan laporan historis tidak dihitung ulang atau berubah akibat tarif baru. Buat simulasi perhitungan baru untuk memastikan acuan baru dipakai pada transaksi/perhitungan berikutnya.
7. Dari **Riwayat**, buka detail versi sebelumnya lalu pilih **Replikasi versi ini**. Pastikan nilai hanya dimuat ke form rancangan dan belum mengubah versi aktif. Coba simpan tanpa memperbarui kedua keterangan; sistem harus menolak.
8. Perbarui **Sumber/keputusan aturan** dan **SK wilayah terbaru** dengan keterangan kebijakan baru, simpan, lalu periksa modal konfirmasi. Setelah dikonfirmasi, pastikan terbentuk versi baru bertipe replikasi, `basedOnHistoryId` menunjuk versi sumber, dan semua versi terdahulu tetap ada tanpa ditimpa.
9. Pada **Dataset Multi-Lembaga**, ulangi pemeriksaan pada dua lembaga. Pastikan tarif aktif, rancangan edit, riwayat, dan replikasi tidak bocor atau diterapkan ke lembaga lain.

## A. Filter direktori Muzakki dan calon/penerima Mustahik

1. Masuk sebagai Admin Lembaga pada Dataset Masjid An-Nur. Buka **Daftar Muzakki** dan pastikan tersedia pencarian serta filter Domisili, RW, dan RT.
2. Pilih **Warga daerah**. Pastikan hanya identitas yang memiliki relasi Daerah/RW/RT valid pada Master Wilayah An-Nur yang muncul. Pilih salah satu RW, lalu RT; pastikan hasil hanya berasal dari RT terpilih.
3. Pilih **Non-daerah**. Pastikan RW/RT dinonaktifkan dan hasil hanya menampilkan identitas Non-daerah. Reset filter dan pastikan seluruh data lembaga aktif kembali ditampilkan.
4. Buka **Mustahik, Survei & Kelayakan → Daftar calon / penerima Mustahik**. Ulangi filter Warga daerah/Non-daerah, RW, dan RT.
5. Pilih masing-masing opsi asnaf dan status verifikasi (Calon/belum diverifikasi, Terverifikasi, atau Ditolak bila tersedia). Pastikan hasil memenuhi seluruh filter secara bersamaan. Uji pencarian nama/No. HP/ID dan reset filter.
6. Pilih Dataset Multi-Lembaga dan ulangi pada An-Nur serta Al-Hikmah. Pastikan pilihan RW/RT, daftar, dan state filter tidak bocor antar-Lembaga. Uji hasil dengan lebih dari 10 data untuk memastikan paginasi mengikuti hasil filter.
7. Pastikan seluruh aksi di atas hanya mengubah tampilan daftar. Skor, asnaf, status verifikasi, data identitas/membership, transaksi, alokasi, dan penyaluran harus tetap sama.

## A1. Survei Mustahik, prioritas skor, sinkronisasi wilayah, dan Detail

1. Login sebagai Admin Lembaga, buka **Mustahik & Kelayakan → Tambah survei mustahik**. Pastikan **ID Pendaftaran** muncul sebagai field read-only, dibuat otomatis ketika survei disimpan, dan tidak dapat diubah manual. Enam digit awal memakai format tanggal lokal **DDMMYY**, diikuti nomor urut empat digit yang bertambah per lembaga dan tanggal (contoh `0712260001`). Form tidak menyediakan input terpisah untuk Status domisili, RW, atau RT.
2. Pilih wilayah pada **Wilayah penilaian (kolom H)**. Pastikan Status domisili, RW, dan RT langsung mengikuti pilihan H dan tampil sebagai nilai baca-saja. Uji pilihan Non-[Daerah], Daerah/RW/RT, dan Kosong; nilai skornya masing-masing harus 50, 100, dan 0.
3. Pilih kategori penghasilan **2-3 JUTA**, isi nominal **Rp4.000.000**, lalu simpan. Sistem harus menolak dan menjelaskan rentang yang benar. Ubah nominal menjadi Rp2.500.000 dan pastikan dapat disimpan. Uji juga kategori 4–5 JUTA dengan nominal Rp4.000.000 serta >5 JUTA dengan nominal Rp5.000.001.
4. Buat kombinasi faktor dengan skor di atas 360 dan pilih salah satu Jalur Asnaf lain (Q). Pastikan Jalur F/M dan Final status tetap **FAKIR**. Ulangi dengan skor 241–360; Final status harus **MISKIN** walaupun Q terisi.
5. Buat kombinasi faktor dengan skor 1–240 dan pilih Q, misalnya MUALAF atau GHARIMIN. Pastikan Final status mengikuti Q. Jika Q tidak dipilih, Final status adalah **CUKUP LAYAK**. Jika total skor 0, Final status tetap kosong dan Q tidak mengubahnya.
6. Simpan data, kembali ke daftar, lalu tekan **Detail**. Pastikan seluruh nilai tampil baca-saja dan tidak ada input edit. Tekan **Edit survei**, lalu uji **Kembali ke detail**; data harus tetap sama. Buka lagi Edit survei dan pilih **Lanjut edit survei**.
7. Ubah satu nilai dan tekan simpan. Batalkan konfirmasi penyimpanan; data lama harus tetap utuh. Ulangi dan setujui konfirmasi; perubahan harus tersimpan, skor/asnaf dihitung ulang, daftar dan Detail menampilkan nilai terbaru, serta audit mencatat perubahan.
8. Periksa kolom H, Status domisili, RW, dan RT setelah penyimpanan. Pastikan tabel, detail, rekap wilayah, dan ekspor Mustahik menggunakan wilayah yang sama. Untuk data H legacy yang tidak dapat dipetakan otomatis, sistem harus meminta pemilihan ulang dan tidak menebak wilayah.

## B. Registrasi dan transaksi mandiri Muzakki

1. Dari halaman masuk, buka pendaftaran akun Muzakki.
2. Isi data akun: nama lengkap, alamat lengkap, dan minimal salah satu kontak aktif (email atau nomor WhatsApp). Uji email-only, WhatsApp-only, lalu keduanya terisi. Bila keduanya tersedia, pastikan modal pilihan tampil sebelum challenge dibuat dan hanya kanal terpilih yang membuat challenge; form tidak meminta pilihan lembaga, Daerah, RW/RT, atau persetujuan lembaga.
3. Setelah akun berhasil dibuat, pastikan akun masuk ke area pribadi dengan status **Belum terhubung** dan belum memiliki person, kartu Muzakki, atau membership lembaga.
4. Dari dalam akun, buka **Pilih lembaga** / **Gabung lembaga lain**, pilih lembaga aktif, lalu lengkapi status domisili, RW/RT bila warga daerah, alamat untuk lembaga tersebut, serta persetujuan penggunaan data pada lembaga yang dipilih.
5. Pastikan membership dan kartu Muzakki baru dibuat setelah lembaga dipilih. Pastikan pencocokan nomor HP/email tidak otomatis mengklaim transaksi walk-in yang belum diverifikasi.
6. Setelah lembaga terhubung, tambahkan anggota keluarga dari Layanan Mandiri → Data keluarga tanggungan dan simpan. Menu ini tetap menjadi sumber data keluarga akun mandiri.
7. Buka kalkulator zakat dan uji Fitrah, Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Cocokkan satuan uang `Rp` dan beras `kg`, nisab/haul maal, mode bulanan/tahunan profesi, serta tarif lembaga yang telah ditetapkan Admin.
8. Untuk kafarat sumpah, pastikan biaya makan 10 orang dihitung dengan tarif lembaga. Untuk kafarat bertahap, pastikan 60 orang tidak dihitung sebelum opsi ketidakmampuan tahapan sebelumnya dikonfirmasi.
9. Buat rencana transaksi fitrah dan pastikan jumlah awal menggunakan jumlah anggota keluarga serta tarif lembaga. Tidak boleh ada panel tanggungan kedua pada registrasi akun global atau form rencana transaksi mandiri.
10. Ubah pembayaran agar melebihi kewajiban. Tanpa mencentang persetujuan pengalihan, tekan **Konfirmasi Zakat**; dialog **Konfirmasi pengalihan kelebihan** harus menampilkan kategori dan nilai selisih. Pilih **Kembali periksa formulir** dan pastikan transaksi belum tersimpan. Ulangi, pilih **Ya, alihkan kelebihan menjadi Infak/Sedekah**, lalu pastikan nilai kewajiban tercatat pada kategori asal dan selisih dialihkan ke Infak/Sedekah pada media yang sama.
11. Uji pembayaran sama dengan kewajiban: submit harus diterima tanpa pengalihan. Uji nominal di bawah kewajiban Fitrah, Maal yang memenuhi nisab/haul, Profesi yang memenuhi nisab, Fidyah, dan Kafarat yang menghasilkan kewajiban: seluruhnya harus ditolak sebelum record transaksi dibuat. Uji kelebihan Fidyah/Kafarat: selisih wajib dialihkan ke Infak/Sedekah seperti kategori lain yang memiliki kewajiban positif.
12. Buat satu draft yang memuat tujuh kombinasi berbeda: Fitrah uang, Fitrah beras, Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Pastikan tombol tambah berhenti setelah ketujuh kombinasi tersedia; pilihan yang sudah dipakai dinonaktifkan pada baris lain. Coba ubah baris agar menghasilkan duplikasi dan pastikan kombinasi tidak dapat dipilih atau payload ditolak mesin transaksi. Hapus satu baris, lalu pastikan kombinasi tersebut tersedia kembali untuk ditambahkan.
13. Uji dua rincian Fitrah pada tanggungan dua jiwa: uang dan beras harus berbagi total dua jiwa. Pastikan satu baris Fitrah mengambil seluruh jumlah saat hanya ada satu media, dan saat dua media dipakai sistem membagi jumlah secara sinkron. Coba menambahkan rincian media Fitrah ketiga atau mengirim total jiwa melebihi tanggungan; submit harus ditolak.
14. Pastikan status transaksi `Pending`, QR tampil, tenggat verifikasi tercantum jelas sebagai maksimal 2 jam sejak transaksi dibuat, dan instruksi meminta Muzakki segera menunjukkan QR ke meja Amil.
15. Pastikan tenggat pada ringkasan, notifikasi, struk digital, dan struk thermal sama dengan waktu pembuatan + 2 jam. Penutupan periode harus mengakhiri transaksi lebih dahulu jika terjadi sebelum tenggat.
16. Uji data Pending dengan waktu pembuatan lebih dari 2 jam sebelumnya: QR harus berstatus kedaluwarsa, tidak menampilkan QR aktif, dan tidak dapat disahkan Amil meskipun token dimasukkan manual.
17. Impor backup lama yang masih memakai waktu 24 jam; pastikan tenggat dinormalisasi dari waktu pembuatan asli menjadi 2 jam, bukan dihitung ulang dari waktu impor.
18. Unduh PNG, cetak atau simpan PDF dari dialog browser, lalu uji layout thermal 80 mm.
19. Coba membuat transaksi kedua pada lembaga dan periode yang sama. Sistem harus menolak selama transaksi pertama masih aktif.
20. Hubungkan akun ke lembaga lain, pindah lembaga, lalu pastikan transaksi/QR lembaga pertama tidak dapat diverifikasi pada lembaga kedua.
21. Pada Portal Publik, unggah gambar QR transaksi untuk memverifikasi status; pastikan hasil identik dengan scan kamera/input manual, dan QR salah atau gambar tanpa QR tetap ditolak.
22. Buat transaksi pada lembaga kedua dan pastikan akun masih dibatasi satu transaksi aktif untuk lembaga dan periodenya masing-masing.

## C. Jalur Operator dan verifikasi Amil

1. Masuk sebagai Operator.
2. Buka transaksi dan pilih input konter.
3. Isi Muzakki walk-in, daerah, RT bila VPA, kategori, media, jumlah jiwa dan nominal.
4. Pastikan pratinjau otomatis muncul pada form transaksi dan nominal fitrah berubah mengikuti tarif ketika media atau jumlah jiwa diubah. Uji pula Maal, Profesi, Fidyah, dan Kafarat.
5. Ulangi pengujian kelebihan pembayaran dan dialog konfirmasi pada jalur Operator; Amil harus menggunakan alur form kalkulator yang sama.
6. Simpan dan pastikan status transaksi `Pending` serta QR/struk tersedia.
7. Sebelum transaksi diverifikasi Amil, buka daftar transaksi Operator dan tekan **Tolak transaksi** pada transaksi yang salah input. Pastikan modal meminta alasan wajib dan konfirmasi eksplisit. Simpan penolakan.
8. Pastikan status berubah menjadi `ditolak`, QR lama tidak berlaku, Portal Publik menunjukkan **Ditolak petugas**, struk menjadi arsip tanpa QR aktif, dan alasan penolakan tercatat. Periksa jejak audit, notifikasi lokal pembayar, serta antrean sinkronisasi.
9. Pastikan transaksi ditolak tidak masuk total penerimaan, grafik, laporan, atau saldo transaksi aktif. Record lama tetap tersimpan dan tetap dapat ditelusuri.
10. Buat transaksi pengganti untuk Muzakki yang sama dari konter dengan rincian yang sudah diperbaiki. Sistem harus mengizinkan transaksi baru karena transaksi sebelumnya berstatus `ditolak` dan tidak lagi dihitung sebagai transaksi aktif.
11. Pastikan Operator tidak memiliki tombol verifikasi, penerimaan kas atau akses shift. Uji juga bahwa Operator tidak dapat menolak transaksi milik Operator lain.
12. Uji batas penolakan: transaksi `Paid`, transaksi Pending yang sudah terkait shift, dan transaksi yang sudah tertaut ke berita acara setoran tidak boleh menampilkan/menjalankan aksi penolakan. Transaksi Pending yang sudah melewati batas dua jam tetap kedaluwarsa melalui aturan TTL, bukan diubah menjadi `ditolak`.
13. Masuk sebagai Amil. Buka shift.
14. Scan QR Operator atau Muzakki mandiri melalui kamera dan unggah gambar QR. Pastikan kedua jalur menghasilkan pemeriksaan yang sama: identitas Muzakki, lembaga, nilai, rincian jenis zakat dan identitas Amil terlihat.
15. Bila ada ketidaksesuaian pada transaksi Pending dari kanal lain, cari dengan QR/nomor seri lalu gunakan **Tolak transaksi**. Pastikan Amil dapat menolak transaksi lintas sumber yang belum disahkan, alasan tersimpan, dan transaksi muncul dalam cakupan histori Amil yang menolaknya.
16. Coba sahkan transaksi tanpa menandai penerimaan fisik atau akad. Sistem harus menolak. Untuk transaksi yang benar, konfirmasi penerimaan uang/beras dan akad, sahkan transaksi, lalu pastikan bukti penerimaan zakat muncul.
17. Tutup shift dan pastikan ringkasan jumlah transaksi, uang, dan beras tersimpan. Coba scan ulang QR yang telah dibayar; sistem tidak boleh memproses ulang.

## D. Serah terima dan rekonsiliasi Bendahara

1. Masuk sebagai Bendahara sebelum shift Amil ditutup. Pastikan transaksi dari shift terbuka belum dapat dibuatkan berita acara.
2. Setelah shift ditutup Amil, buat berita acara untuk shift tersebut.
3. Pastikan jumlah uang dan beras sistem dihitung dari transaksi Paid shift tersebut.
4. Masukkan nilai aktual berbeda tanpa catatan. Sistem harus menolak.
5. Masukkan selisih dan alasan. Status harus menunjukkan selisih.
6. Buka ulang pemeriksaan kas dan koreksi nilai agar cocok. Status berubah menjadi kas diterima.
7. Masuk tahap dua. Masukkan mutasi rekening dan saldo logistik yang cocok, beserta nomor referensi.
8. Pastikan transaksi baru menjadi `terverifikasi` setelah tahap dua cocok.
9. Ulangi dengan selisih bank dan pastikan dana belum dihitung sebagai saldo terverifikasi sampai selisih ditangani.
10. Periksa bahwa saldo alokasi fleksibel tidak menghitung transaksi yang baru Paid atau hanya selesai tahap satu.

## E. Koreksi per kategori, subbuku sumber dana, dan audit

1. Masuk sebagai Amil atau Operator. Buka transaksi yang sudah diproses dan periksa nominal sumber per kategori/media. Form koreksi harus menampilkan target untuk setiap kategori, bukan hanya total. Pastikan beras hanya tersedia untuk Zakat Fitrah.
2. Uji validasi tie-out: masukkan total kategori yang tidak sama dengan total efektif. Sistem harus menolak pengajuan. Uji juga agar nominal kategori tidak boleh negatif, media beras pada Fidyah/Kafarat ditolak, dan pengajuan kedua pada transaksi yang sama ditolak selama permintaan pertama masih Menunggu.
3. Buat koreksi yang memindahkan sumber dana, misalnya Fidyah Rp100.000 menjadi Rp80.000 dan Kafarat Rp150.000 menjadi Rp170.000. Total transaksi harus tetap Rp250.000. Pastikan `categoryDeltas` menunjukkan Fidyah −Rp20.000 dan Kafarat +Rp20.000, tidak mengubah total agregat dan tidak menimpa `transactions.lines`.
4. Batalkan pengajuan pertama oleh pemohonnya sebelum keputusan dengan alasan wajib. Pastikan saldo kategori, berita acara, dan jurnal tidak berubah. Ajukan ulang, lalu masuk sebagai Bendahara. Periksa setiap target dan alasan; tolak satu permintaan terpisah dan pastikan penolakan tidak mengubah saldo kategori.
5. Setujui koreksi sebelum rekonsiliasi fisik, lalu pastikan nominal harapan berita acara dan subbuku kategori mengikuti target. Cocokkan kas fisik dan rekening sesuai nilai terbaru. Ulangi persetujuan setelah setoran Terverifikasi; bukti fisik/rekening lama harus tetap tersimpan dan tahap yang terdampak dibuka kembali.
6. Masuk sebagai Bendahara dan Pengurus pada tenant/periode yang sama. Pastikan halaman Jurnal dan Laporan Keuangan menampilkan enam kategori terpisah dari seluruh transaksi dengan setoran `terverifikasi`, bukan hanya transaksi yang terlihat oleh role aktif. Perubahan kategori hanya memengaruhi kategori yang memiliki delta. Maal, Profesi, dan Infak/Sedekah tetap tampil sebagai arsip-only; beras hanya pada Fitrah.
7. Buat alokasi Fidyah yang masih aktif, kemudian setujui koreksi yang mengurangi saldo Fidyah. Pastikan alokasi diberi hold, batch baru/konfirmasi Relawan dihentikan, tetapi histori penyaluran yang sudah ada tidak dihapus. Catat verifikasi Bendahara, kemudian masuk dengan akun Pengurus berbeda. Pelepasan harus ditolak bila saldo kategori kurang atau ada transaksi historis yang belum dipetakan; pelepasan hanya sukses jika saldo cukup dan seluruh buku sumber valid.
8. Pastikan Fidyah dan Kafarat tetap menolak Mustahik bukan Fakir/Miskin, termasuk pada persetujuan, batch, scan QR, dan konfirmasi Relawan. Koreksi nominal atau perpindahan sumber tidak boleh melemahkan validasi asnaf.
9. Siapkan data koreksi lama yang sudah disetujui tetapi hanya memiliki delta agregat. Pastikan transaksi ditandai belum dipetakan, tidak masuk saldo kategori dan menahan alokasi baru. Bendahara masukkan pemetaan per kategori dari bukti; total wajib sama dengan nominal efektif dan jejak aktor/waktu tersimpan. Jangan izinkan sistem menebak pembagian. Pengajuan lama yang masih menunggu tanpa target kategori harus ditolak dan diajukan ulang.
10. Pastikan jurnal dasar tetap menyimpan nilai transaksi asal, jurnal delta agregat tetap idempoten, dan kategori hanya dihitung satu kali pada subbuku. Verifikasi ulang setoran tidak boleh menggandakan jurnal. Audit harus merekam pengajuan, pembatalan/keputusan, koreksi kategori, pemetaan legacy, hold dan pelepasan.
11. Untuk uji teknis di lingkungan terisolasi, ubah satu detail entri audit melalui DevTools lalu periksa bahwa validasi rantai mendeteksi perubahan. Pulihkan data demo sesudah uji.

## F. Persetujuan alokasi dan distribusi batch

1. Pastikan terdapat saldo yang sudah direkonsiliasi dan Mustahik terverifikasi.
2. Masuk Bendahara dan buat alokasi fleksibel sebagai draf. Periksa bahwa jumlah uang dan kg tidak melampaui saldo sesudah seluruh draf dan alokasi aktif dikurangkan.
3. Ajukan rencana tersebut.
4. Masuk Pengurus. Baca rincian, lalu setujui atau tolak dengan catatan.
5. Pastikan Pengurus tidak dapat mengubah transaksi, setoran, jurnal, data Mustahik atau master lembaga.
6. Masuk Bendahara, buat Batch 1 dengan sebagian penerima dan tetapkan Relawan.
7. Buat Batch 2 dari penerima yang tersisa. Penerima tidak boleh dimasukkan ke batch lain bila sudah dialokasikan atau telah disalurkan.
8. Masuk Relawan pada perangkat mobile. Uji kamera, unggah satu gambar QR PNG/JPG, dan input kode manual. Gambar tanpa QR, gambar lebih dari 10 MB, serta gambar berisi beberapa QR harus ditolak tanpa membuat distribusi.
9. Pastikan Relawan hanya melihat batch yang ditugaskan kepadanya.
10. Konfirmasi satu penerima. Pastikan progres batch berubah dan penerima tidak dapat dicatat dua kali.

## G. Shift Amil otomatis dan pelacakan

1. Login sebagai Amil dan buka **Penerimaan & Verifikasi**. Pastikan tombol **Mulai Shift** tersedia dan tidak ada form untuk mengisi waktu atau membuat shift manual.
2. Tekan **Mulai Shift**. Pastikan satu record baru dibuat pada `shiftSessions` dengan `amilId`, `tenantId`, `openedAt`, dan status `open`.
3. Proses satu transaksi uji melalui QR, akad, dan konfirmasi penerimaan fisik. Pastikan transaksi berubah menjadi `Paid` dan `shiftId` menunjuk shift yang sedang aktif. Pastikan transaksi Pending atau batal tidak dihitung pada rekap shift.
4. Buka **Pelacakan Shift Amil** sebagai Amil. Pastikan hanya shift akun tersebut yang terlihat, beserta waktu mulai, waktu selesai/durasi berjalan, jumlah transaksi, total uang dan total beras. Buka detail transaksi dan pastikan hanya transaksi `Paid` atau tahap lanjut yang terhubung pada shift tersebut yang tampil.
5. Unduh CSV dan XLSX dari akun Amil. Pastikan laporan berisi data milik Amil tersebut saja dan menyertakan baris total berdasarkan hasil filter.
6. Logout sebagai Amil. Pastikan shift otomatis menjadi `closed`, `closedAt` terisi, serta `transactionCount`, `moneyTotal`, `riceTotal`, dan `closeReason` disimpan. Ulangi pergantian akun Amil ke role lain; shift harus tertutup sebelum role baru aktif.
7. Login sebagai Admin dan Pengurus. Pastikan keduanya dapat melihat semua shift pada lembaga aktif, memfilter berdasarkan Amil/rentang tanggal/status, mengurutkan waktu/durasi/jumlah/total, melihat detail, dan mengekspor CSV/XLSX. Pastikan shift lembaga lain tidak tercampur.
8. Pastikan Admin/Pengurus tidak mendapatkan tombol untuk memulai, menutup, mengubah, atau membuat shift secara manual; hak aksesnya hanya peninjauan.
9. Uji penutupan saat tab/browser ditutup pada browser aktual. Catat bahwa event `pagehide` adalah mekanisme best-effort prototype; penutupan server-side tetap wajib pada implementasi produksi.

## H. Role dan pembatasan akses

| Role | Yang perlu diuji | Batas akses yang diharapkan |
|---|---|---|
| Admin | Akun, role, lembaga, tarif, periode, Mustahik | Tidak mengubah transaksi terverifikasi, setoran, atau jurnal |
| Muzakki | Self-service, keluarga, kalkulator, lembaga dan transaksi pribadi | Tidak melihat transaksi orang lain atau data kas |
| Operator | Input walk-in dan QR | Tidak membuka shift atau mengesahkan pembayaran |
| Amil | Shift, scan, akad, transaksi | Tidak menerima setoran Bendahara atau membuat alokasi |
| Bendahara | Serah terima, jurnal, koreksi, alokasi dan batch | Tidak mengubah master kelayakan Mustahik atau keputusan Pengurus |
| Relawan | Batch dan QR penerima | Tidak melihat kas, daftar transaksi Muzakki atau alokasi yang tidak ditugaskan |
| Pengurus | Laporan, audit, koreksi dan approval | Read-only untuk data operasional. Hanya aksi persetujuan program tersedia |

## I. Laporan, dukungan dan kesiapan offline

1. Ubah filter periode dan jenis laporan. Pastikan ringkasan serta ekspor mengikuti filter.
2. Unduh CSV dan XLSX. Periksa bahwa data uang dan beras mempunyai kolom/satuan masing-masing.
3. Gunakan fungsi cetak browser dan pilih Simpan sebagai PDF.
4. Unduh laporan operasional dan pastikan data yang diekspor mengikuti periode serta lembaga aktif.
5. Dari setiap role Lembaga, kirim tiket bantuan, bug, saran, atau laporan keamanan. Pastikan tiket masuk ke `supportTickets` dengan `tenantId`, identitas pelapor, dan pesan awal.
6. Masuk sebagai Admin SiZisNur. Buka **Tiket Bantuan**, pastikan tiket dari beberapa Lembaga terlihat bersama nama/ID Lembaga asal, lalu buka salah satu tiket dan balas dengan status **Menunggu jawaban Lembaga**.
7. Masuk kembali sebagai pelapor. Pastikan balasan root tampil pada riwayat tiket, kirim informasi tambahan, dan pastikan status berubah menjadi **Menunggu Admin SiZisNur**. Uji pula balasan Admin Lembaga pada tiket milik role lain di tenant yang sama; role non-Admin tidak boleh melihat tiket pengguna lain.
8. Kembali sebagai root, balas dan tandai tiket **Selesai**. Pastikan riwayat percakapan dan Audit Platform mencatat jawaban/status akhir.
9. Putuskan koneksi jaringan. Pastikan shell yang sudah di-cache tetap dapat dibuka dan perubahan simulasi masuk antrean lokal.
10. Pulihkan koneksi. Tanpa endpoint API tidak ada sync cloud. Dengan endpoint uji khusus, validasi autentikasi, idempotensi, konflik, dan penerimaan event di server.
11. Periksa dashboard, panduan role, diagram alur dan halaman Evaluasi Prototype.

## J. Acuan Workbook 1447H/2026M

1. Buka menu Acuan Workbook 1447H menggunakan Admin, Bendahara atau Pengurus.
2. Cocokkan penerimaan Rp175.240.500, 3.114 jiwa, 980 blanko, beras zakat 1.882,6 kg, beras infak 71,5 kg, serta komposisi cached Mustahik 21/103/5.
3. Periksa hasil hitung ulang formula 21 Fakir, 102 Miskin, 1 Cukup Layak, dan 5 Mualaf. Perbedaan pada row 16 harus tetap ditandai.
4. Buat Tahap 1 dan Tahap 2 workbook melalui Bendahara. Tahap 1 Rp71.900.000 dan 685 kg. Tahap 2 Rp76.387.500 dan 1.197,6 kg termasuk saldo agregat.
5. Ajukan dan setujui dengan Pengurus.
6. Pastikan gabungan alokasi dasar menjadi Rp148.287.500 dan 1.882,6 kg. Saldo Rp37.500 dan 13,04 paket tidak dialokasikan otomatis kepada penerima.
7. Catat anomali formula dan saldo historis pada `docs/IMPLEMENTASI_WORKBOOK_1447H.md` sebagai item validasi. Data historis workbook yang sudah tidak menjadi lingkup operasional tidak diuji sebagai fitur aplikasi.

## Catatan

UAT ini perlu dijalankan bersama perwakilan Admin, Operator, Amil, Bendahara, Relawan, Pengurus, dan Muzakki. Hasil akhir memerlukan persetujuan tertulis stakeholder, pemeriksaan syariah dan hukum, serta uji keamanan sistem produksi.


## K. Reset data, preset dataset, dan pemulihan fitur

1. Login sebagai Admin SiZisNur (Root) dan buka Pengaturan Prototype. Pastikan tersedia ekspor cadangan, impor cadangan, reset ke dataset default, hapus semua data, Dataset Multi-Lembaga, dan Dataset Masjid An-Nur.
2. Pilih **Dataset Masjid An-Nur**. Pastikan hanya satu profil lembaga (Masjid An-Nur) dan akun lembaganya tersedia. Pastikan data Muzakki tetap ada, 129 record Mustahik sintetis tidak berubah, dan menu Acuan Workbook 1447H tetap memuat catatan anomali, angka agregat, tahap alokasi, serta temuan sumber. Pastikan periode, transaksi, setoran, alokasi, penyaluran, jadwal, tautan publik, dan catatan workspace kosong.
3. Pilih **Dataset Multi-Lembaga**. Pastikan dua profil lembaga (Masjid An-Nur dan Masjid Al-Hikmah), akun masing-masing, dan data induk Muzakki/Mustahik tetap tersedia. Pastikan tidak ada pengajuan lembaga contoh, periode aktif/draf, atau record workspace operasional pada kedua tenant. Data workbook dan 129 Mustahik tetap berada pada An-Nur.
4. Pilih **Hapus semua data**, ketik frasa konfirmasi `HAPUS SEMUA`, lalu muat ulang halaman. Pastikan tidak ada akun tenant yang tersisa atau dibuat ulang; hanya Admin SiZisNur (Root) yang dapat login. Khususnya, akun Relawan tidak boleh muncul sebagai pengguna tanpa lembaga.
5. Buat akun Muzakki baru melalui registrasi mandiri saat tidak ada lembaga. Pastikan akun dapat dibuat tanpa memilih lembaga. Setelah login, Dashboard/Layanan Mandiri/Rencana Bayar menjelaskan **Belum ada Lembaga yang terdaftar**; jangan tampilkan tombol transaksi yang belum dapat digunakan.
6. Dari Root, buat lembaga baru atau setujui pengajuan lembaga. Pastikan satu Daerah induk terbentuk otomatis. Login sebagai Admin lembaga baru, buka Master Wilayah Administratif, tambahkan RW dan RT, lalu uji pemilihannya pada form Muzakki/Mustahik.
7. Periksa menu masing-masing role pada lembaga baru dan pada kedua preset. Admin harus dapat melihat Pelacakan Shift Amil pada lembaga aktif, tetapi tidak boleh melihat Alokasi & Persetujuan atau Penyaluran; akses laporan mengikuti matriks role saat ini. Pastikan Amil, Operator, Bendahara, Relawan, dan Pengurus hanya melihat menu sesuai tanggung jawab serta panduan role.
8. Jalankan `node tests/dataset-role-reset.test.cjs` dan `node tests/prototype-settings.test.cjs`; keduanya harus lulus.



## L. Portal Zakat Publik & Pendataan Mandiri (evaluasi simulasi)

> Jalankan hanya menggunakan data sintetis dan satu browser/profil yang sama. OTP yang ditampilkan di layar bukan OTP sungguhan; data tidak tersinkron ke perangkat lain. Fitur ini bukan kanal pembayaran nyata.

1. Pilih Dataset Masjid An-Nur. Karena preset dimulai tanpa periode, login sebagai Admin dan buat periode uji melalui menu **Periode Zakat**, lalu aktifkan periode tersebut. Setelah itu login bergantian sebagai Admin, Amil, dan Operator; pastikan menu **Formulir Publik & QR Warga** tersedia. Login sebagai Bendahara/Relawan/Pengurus/Muzakki dan pastikan menu pengelola tautan tidak tersedia.
2. Sebagai Admin/Amil/Operator, buka Formulir Publik & QR Warga. Terbitkan tautan/QR. Pastikan tautan menunjukkan satu lembaga dan satu periode.
3. Coba salin tautan, buka pratinjau, buat pesan WhatsApp, dan cetak banner. Pastikan banner memuat peringatan `EVALUASI SIMULASI` dan keterangan bahwa perangkat berbeda tidak berbagi database lokal.
4. Salin URL tautan ke tab lain pada browser/profil yang sama. Pastikan halaman publik terbuka tanpa login dan menampilkan penanda evaluasi simulasi. Jangan menguji QR dari HP lain sebagai seolah-olah sinkronisasi produksi.
5. Isi nama, nomor WhatsApp sintetis yang terdaftar pada WhatsApp, alamat sintetis, dan domisili. Jika email dan WhatsApp sama-sama tersedia, pilih satu kanal melalui modal. Centang persetujuan simulasi. Pastikan form tidak mengizinkan lanjut tanpa konfirmasi tersebut.
6. Kirim form. Pastikan email menampilkan pop-up pesan sementara dengan kode 6 digit dan tombol **Salin kode** satu klik; pop-up tertutup otomatis 20 detik. Untuk WhatsApp, tekan **Kirim Link WA**, pastikan countdown mengikuti `retry_after` dari HTTP 200/429, lalu gunakan **Buka tautan verifikasi** pada pesan simulasi. Pastikan layar Konfirmasi belum mengubah status sampai tombol **Konfirmasi** ditekan (POST); GET/preview harus read-only. Uji kode salah/batas lima percobaan/kedaluwarsa pada email, serta token sekali pakai pada WhatsApp.
7. Setelah OTP benar, pastikan pencarian identitas dibatasi pada lembaga/periode dari tautan. Sebelum OTP tidak boleh ada detail identitas atau transaksi lama yang ditampilkan.
8. Untuk identitas baru, isi rencana Zakat Fitrah dengan tarif tenant dan simpan. Pastikan `source=public-intake`, `status=pending`, tenant/periode benar, nomor PU terbit, dan struk diberi label bukan bukti pembayaran resmi.
9. Verifikasi ulang kontak sintetis yang sama. Pastikan transaksi Pending ditemukan, bukti/QR dapat dibuka, dan form transaksi baru tidak ditampilkan. Batalkan dengan alasan dan konfirmasi; pastikan record tidak dihapus, status menjadi `batal`, QR lama tidak aktif, dan audit tersimpan.
10. Ulangi identitas dan buat Pending baru, lalu tandai transaksi sebagai diproses petugas/shift atau ubah ke Paid pada data uji. Pastikan tombol pembatalan tidak tersedia. Paid yang sudah selesai ditampilkan pada riwayat dan tidak dianggap sebagai unpaid yang menghalangi rencana baru.
11. Buat dua identitas demo dengan satu nomor HP bersama atau nomor/email yang mengarah ke person berbeda. Pastikan sistem menghentikan pencarian otomatis dan meminta pemeriksaan petugas; jangan auto-merge data.
12. Cabut tautan dari menu petugas. Pastikan pratinjau/URL lama tidak dapat membuka formulir. Pastikan periode tertutup atau lembaga dinonaktifkan juga menolak tautan.
13. Jalankan `node tests/public-intake.test.cjs` dan seluruh tes `for f in tests/*.test.cjs; do node "$f"; done`.
14. Baca `docs/PORTAL_ZAKAT_PUBLIK_EVALUASI.md`, khususnya bagian batasan prototype dan checklist produksi. Jangan publikasikan banner kepada warga untuk penggunaan riil sebelum backend, OTP provider, isolasi tenant, audit, dan seluruh gate keamanan dipenuhi.

## M. OTP akun, lupa password, dan pengaturan keamanan

> Seluruh kode OTP pada skenario ini adalah kode demo yang ditampilkan pada browser. Gunakan hanya akun/kontak sintetis. Email dan WhatsApp hanya simulasi lokal; SMS tidak didukung untuk verifikasi.

1. Reset dataset ke An-Nur atau gunakan akun sintetis yang sudah disiapkan. Buka **Login sebagai Muzakki**, lalu periksa tautan **Lupa password?**. Pastikan form menerima email atau nomor WhatsApp yang aktif.
2. Buka **Login sebagai Panitia** dan pilih setiap role yang akan diuji. Pastikan tautan pemulihan tersedia dan form lupa password mewajibkan pilihan role agar akun dengan kontak sama tidak tertukar.
3. Jalankan lupa password untuk satu akun Muzakki. Pastikan jika email dan WhatsApp tersedia, modal pemilihan kanal tampil dan hanya satu challenge dibuat. Uji email dengan salin satu klik dan input kode; uji WhatsApp dengan Reverse OTP: lihat kode pada halaman verifikasi lalu kirim enam digit melalui chat demo dari kontak yang sama. Jangan membuat atau meminta challenge untuk kanal yang tidak dipilih.
4. Uji kode salah hingga lima kali pada challenge terpisah; percobaan kelima harus mengunci challenge. Uji kode kedaluwarsa setelah 5 menit dan pastikan kode tersebut ditolak. Uji kirim ulang: permintaan sebelum 30 detik ditolak, maksimum tiga kirim ulang diterapkan, dan kode lama tidak lagi berlaku setelah kode baru dibuat.
5. Setelah satu kanal pemulihan yang dipilih benar, masukkan password baru minimal 12 karakter dengan huruf besar, huruf kecil, angka, dan simbol serta konfirmasi. Pastikan hash password berubah, password baru dapat dipakai untuk login, dan password lama tidak lagi diterima. Pastikan audit keamanan tercatat.
6. Ulangi pemulihan untuk akun Admin lembaga, Pengurus, Operator, Amil, Bendahara, dan Relawan dengan memilih role yang sesuai. Pastikan pencarian akun terikat pada tenant/role yang benar. Uji pula akun root dari pengaturan Profil Akun Root; root tidak boleh muncul sebagai pilihan Login Panitia.
7. Buat akun Panitia baru melalui **Akun & Peran** sebagai Admin lembaga. Login normal dengan password awal; pastikan password benar belum cukup untuk membuat sesi apabila belum ada satu pun kontak yang terverifikasi. Pilih satu kanal yang tersedia, selesaikan verifikasi, lalu pastikan login berhasil. Kontak kedua tidak wajib diverifikasi untuk menyelesaikan proses login.
8. Daftar Muzakki baru. Pastikan akun belum dibuat sebelum satu kanal pilihan berhasil diverifikasi. Setelah berhasil, hanya field verifikasi kanal pilihan (`emailVerifiedAt` atau `phoneVerifiedAt`) yang terisi, tetapi akun tidak otomatis terhubung ke lembaga/person/kartu/membership.
9. Ajukan lembaga dengan email dan WhatsApp sintetis. Pastikan pengajuan belum disimpan sebelum satu kanal pilihan berhasil diverifikasi. Setelah disimpan, tinjau dan setujui dari root; pastikan status kanal terpilih diteruskan ke akun Admin awal.
10. Login sebagai Muzakki dan buka **Akun & Keamanan**. Pastikan field username, nama lengkap, email, nomor WhatsApp, alamat lengkap, tombol verifikasi kontak, ubah password, dan tautan lupa password tersedia. Ubah email/WhatsApp; pastikan modal pemilihan tampil jika kedua kontak lama tersedia dan hanya satu kanal lama dipakai untuk konfirmasi. Setelah berhasil, perubahan profil disimpan. Kontak baru yang tidak diverifikasi pada proses itu tetap belum terverifikasi dan dapat diverifikasi secara terpisah dari Akun & Keamanan.
11. Ulangi halaman **Akun & Keamanan** untuk Admin, Pengurus, Operator, Amil, Bendahara, dan Relawan. Pastikan akses dibatasi ke akun yang sedang aktif dan form ubah password meminta password saat ini serta verifikasi melalui satu kanal pilihan dari kontak yang tersedia.
12. Pada **Foto profil**, simpan URL gambar `https://` dan pastikan avatar topbar serta preview berubah. Uji URL `javascript:`/skema lain dan pastikan ditolak tanpa menimpa foto sebelumnya. Tekan **Hapus foto**, batalkan sekali untuk menguji pembatalan, lalu konfirmasi; pastikan avatar kembali ke inisial default.
13. Pada akun Operator, Amil, Bendahara, Relawan, dan Pengurus, ajukan **Hapus akun** menggunakan password saat ini dan frasa `HAPUS AKUN`. Pastikan setiap akun tetap aktif berstatus menunggu. Batalkan satu permintaan dan pastikan statusnya menjadi dibatalkan tanpa menonaktifkan akun.
14. Login sebagai Admin Lembaga yang sama dan buka **Manajemen Akun & Role**. Pastikan antrean permintaan terlihat, lalu coba buka daftar dari Admin tenant lain dan pastikan permintaan tidak terlihat/tidak dapat diputuskan. Uji penolakan dan pastikan akun tetap aktif; ajukan ulang dan uji persetujuan dengan konfirmasi kedua, pastikan akun nonaktif dan riwayat transaksi/setoran/distribusi/audit tetap ada. Untuk Amil, pastikan shift yang masih terbuka ditutup melalui alasan `account-deletion`.
15. Uji penghapusan Admin Lembaga yang mempunyai Admin aktif pengganti; pastikan konfirmasi password/frasa, akun dinonaktifkan, dan sesi keluar. Setelah itu, sisakan satu Admin aktif dan pastikan penghapusan diri ditolak. Uji penghapusan Muzakki dan pastikan login dinonaktifkan, tetapi membership, kartu, person, transaksi, dan histori Lembaga tetap tersimpan.
16. Buka konsol root → **Profil Akun Root** dan pastikan komponen pengaturan keamanan tetap tersedia; penghapusan root harus diberi keterangan terpisah dan tidak masuk ke antrean akun tenant.
17. Pastikan perubahan kontak Muzakki tersinkron dengan record akun dan person membership yang memang terkait, tanpa membuat membership baru atau mengubah pilihan lembaga. Pastikan perubahan profil alamat/domilisi dan alur layanan mandiri tetap berjalan seperti sebelumnya.
18. Uji **Akses Demo Langsung** secara terpisah. Jalur ini memang merupakan shortcut UAT dan tidak boleh dianggap sebagai login normal dengan OTP.
19. Jalankan `node tests/authentication.test.cjs`, `node tests/account-profile-deletion.test.cjs`, `node tests/public-intake.test.cjs`, lalu seluruh tes `for f in tests/*.test.cjs; do node "$f"; done`.

**Kriteria penerimaan:** tidak ada akun baru/aksi sensitif yang melewati OTP sesuai kanal yang diwajibkan dalam jalur normal; password tidak berubah sebelum verifikasi selesai; kontak baru tidak disimpan sebelum diverifikasi; dan alur tenant, role, membership, transaksi, serta akses Demo tidak berubah. Semua temuan keamanan produksi tetap harus ditutup di backend, termasuk pengiriman provider nyata, rate limit server-side, anti-enumeration, validasi atomik, pencabutan sesi, dan audit server.

## N. Kartu Muzakki per Lembaga, pencarian konter, dan simulasi pengiriman — 1 Desember 2026

> Jalankan dengan dataset sintetis. Kartu QR Muzakki berbeda dari QR transaksi dan bukan bukti pembayaran. Pengiriman WhatsApp/email hanya simulasi lokal.

1. Login sebagai Admin Lembaga pada dataset Multi-Lembaga. Buka Data Muzakki dan pastikan kolom pencarian mencari nama, nomor HP, email, ID person/Muzakki, serta kode kartu hanya pada tenant aktif.
2. Buka kartu anggota yang sudah memiliki kartu. Pastikan nama, lembaga penerbit, kode, status, dan QR tampil. Unduh PNG; pastikan QR tercetak di gambar. Gunakan Cetak / Simpan PDF dan pilih Save as PDF; pastikan QR juga tampil.
3. Pilih record legacy yang belum memiliki kartu (atau buat record uji). Terbitkan kartu dari Data Muzakki. Pastikan satu kartu saja dibuat dan modal simulasi pesan muncul; kanal WhatsApp dan email mengikuti kontak yang tersedia dan pratinjau pesan memuat kartu QR.
4. Login sebagai Operator. Buka Input transaksi konter. Pastikan selector identitas terdaftar dan Input data baru tetap tersedia; pencarian menemukan Muzakki maupun Mustahik lembaga berdasarkan semua kunci yang didukung. Ikuti skenario P untuk menguji pembatasan kategori Mustahik dan pemisahan daftar pembayar.
5. Tempel token QR kartu tenant aktif dan tekan Cari QR. Pastikan person yang benar dipilih. Uji kamera pada HTTPS bila `BarcodeDetector` tersedia, lalu unggah gambar QR PNG/JPG. Gambar tanpa QR dan gambar berisi beberapa QR harus ditolak. Masukkan token dari tenant lain; sistem harus menolaknya.
6. Daftarkan person baru di konter dengan kontak sintetis. Pastikan pendaftaran menolak nomor HP atau email yang sudah dipakai person lain pada tenant sama. Gunakan kontak unik; simpan transaksi. Pastikan kartu baru dan simulasi pesan disiapkan serta QR transaksi tetap berstatus Pending.
7. Login sebagai Amil dan ulangi pencarian serta bantuan input konter. Pastikan hak verifikasi tetap hanya di alur Scan QR/shift Amil, bukan pada Operator.
8. Login sebagai Muzakki mandiri yang belum memilih lembaga. Pastikan akun global belum memiliki kartu. Gabung ke tenant pertama dengan kontak yang belum dipakai; pastikan person, membership, kartu, dan simulasi pesan dibuat. Gabung tenant kedua; pastikan kartu berbeda diterbitkan untuk tenant kedua.
9. Buka Layanan Mandiri untuk setiap tenant dan periksa kartu yang cocok dengan tenant aktif. Unduh PNG dan PDF. Pastikan QR tenant pertama tidak diterima pada tenant kedua.
10. Buka Formulir Publik tenant yang sama. Scan, unggah gambar, atau masukkan QR kartu, periksa identitas terisi, lalu lanjutkan. Pastikan OTP tetap diwajibkan dan hanya setelah OTP benar form beralih ke tahap transaksi. Uji OTP salah/kedaluwarsa tetap ditolak.
11. Pada Formulir Publik, daftarkan identitas baru dengan kontak unik. Pastikan setelah OTP sukses person dan kartu dibuat sebelum transaksi, popup simulasi pesan berisi image/QR tampil, dan provider eksternal tidak diklaim terkirim.
12. Uji kontak duplikat: gunakan HP atau email milik person lain dalam tenant yang sama; simpan/join harus ditolak. Setelah mengganti data fixture menjadi kontak unik, alur lanjut. Gunakan kontak sama pada tenant berbeda; membership dan kartu masing-masing boleh terbentuk.
13. Jalankan `node tests/muzakki-registration.test.cjs`, `node tests/public-intake.test.cjs`, `node tests/role-guides.test.cjs`, lalu seluruh suite `for f in tests/*.test.cjs; do node "$f"; done`.
14. Catat keputusan yang masih terbuka untuk kebijakan kontak dan kartu: kontak keluarga bersama dan pengecualiannya, wali/alternatif, perubahan kontak, siapa boleh menerbitkan ulang/menonaktifkan kartu, masa berlaku/rotasi token, persetujuan delivery, provider resmi, serta retensi gambar/notifikasi. Keputusan input tanggungan bernama/jumlah saja pada bagian O telah final dan tidak perlu dimintakan persetujuan ulang.


## O. Tanggungan keluarga opsional pada identitas Muzakki — keputusan stakeholder 3 Desember 2026

> Gunakan data sintetis. Keputusan fitur ini telah disahkan stakeholder; UAT berikut memverifikasi implementasi dan menjaga agar pengecualian akun mandiri serta sinkronisasi Fitrah tidak berubah.

1. Login sebagai Admin Lembaga, Operator, atau Amil sesuai hak akses. Buka **Data Muzakki → Tambah Muzakki**. Isi identitas sintetis dan uji mode bernama: masukkan setidaknya dua anggota, masing-masing nama lengkap serta hubungan. Simpan dan pastikan ringkasan muncul di kolom **Tanggungan keluarga** pada direktori.
2. Tambahkan person kedua dan uji mode **Jumlah saja** dengan angka tertentu (misalnya 4). Pastikan direktori menampilkan jumlah dan keterangan bahwa nama tidak dicatat; periksa record `persons[].familyDependents` memastikan `members` kosong dan tidak ada nama keluarga yang disimpan.
3. Uji validasi mode bernama: baris dengan nama tanpa hubungan atau hubungan tanpa nama harus ditolak. Uji mode jumlah: kosong, pecahan, nol, atau nilai lebih dari 1.000 harus ditolak; bilangan bulat 1–1.000 diterima.
4. Pada **Input Transaksi Konter**, pilih person yang sudah terdaftar. Pastikan nilai tanggungan tersimpan dimuat kembali ke editor, dan form Fitrah memakai jumlah tersebut. Uji juga QR kartu untuk memilih person; hasilnya harus sama dengan pencarian.
5. Buat person baru langsung dari Input Transaksi Konter dengan mode bernama dan transaksi Fitrah. Pastikan data person dan transaksi tersimpan, dan jumlah total jiwa Fitrah sesuai jumlah anggota.
6. Uji transaksi campuran Fitrah uang + Fitrah beras dengan target 4 jiwa. Atur kuantitas kedua baris sehingga totalnya 4. Pastikan kalkulator menampilkan jumlah sinkron 4 jiwa, total uang dan beras tetap dipisah, dan satu transaksi/QR tetap dipakai.
7. Uji lebih banyak baris Fitrah daripada jumlah tanggungan (misalnya tiga media Fitrah untuk dua jiwa). Sistem harus menolak dan memberi arahan menggabungkan atau mengurangi rincian. Pastikan Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah tidak ikut diubah oleh jumlah tanggungan.
8. Uji identitas tanpa tanggungan. Pastikan atribut `familyDependents` tidak dibuat untuk person baru, tetapi transaksi Fitrah memakai default satu jiwa. Pastikan default tersebut tidak ditampilkan sebagai anggota bernama.
9. Buka Formulir Publik lembaga. Pada langkah identitas, uji mode bernama serta jumlah saja. Selesaikan OTP demo; pastikan data tanggungan tetap tersedia pada identitas person setelah OTP. Pada langkah transaksi, pastikan total jiwa Fitrah tersinkron lintas media.
10. Uji Formulir Publik untuk identitas yang sudah memiliki tanggungan. Pastikan nilai tersimpan pada person dipakai sebagai fallback ketika tidak ada input tanggungan baru, dan data sebelumnya tidak hilang hanya karena form tidak mengirim pilihan baru.
11. Login sebagai Muzakki mandiri. Pastikan form registrasi akun global tidak menampilkan **Tanggungan keluarga (opsional)**. Kelola keluarga hanya melalui **Layanan Mandiri → Data keluarga tanggungan**, lalu periksa perubahan dicerminkan ke person pada semua membership aktif akun tersebut.
12. Buat rencana transaksi mandiri pada periode yang tersedia. Pastikan jumlah awal Fitrah memakai jumlah keluarga dari menu Layanan Mandiri; uji Fitrah uang + beras dan pastikan total seluruh baris tetap sama dengan jumlah keluarga.
13. Buka setiap identitas person melalui direktori tenant yang relevan. Pastikan tanggungan hanya tampil pada Lembaga/person yang sesuai dan tidak tercampur dengan akun global atau membership tenant lain.
14. Pastikan status Pending, QR, kalkulasi kategori selain Fitrah, verifikasi Amil, shift, setoran dan jurnal tidak berubah akibat data keluarga.
15. Jalankan `node tests/muzakki-registration.test.cjs`, `node tests/public-intake.test.cjs`, `node tests/transaction-calculator.test.cjs`, `node tests/role-guides.test.cjs`, lalu seluruh suite `node --test tests/*.test.cjs`.



## P. Pemisahan Mustahik pada input konter dan daftar transaksi — 4 Desember 2026

> Jalankan pada dataset sintetis dengan satu Lembaga dan periode aktif. Status pembayaran tetap mengikuti Pending–QR–verifikasi Amil; jangan menganggap submit konter sebagai penerimaan uang.

1. Login sebagai Operator atau Amil, buka **Input transaksi konter**, dan pastikan label pemilih berubah menjadi **Identitas terdaftar (opsional)**. Search serta dropdown harus menampilkan identitas Muzakki dan Mustahik pada Lembaga aktif.
2. Pilih person Mustahik berstatus **terverifikasi**. Pastikan label identitas menyatakan Mustahik, field tanggungan keluarga disembunyikan/dinonaktifkan, dan sinkronisasi jiwa Fitrah dimatikan.
3. Buka dropdown jenis pada baris pertama. Pastikan hanya **Fidyah**, **Kafarat**, dan **Infak/Sedekah** yang tersedia. Tambahkan baris kedua dan pastikan pembatasan yang sama diterapkan kembali.
4. Uji validasi submit dengan payload Zakat Fitrah, Zakat Maal, dan Zakat Profesi secara terpisah. Ketiganya harus ditolak dan tidak boleh membuat record transaksi. Ulangi dengan Fidyah, Kafarat, dan Infak/Sedekah; komposisi non-zakat harus dapat dicatat.
5. Simpan transaksi Fidyah untuk Mustahik. Pastikan `payerType` bernilai `mufdi_munfiq`, kartu Muzakki tidak diterbitkan hanya karena transaksi non-zakat, ringkasan kuantitas memakai satuan hari, dan status awal tetap `pending`.
6. Ulangi dengan transaksi Kafarat dan Infak/Sedekah. Pastikan satuan Kafarat adalah kasus dan transaksi Infak/Sedekah tidak menampilkan jumlah jiwa yang tidak relevan.
7. Pilih kembali person Muzakki terdaftar atau Input data baru. Pastikan dropdown memulihkan keenam kategori; kalkulator bersama dan sinkronisasi tanggungan/jiwa Fitrah berfungsi seperti sebelum pemilihan Mustahik.
8. Buat transaksi gabungan Zakat Fitrah + Infak/Sedekah untuk person non-Mustahik. Pastikan transaksi dikelompokkan sebagai Muzakki karena memiliki rincian zakat; transaksi murni Fidyah/Kafarat/Infak/Sedekah harus masuk kelompok Mufdi/Munfiq.
9. Buka halaman **Penerimaan dan Verifikasi Amil**. Pastikan terlihat dua bagian terpisah: **Daftar transaksi Muzakki** dan **Daftar transaksi Mufdi/Munfiq**, masing-masing dengan kolom Sumber Input dan empty state jika belum ada data.
10. Buka struk digital, cetak thermal, dan pratinjau verifikasi untuk transaksi Mufdi/Munfiq. Pastikan nama pihak pembayar tidak disebut Muzakki, labelnya sesuai kelompok, satuan hari/kasus tidak disebut jiwa, dan panduan verifikasi tidak memuat niat Zakat Fitrah untuk transaksi non-zakat.
11. Uji record calon Mustahik yang belum terverifikasi dan record yang ditolak. Keduanya tidak boleh otomatis mendapat pembatasan kategori penerima; status verifikasi tetap menjadi acuan.
12. Verifikasi transaksi Pending dengan prosedur Amil yang sudah ada. Pastikan kewajiban shift, pencocokan uang/beras, akad yang relevan, status Paid, serah terima Bendahara, rekonsiliasi, jurnal, dan audit tidak berubah.
13. Jalankan `node tests/muzakki-registration.test.cjs`, `node tests/transaction-calculator.test.cjs`, `node tests/transaction-line-adaptivity.test.cjs`, dan seluruh suite `node --test tests/*.test.cjs`.

**Kriteria penerimaan:** Mustahik terverifikasi tidak dapat diproses sebagai pembayar zakat pada Input Transaksi Konter; daftar transaksi mengelompokkan berdasarkan rincian zakat atau non-zakat; dan kalkulator bersama, kanal Mandiri/Publik, status Pending, QR, shift, verifikasi, setoran, serta rekonsiliasi tetap lulus regresi.


## Q. Grafik penerimaan per kategori — filter Diterima — 4 Desember 2026

1. Masuk sebagai salah satu role lembaga yang dapat membuka Dashboard. Pastikan panel **Grafik Penerimaan per Kategori** menampilkan filter media **Uang/Beras** dan status **Diterima**, **Terverifikasi**, serta **Tersalurkan**.
2. Siapkan transaksi uji Pending, Paid yang disahkan Amil, dan transaksi yang telah berlanjut ke `disetor`, `kas_diterima`, serta `terverifikasi`. Pastikan Pending tidak dihitung pada status Diterima, sedangkan transaksi yang sudah disahkan Amil tetap terhitung saat statusnya berlanjut ke proses Bendahara.
3. Pilih **Diterima**. Cocokkan jumlah per kategori dengan rincian transaksi yang telah disahkan Amil; pastikan uang dan beras dijumlahkan terpisah. Batal dan kedaluwarsa tidak dihitung.
4. Ubah media Uang ke Beras dan kembali ke Uang. Pastikan hanya satuan yang ditampilkan yang berubah dan nominal kategori mengikuti media yang dipilih.
5. Pilih **Terverifikasi**. Pastikan grafik hanya mengambil transaksi yang terhubung dengan berita acara setoran berstatus `terverifikasi`; Paid tanpa hubungan berita acara yang lulus rekonsiliasi tidak boleh masuk.
6. Pilih **Tersalurkan**. Pastikan grafik memakai record distribusi berstatus `tersalurkan`; rincian kategori yang hilang/tidak lengkap/tidak cocok ditampilkan sebagai **Belum dipetakan**, bukan ditebak.
7. Berpindah antarfilter dan pastikan perubahan hanya memengaruhi tampilan grafik. Status transaksi, shift Amil, berita acara Bendahara, jurnal, alokasi, dan distribusi tidak berubah.

**Kriteria penerimaan:** Diterima merepresentasikan transaksi yang telah disahkan Amil (`paid` dan tahap lanjutannya), Terverifikasi tetap memerlukan berita acara yang lulus rekonsiliasi Bendahara, dan Tersalurkan tetap memerlukan konfirmasi distribusi. Filter Uang/Beras berlaku pada ketiganya tanpa perubahan business logic alur transaksi.


## Validasi kontak dan konfirmasi perubahan identitas konter — 4 Desember 2026

1. Sebagai Operator/Amil, buat identitas walk-in dan transaksi dengan email serta nomor HP kosong. Pastikan penyimpanan tetap berhasil.
2. Isi nomor dengan huruf di tengah digit pada formulir konter, akun, dan formulir publik. Pastikan karakter huruf ditolak/dihilangkan saat input dan submit tidak menerima nilai yang tidak valid; field akun/formulir publik berlabel Nomor WhatsApp, sedangkan konter tetap Nomor HP / WhatsApp.
3. Isi hanya email valid pada registrasi mandiri dan formulir publik. Pastikan satu challenge email dibuat; kode muncul pada pop-up pesan simulasi sementara dengan tombol salin satu klik dan akun/person tidak disimpan sebelum OTP terverifikasi.
4. Isi hanya nomor WhatsApp valid pada registrasi mandiri dan formulir publik. Pastikan nomor ditegaskan harus aktif/terdaftar di WhatsApp; satu challenge Reverse OTP dibuat; kode enam digit tampil di halaman, tidak ada job OTP outbound, dan akun/person tidak disimpan sebelum pengguna mengirim kode yang benar dari kontak WhatsApp yang sama.
5. Isi email dan nomor WhatsApp sekaligus pada kedua jalur mandiri. Pastikan modal pilihan kanal tampil sebelum challenge dibuat; pilih satu kanal saja dan pastikan kanal lain tidak membuat challenge atau menjadi prasyarat proses tersebut.
6. Pada input transaksi konter, pilih Muzakki terdaftar lalu ubah nama/kontak/alamat/wilayah/tanggungan. Batalkan konfirmasi tambahan dan pastikan tidak ada perubahan identitas maupun transaksi. Ulangi dan setujui; pastikan keduanya tersimpan.
7. Ulangi transaksi tanpa perubahan identitas atau dengan person baru. Pastikan tidak muncul konfirmasi perubahan person terdaftar.


### Uji WhatsApp Kartu Mustahik — Consent-Based Delivery dan Two-Factor Handshake

1. Sebagai Admin lembaga, buka satu Mustahik sintetis dengan status survei `terverifikasi`, nomor berformat valid, dan kartu belum diterbitkan. Tekan **Mulai handshake WA**.
2. Pastikan panel Admin menyatakan sesi menunggu interaksi dan belum ada job antrean WhatsApp, belum ada kartu terbit, serta belum ada `sentAt`.
3. Buka Kanal Pesan Demo → WhatsApp pada kontak tersebut. Kirim `START`/`MULAI`; pastikan sistem meminta `YA`/`TIDAK`.
4. Kirim `TIDAK`; pastikan sesi ditolak dan kartu/job WhatsApp tidak dibuat. Buat sesi baru untuk uji positif.
5. Kirim `START`, lalu `YA`. Pastikan consent khusus kartu tercatat, tautan satu kali muncul pada chat, dan kode Admin hanya tersedia di panel Admin.
6. Salin/lihat kode melalui panel Admin dan sampaikan secara terpisah ke penguji. Buka tautan pada halaman konfirmasi dan masukkan kode. Pastikan kartu baru terbit setelah validasi berhasil dan job Email/WhatsApp dibuat.
7. Pastikan job WhatsApp mengikuti jadwal queue, batas 50/hari, jeda tetap 30 menit/penerima dan status due hanya menjadi `simulasi-terkirim`, bukan `terkirim` provider.
8. Pada transaksi yang berhasil disahkan Amil, pastikan dua job dibuat bila kanal tersedia: Email dan WhatsApp. Buka masing-masing pada Kanal Pesan Demo dan pastikan lampiran menampilkan struk dengan QR yang sama seperti halaman struk transaksi; unduh PNG dan buka cetak/simpan PDF, lalu verifikasi token tetap `SIZISNUR|tenantId|transactionId|serial`.
9. Uji transaksi `pending`, dibatalkan, atau transaksi tanpa renderer QR. Pastikan job `transaction_receipt` tidak dibuat sebagai pesan teks tanpa lampiran. Cabut consent WhatsApp dan pastikan body serta attachment tidak terlihat di kanal WhatsApp, sementara Email tetap mengikuti job Email-nya sendiri.
8. Uji kode salah lima kali, kode/tautan kedaluwarsa, nomor person berubah, status survei berubah, `STOP`, serta token replay; semua harus menolak penerbitan kartu.
9. Uji fallback **Terbitkan Email/lokal** pada Mustahik lain dan pastikan tidak ada job WhatsApp.

## R. Validasi nama tenant-scoped dan penautan akun sosial — 4 Desember 2026

> Gunakan dataset sintetis atau akun uji. Nama dan skor kemiripan hanya mengundang konfirmasi, bukan bukti identitas. Jangan gunakan alamat/kontak warga sungguhan.

1. Pada lembaga A, buat person Muzakki dengan nama `Joko Pratama`, kontak dan alamat sintetis. Buat person kedua dengan nama lengkap yang sama tetapi kontak/alamat berbeda. Pastikan dialog konfirmasi menampilkan nama lengkap terdaftar, nomor WhatsApp/email tersamarkan, dan alamat yang disamarkan sebagian.
2. Pilih **Bukan orang yang sama** dan nama panggilan `Jo`. Simpan. Buat identitas ketiga dengan nama lengkap `Joko Pratama`; gunakan panggilan `Jo` lagi. Pastikan ditolak. Ulangi dengan `Joko A`; pastikan diterima.
3. Buat identitas `Jonatan Pratama` dan gunakan panggilan `Jo`. Pastikan dapat diterima karena nama lengkap berbeda. Pastikan aturan ini berlaku pada lembaga A saja: di lembaga B, nama panggilan yang sama boleh dipakai.
4. Uji kemiripan: variasikan kapitalisasi, aksen, tanda baca, spasi, salah ketik ringan, atau penambahan token nama. Pastikan kandidat yang terdeteksi memunculkan konfirmasi. Untuk hasil yang bukan orang sama, pilih Bukan orang yang sama dan pastikan nama panggilan diminta. Jangan mengasumsikan dua nama mirip adalah orang yang sama.
5. Uji batas tenant: buat nama sama di lembaga A dan B. Saat input di A, kandidat dari B tidak boleh ditampilkan atau memblokir nama panggilan di A.
6. Uji jalur Mustahik pada **Data Mustahik**. Gunakan nama yang sama/mirip dengan person yang sudah ada, periksa detail tersamarkan, lalu uji pilihan orang yang sama dan orang berbeda. Pastikan relasi survei/record Mustahik tidak dipindahkan diam-diam.
7. Uji pembuatan akun Panitia melalui **Akun & Peran**. Nama yang sama/mirip dengan person atau Panitia lain pada lembaga harus memunculkan konfirmasi. Jika berbeda, panggilan yang bentrok untuk nama lengkap sama harus ditolak; panggilan yang sama bagi nama lengkap berbeda boleh. Kontak tetap mengikuti validasi unik sesuai role yang sudah berlaku.
8. Login sebagai Muzakki mandiri yang belum memiliki membership. Daftarkan akun global dengan nama yang sama dengan person di lembaga A. Pastikan registrasi global tidak menampilkan pencarian tenant dan tidak membuat person/membership. Saat join ke lembaga A, pastikan dialog baru muncul. Uji orang yang sama (membership memakai person yang ditemukan) dan orang berbeda (person baru dengan nama panggilan valid).
9. Pada Formulir Publik lembaga A, selesaikan satu kanal verifikasi pilihan terlebih dahulu. Masukkan nama sama/mirip dengan record terdaftar walaupun kontak dan alamat berbeda. Pastikan konfirmasi muncul setelah OTP. Pilih record yang tepat atau buat person berbeda dengan nama panggilan yang valid; pastikan proses publik tetap tenant-scoped. Bila memilih orang yang sama, kontak/alamat/data keluarga lama harus tetap utuh karena OTP hanya membuktikan kontak yang diajukan.
10. Uji profil Muzakki/Panitia yang telah terhubung ke person: ubah nama menjadi sama dengan person lain dan pilih bahwa orangnya sama. Pastikan aplikasi tidak melakukan merge otomatis dan memberi pesan untuk peninjauan Admin; transaksi, kartu, membership dan riwayat lama harus tetap merujuk ID person asal.
11. Buka **Akun & Keamanan**. Ubah username dan pastikan format serta keunikan global; ubah nama dan alamat; ubah email/nomor WhatsApp. Pastikan perubahan memerlukan verifikasi satu kanal pilihan pada kontak akun yang telah terdaftar sebelumnya. Setelah OTP lolos, kontak baru tersimpan dengan status belum diverifikasi dan baru berubah status sesudah proses verifikasi kontak baru dijalankan.
12. Ubah password: masukkan password saat ini salah dan pastikan ditolak; ulangi dengan password saat ini benar, password baru minimal 12 karakter dengan huruf besar, huruf kecil, angka, dan simbol, konfirmasi cocok, lalu selesaikan OTP. Pastikan password baru dapat dipakai login dan password lama tidak lagi valid.
13. Pada **Akun & Keamanan**, tautkan Google, Facebook, dan Microsoft satu per satu melalui modal persetujuan OAuth2 simulasi PocketBase. Pastikan setelah menekan Setujui dan tautkan, metadata lokal berubah menjadi tertaut tanpa membuat challenge OTP. Pada login sosial, pilih akun lokal yang telah tertaut dan selesaikan persetujuan simulasi; tidak ada redirect, token, SDK, endpoint, atau server PocketBase sungguhan.
14. Pastikan tombol login **Microsoft** menggantikan Apple, dan tidak ada tombol Apple aktif pada form login. Pastikan login email/username/password yang sudah ada tetap berfungsi.
15. Jalankan `node tests/identity-validation.test.cjs`, `node tests/authentication.test.cjs`, `node tests/public-intake.test.cjs`, lalu `node --test tests/*.test.cjs`.

**Kriteria penerimaan:** deteksi nama hanya pada tenant aktif; konfirmasi selalu meminta keputusan manusia; nama panggilan unik untuk nama lengkap yang sama saja; akun Muzakki global tidak dicari sebelum join; Formulir Publik memeriksa setelah OTP walaupun kontak/alamat berbeda; perubahan person tidak menggabungkan record berelasi; akun profil/password melewati satu kanal verifikasi pilihan pada kontak yang telah terdaftar; dan penautan/login sosial tetap dinyatakan simulasi OAuth2 PocketBase sampai backend/provider aktif tersedia.


## R. ID Pendaftaran dan Kartu Mustahik untuk penerimaan zakat — 7 Desember 2026

1. Login sebagai Admin Lembaga, buat survei Mustahik baru, dan pastikan field **ID Pendaftaran** tampil read-only. Simpan survei; periksa enam digit awal sesuai tanggal lokal input (`DDMMYY`) dan empat digit berikutnya merupakan nomor urut otomatis. Buat record berikutnya pada hari dan lembaga yang sama untuk memastikan nomor urut bertambah; edit record lama dan pastikan ID tidak berubah.
2. Ubah status survei menjadi **Terverifikasi** melalui alur verifikasi yang ada. Pada direktori/Detail Mustahik, pastikan ID Pendaftaran terlihat dan aksi **Kartu** tersedia hanya setelah verifikasi.
3. Buka Kartu Mustahik. Periksa nama, ID Pendaftaran, asnaf, lembaga penerbit, dan QR. Unduh PNG serta buka Cetak / Simpan PDF; pastikan isi kartu dan QR merujuk record yang sama. Data kartu yang diterbitkan mencatat waktu dan Admin penerbit pada audit.
4. Siapkan alokasi yang disetujui dan batch yang memuat Mustahik tersebut, lalu tugaskan batch kepada akun Relawan. Login sebagai Relawan dan pilih batch tugas yang benar.
5. Scan QR pada Kartu Mustahik (kamera atau unggah gambar) atau masukkan ID Pendaftaran. Pastikan sistem menampilkan penerima, asnaf, dan nilai bantuan dari alokasi untuk konfirmasi. Kartu/ID dari lembaga lain, token dengan ID Pendaftaran yang tidak cocok, atau Mustahik di luar batch harus ditolak.
6. Konfirmasi penyerahan satu kali. Scan kembali penerima yang sama pada batch tersebut; pastikan sistem menolak pencatatan ganda. Pastikan pemindaian tidak dapat mengonfirmasi penyaluran tanpa aksi **Konfirmasi bantuan diterima**.
7. Ulangi pada record lama/backup V5. Pastikan ID yang belum ada dimigrasikan otomatis menggunakan tanggal pembuatan bila tersedia, ID yang sudah valid tidak berubah, dan impor database kembali memastikan ID terisi.

**Kriteria penerimaan:** ID dibuat sistem dan read-only, unik pada lembaga untuk tanggal yang sama, stabil saat edit, kartu hanya tersedia untuk Mustahik terverifikasi, serta QR/ID tetap melewati pemeriksaan tenant, batch tugas, dan duplikasi penyaluran Relawan.


## N. Validasi password progresif dan ikon provider — 9 Desember 2026

1. Pada registrasi Muzakki, ketik password secara bertahap. Pastikan indikator lima aturan berubah reaktif: minimal 12 karakter, huruf besar, huruf kecil, angka, dan simbol. Coba password yang hanya memenuhi sebagian aturan dan pastikan proses ditolak.
2. Penuhi semua aturan dan pastikan meter menunjukkan status kuat. Ubah kolom konfirmasi dan pastikan status cocok/tidak cocok berubah langsung.
3. Ulangi pemeriksaan pada pembuatan akun Panitia melalui **Akun & Peran**, penetapan password Admin awal dengan nomor WhatsApp yang terdaftar, penggantian password pertama, perubahan password pada **Akun & Keamanan**, dan pemulihan password setelah satu kanal verifikasi selesai.
4. Pastikan password baru yang kurang dari 12 karakter atau tidak memiliki salah satu kategori karakter ditolak oleh handler meskipun atribut/validasi browser dilewati. Pastikan password yang memenuhi semua aturan tetap melanjutkan alur OTP yang sudah ada.
5. Pastikan login dengan password existing tetap berfungsi; field password saat ini dan password login tidak menampilkan panel kekuatan password.
6. Pastikan ikon Google, Facebook, dan Microsoft tampil pada login serta **Akun tertaut & login cepat**. Verifikasi bahwa penautan/login tetap simulasi persetujuan OAuth2 PocketBase tanpa OTP dan tidak mengklaim koneksi OAuth aktual.

**Kriteria penerimaan:** seluruh jalur pembuatan/perubahan/reset menerapkan aturan password yang sama; hash PBKDF2, OTP, pemisahan role/tenant, dan alur bisnis lain tetap berfungsi tanpa perubahan.
