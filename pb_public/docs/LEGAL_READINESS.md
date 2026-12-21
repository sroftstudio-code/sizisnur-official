# Checklist Kesiapan Hukum, Privasi dan Keamanan SiZisNur

**Status:** dokumen persiapan prototype, bukan pendapat hukum, audit kepatuhan, izin operasional, atau sertifikasi keamanan.

## Rujukan primer untuk ditelaah

1. [UU Nomor 23 Tahun 2011 tentang Pengelolaan Zakat — JDIH BPK](https://peraturan.bpk.go.id/Details/39267/uu-no-23tahun-2011). JDIH BPK menampilkan status berlaku dan ruang lingkup pengumpulan, pendistribusian, pendayagunaan, pelaporan, pembinaan serta pengawasan zakat.
2. [PP Nomor 14 Tahun 2014 tentang Pelaksanaan UU 23/2011 — JDIH BPK](https://peraturan.bpk.go.id/Details/5451/pp-no-14-tahun-2014). JDIH BPK menampilkan status berlaku sebagai peraturan pelaksanaan pengelolaan zakat.
3. [UU Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi — JDIH BPK](https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022). JDIH BPK menampilkan status berlaku. Periksa juga putusan pengujian materi yang ditautkan pada laman tersebut dan peraturan pelaksana terbaru.

Rujukan di atas adalah titik awal pemeriksaan. Pengurus dan penasihat hukum perlu memastikan peraturan pelaksana, putusan pengadilan, ketentuan BAZNAS, ketentuan daerah, serta kebijakan terbaru yang relevan sebelum operasional.

## Checklist tata kelola zakat dan UPZ

- Pastikan bentuk organisasi, kewenangan penghimpunan dan status UPZ atau bentuk kerja sama dengan BAZNAS sesuai ketentuan yang berlaku.
- Tetapkan pihak yang bertanggung jawab atas penghimpunan, penyimpanan, pendistribusian, pendayagunaan, pelaporan dan pengawasan.
- Sahkan kebijakan per jenis dana, termasuk zakat, infak, sedekah, fidyah, kafarat, dana terikat, serta persediaan beras.
- Tetapkan prosedur penerimaan, serah terima, rekonsiliasi, koreksi, approval, distribusi, bukti penerimaan, laporan dan audit.
- Minta persetujuan pihak berwenang atas nisab, kadar, lafaz akad, doa, kriteria mustahik, formula penyaluran dan materi keagamaan.
- Sepakati skema, akun, periode, format, jadwal, otorisasi dan mekanisme koreksi untuk laporan bulanan BAZNAS.

## Checklist pelindungan data pribadi

- Identifikasi pengendali dan prosesor data serta tujuan dan dasar pemrosesan setiap kategori data.
- Terapkan minimisasi data. Hindari mengumpulkan NIK atau informasi lain jika tidak benar-benar dibutuhkan.
- Berikan pemberitahuan privasi yang mudah dipahami dan simpan bukti persetujuan jika persetujuan menjadi dasar pemrosesan.
- Atur akses subjek data, koreksi, retensi, penghapusan, pengungkapan, transfer, dan penanganan permintaan.
- Lakukan penilaian dampak pelindungan data bila pemrosesan berisiko tinggi atau diwajibkan.
- Siapkan prosedur insiden dan pemberitahuan kebocoran sesuai ketentuan yang berlaku.
- Ikat penyedia hosting, notifikasi, monitoring dan layanan lain dengan perjanjian pemrosesan data serta kontrol akses yang sesuai.

## Checklist keamanan teknis sebelum go-live

- Bangun backend dan basis data dengan isolasi lembaga pada query dan policy server-side.
- Gunakan autentikasi kuat, MFA untuk role kritis, pengelolaan sesi, rate limiting, pemulihan akun dan pencabutan perangkat.
- Terapkan validasi input server-side, CSRF protection, pengamanan XSS, CSP, secure headers, secret management dan dependency scanning.
- Enkripsi koneksi TLS dan data sensitif saat tersimpan dengan pengelolaan kunci yang terpisah.
- Terapkan audit append-only pada server, timestamp tepercaya, jejak approval, idempotensi serta dual control untuk koreksi.
- Siapkan backup terenkripsi, retensi, uji restore, disaster recovery, monitoring, alert dan prosedur respons insiden.
- Rancang sinkronisasi offline dengan konflik, idempotency key, batas perangkat, re-authentication, enkripsi penyimpanan lokal dan rekonsiliasi server.
- Jalankan threat modeling, secure code review, penetration test, uji aksesibilitas, uji beban dan UAT.

## Batas prototype saat ini

Project yang disertakan adalah front-end statis. `localStorage`, pembatasan menu JavaScript dan rantai hash di browser tidak menyediakan autentikasi, enkripsi, kontrol akses kuat, isolasi lembaga, audit immutable, ataupun kepatuhan hukum. Data demo tidak boleh diganti dengan data pribadi atau transaksi sesungguhnya.

## Pertimbangan tata kelola kartu Muzakki dan kontak unik — 1 Desember 2026

Perubahan prototype menambahkan kartu identitas keanggotaan yang terikat pada satu Lembaga. Kartu menampilkan nama, identitas/kode Muzakki, nama lembaga, status, dan QR; ia bukan kuitansi atau bukti pembayaran. QR harus diperlakukan sebagai identifier privat karena dapat mengungkap keterkaitan person dengan suatu Lembaga ketika dipindai.

Aturan prototype saat ini menolak penggunaan nomor HP atau email yang sama oleh dua person pada tenant yang sama, setelah normalisasi. Akun global dapat bergabung ke beberapa tenant dan masing-masing membership menerbitkan kartu sendiri. Pembatasan ini membantu hasil pencarian tetap deterministik, tetapi belum merupakan kebijakan legal/final untuk keluarga yang berbagi satu nomor, orang tua/wali yang mengurus anggota keluarga, pengguna tanpa HP/email pribadi, atau kontak yang berubah/hilang.

Sebelum go-live, stakeholder dan penasihat hukum harus menetapkan setidaknya: dasar dan tujuan pemrosesan kontak; apakah nomor/email wajib unik atau ada exception wali/keluarga; metode verifikasi dan approval exception; perubahan kontak serta riwayatnya; masa berlaku kartu, kehilangan, cetak ulang, penonaktifan dan penerbitan ulang; data yang termuat pada QR; siapa yang boleh menerbitkan dan mengakses kartu; persetujuan kanal notifikasi; retensi pesan/gambar/QR; prosedur hak subjek data; provider WhatsApp/email; serta penanganan komplain dan insiden penyalahgunaan kartu.

Implementasi lokal sekarang hanya mensimulasikan delivery pesan pada browser. Produksi perlu backend, token opaque/signed yang terikat tenant dan dapat dicabut, validasi server-side, log pemindaian yang proporsional, enkripsi, kontrol akses dan audit, provider pesan dengan status delivery yang sah, attachment kartu yang dilindungi, serta prosedur consent dan penghapusan. Jangan menggunakan kartu/QR prototype untuk verifikasi identitas atau pembayaran nyata.


## Tanggungan keluarga pada identitas Muzakki — keputusan fungsional 3 Desember 2026

Stakeholder telah memutuskan input tanggungan keluarga yang opsional pada person Muzakki per Lembaga dengan dua metode: nama lengkap + hubungan anggota, atau jumlah saja tanpa nama. Implementasi berada pada Data Muzakki/registrasi konter, Input Transaksi Konter untuk identitas baru, dan Formulir Publik. Registrasi akun Muzakki global tidak menambah input tersebut; akun mandiri tetap mengelola keluarga pada Layanan Mandiri → Data keluarga tanggungan. Jumlah tersimpan digunakan untuk menyelaraskan total jiwa Zakat Fitrah lintas rincian uang/beras.

Keputusan fungsional tersebut **bukan** pengesahan legal untuk pemrosesan data keluarga dalam skala produksi. Sebelum go-live, pemilik proses dan penasihat hukum tetap perlu menetapkan tujuan dan dasar pemrosesan, pemberitahuan khusus, minimisasi data, siapa yang boleh melihat/mengubah, pencatatan akses, koreksi dan penghapusan, masa retensi, kontrol ekspor/cadangan, enkripsi, serta proses hak subjek data. Beri perhatian lebih pada mode bernama karena mencatat nama dan hubungan anggota keluarga. Mode jumlah saja mengurangi rincian identitas yang dikumpulkan, tetapi tetap merupakan data yang terhubung ke identitas person. Semua nilai di prototype saat ini berada di `localStorage`; gunakan data sintetis saja.

Keputusan fitur tanggungan ini jangan disamakan dengan kebijakan **kontak keluarga bersama/wali**. Aturan unik HP/email per person pada tenant sama tetap berlaku di prototype; pengecualian kontak bersama, verifikasi wali, serta kontak alternatif masih memerlukan keputusan dan pengamanan tersendiri.
