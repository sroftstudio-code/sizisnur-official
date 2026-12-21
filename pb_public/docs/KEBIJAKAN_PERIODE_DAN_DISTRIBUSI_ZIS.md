# Kebijakan Periode Ramadhan dan Penyaluran Dana ZIS

**Status:** implementasi pada prototype SiZisNur untuk mengikuti aturan operasional yang diminta stakeholder. Dokumen ini menjelaskan perilaku sistem; bukan fatwa atau pengganti pengesahan kebijakan syariah lembaga.

## 1. Klasifikasi periode

Saat Admin Lembaga membuat draf periode, Admin wajib memilih salah satu klasifikasi berikut sebelum menyimpan:

- **Di dalam bulan Ramadhan** — periode diberi label `Ramadhan` pada daftar periode, dashboard utama, riwayat transaksi, tampilan layanan publik, pilihan periode laporan, dan identitas arsip.
- **Di luar bulan Ramadhan** — periode tidak mendapatkan label Ramadhan.

Pilihan disimpan sebagai atribut boolean `periods[].isRamadan` dan tidak disimpulkan dari nama periode yang baru dibuat. Ketika draf diaktifkan, aturan transaksi dan distribusi membaca atribut tersebut. Periode aktif tetap mengikuti batas satu periode aktif per lembaga yang sudah ada.

### Kompatibilitas data lama

Pada saat database prototype lama dibuka, periode yang belum memiliki `isRamadan` dimigrasikan satu kali. Nama periode yang mengandung kata `ramadan` atau `ramadhan` (tanpa membedakan huruf besar/kecil) diklasifikasikan sebagai Ramadhan; nama lainnya diklasifikasikan sebagai di luar Ramadhan. Karena migrasi historis ini hanya heuristik berbasis nama, Admin perlu meninjau periode lama yang namanya tidak secara jelas menunjukkan konteks Ramadhan. Periode baru tidak memakai heuristik dan selalu meminta pilihan eksplisit.

## 2. Ketersediaan jenis dana pada penerimaan

| Jenis dana | Periode Ramadhan | Periode di luar Ramadhan | Tindakan setelah tercatat |
|---|---|---|---|
| Zakat Fitrah (uang/beras) | Tersedia | Tidak ditampilkan dan ditolak saat validasi | Dapat dialokasikan dan disalurkan internal kepada seluruh asnaf yang memenuhi status verifikasi |
| Fidyah | Tersedia | Tersedia | Dapat dialokasikan dan disalurkan internal hanya kepada Fakir dan Miskin |
| Kafarat | Tersedia | Tersedia | Dapat dialokasikan dan disalurkan internal hanya kepada Fakir dan Miskin |
| Zakat Maal | Tersedia | Tersedia | Dicatat dan diarsipkan pada periode; penyaluran di luar sistem |
| Zakat Profesi | Tersedia | Tersedia | Dicatat dan diarsipkan pada periode; penyaluran di luar sistem |
| Infak/Sedekah | Tersedia | Tersedia | Dicatat dan diarsipkan pada periode; penyaluran di luar sistem |

Ketentuan Zakat Fitrah diterapkan pada formulir Operator/Amil, Layanan Mandiri Muzakki, dan Formulir Publik melalui pembangun formulir serta validasi transaksi bersama. Karena itu, menyisipkan payload Fitrah secara manual pada periode di luar Ramadhan juga ditolak. Di luar Ramadhan, lima kategori selain dua kombinasi Fitrah tetap tersedia.

## 3. Kelayakan penerima distribusi internal

Hanya Mustahik berstatus `terverifikasi` yang dapat dipilih. Selain pemeriksaan status tersebut, kelayakan didasarkan pada kategori sumber dana:

| Sumber dana | Asnaf yang diperbolehkan |
|---|---|
| Zakat Fitrah | Seluruh delapan asnaf: Fakir, Miskin, Amil, Mualaf, Riqab, Gharimin, Fisabilillah, dan Ibnu Sabil |
| Fidyah | Fakir dan Miskin saja |
| Kafarat | Fakir dan Miskin saja |
| Zakat Maal, Zakat Profesi, Infak/Sedekah | Tidak ada distribusi internal; hanya arsip periode |

Pemeriksaan kategori dan asnaf dilakukan pada saat menyusun alokasi, mengirim alokasi untuk persetujuan, keputusan persetujuan, pembentukan batch, serta konfirmasi penyaluran oleh Relawan. Kelayakan tidak cukup hanya diperiksa pada antarmuka pemilihan penerima.

## 4. Saldo sumber dana dan pencegahan pencampuran

Buku sumber dana menghitung penerimaan **per kategori** dari seluruh transaksi tenant/periode yang terkait dengan berita acara Bendahara berstatus `terverifikasi`. Perhitungan ini tidak bergantung pada daftar transaksi yang sedang terlihat oleh role tertentu, sehingga Bendahara dan Pengurus membaca basis saldo yang sama. Setiap kategori menyimpan saldo uang tersendiri; saldo beras hanya dicatat pada Zakat Fitrah. Nilai yang telah dikomitmenkan pada alokasi aktif dikurangkan dari kategori yang sama. Saldo satu kategori tidak dapat menutup kebutuhan kategori lain.

Buku sumber dana menampilkan keenam kategori secara terpisah: Zakat Fitrah, Zakat Maal, Zakat Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Zakat Maal, Zakat Profesi, dan Infak/Sedekah tetap memiliki saldo sumber yang dapat ditelusuri, tetapi tidak masuk saldo alokasi internal. Dengan demikian, arsip-only tidak berarti bercampur atau hilang dari pencatatan.

- Zakat Fitrah hanya menjadi saldo internal bila periode bertanda Ramadhan. Media beras hanya didukung untuk Fitrah.
- Fidyah dan Kafarat mempunyai saldo masing-masing dan hanya mendukung distribusi uang.
- Zakat Maal, Zakat Profesi, dan Infak/Sedekah tetap menjadi subbuku sumber dana terpisah, tetapi penyalurannya dilakukan di luar alokasi internal prototype.
- Penerimaan yang belum terkait setoran `terverifikasi` belum dihitung sebagai saldo sumber dana tersedia.
- Alokasi historis yang tidak memiliki kategori sumber dana yang dapat dibuktikan tidak ditebak. Sistem menandainya untuk pemeriksaan dan menahan batch baru sampai ditinjau.
- Referensi alokasi workbook lama tetap dibedakan dari alokasi internal berkategori sumber dana dan tidak dapat diproses menjadi batch distribusi baru tanpa pemetaan yang sah.

## 5. Koreksi per kategori dan perlindungan dana terikat

Setiap koreksi baru membawa target nominal untuk setiap kategori/media, bukan hanya total uang/beras. Sistem menghitung delta terhadap buku sumber dana efektif saat pengajuan ditinjau dan menyimpan `categoryDeltas` pada permintaan koreksi yang disetujui. Penjumlahan semua kategori uang dan beras wajib sama persis dengan total efektif transaksi; media beras hanya sah untuk Zakat Fitrah. Dana tidak dapat dipindahkan antar kategori secara implisit atau hanya melalui perubahan total agregat.

Persetujuan koreksi mengubah subbuku kategori melalui delta, tanpa menimpa `transactions.lines` dan tanpa menggandakan jurnal agregat. Penyesuaian kategori tidak boleh ditambahkan lagi sebagai jurnal kas terpisah yang menggandakan debit/kredit agregat; sumber rinciannya adalah subbuku koreksi.

Jika suatu koreksi mengurangi saldo kategori yang sudah memiliki alokasi aktif, alokasi terkait diberi `correctionHold`. Hold menghentikan pengajuan/pembentukan batch dan konfirmasi penyaluran lanjutan. Pelepasan memerlukan verifikasi Bendahara, peninjauan Pengurus dari akun berbeda, tidak adanya buku kategori yang belum dipetakan, serta kecukupan saldo kategori terhadap seluruh komitmen. Penyaluran yang telah tercatat tetap menjadi histori dan tidak dihapus. Jika dana sudah tersalurkan, koreksi tidak boleh menulis ulang penyaluran; penyelesaian selisih perlu keputusan dan pencatatan lanjutan sesuai kebijakan lembaga.

Koreksi historis yang hanya memiliki delta agregat (tanpa rincian kategori) berstatus belum dipetakan dan tidak dimasukkan ke saldo per kategori. Bendahara wajib memetakan nominal efektif per kategori berdasarkan bukti sumber. Pemetaan harus berjumlah sama dengan total efektif, dicatat dengan aktor/waktu/audit, dan tidak boleh ditebak oleh sistem. Pengajuan lama yang masih menunggu tetapi hanya memuat total tidak dapat disetujui; pemohon harus mengajukan ulang per kategori.

## 6. Data arsip periode

Penerimaan Maal, Profesi, dan Infak/Sedekah tetap menjadi rincian transaksi periode dan ikut dalam ekspor arsip periode. Sistem tidak membuat rencana distribusi atau batch internal untuk ketiga kategori tersebut. Penyaluran yang dilakukan lembaga secara terpisah di luar sistem tidak boleh dianggap sebagai realisasi batch Relawan di prototype.

Ekspor arsip memuat klasifikasi periode di metadata workbook. Label periode juga digunakan pada tampilan terkait sehingga konteks Ramadhan tetap terlihat saat pengguna berpindah dari dashboard ke riwayat atau arsip.

## 7. Validasi dan pengujian

Pengujian otomatis yang relevan:

- `tests/period-draft-delete.test.cjs` — pilihan klasifikasi wajib, penyimpanan atribut, label periode dan dashboard.
- `tests/ramadan-fund-policy.test.cjs` — ketersediaan kategori, delapan asnaf Fitrah, pembatasan Fidyah/Kafarat, penolakan Fitrah di luar Ramadhan, dan pemisahan saldo kategori.
- `tests/correction-reconciliation.test.cjs` — koreksi per kategori, tie-out total, subbuku sumber dana tenant-wide, pemetaan koreksi lama, penahanan alokasi yang terdampak, tinjauan dua peran, dan validasi asnaf saat penyaluran.
- `tests/transaction-calculator.test.cjs`, `tests/transaction-line-adaptivity.test.cjs`, dan `tests/public-intake.test.cjs` — form serta validasi pada kanal transaksi.
- `tests/mustahik-registration-card.test.cjs` — keterkaitan penerima Mustahik dengan alur penyaluran.

Jalankan seluruh suite dengan:

```bash
node --test tests/*.test.cjs
```

## 8. Batas penggunaan

Project ini masih prototype berbasis penyimpanan browser lokal (`localStorage`). Kebijakan di atas mengendalikan business logic prototype, bukan pembukuan server terpusat atau bukti penyaluran di lapangan. Sebelum dipakai untuk dana riil, lembaga harus mengesahkan ketentuan asnaf, tarif, tata kelola dana terikat, metode serah-terima eksternal, audit, dan otorisasi bersama pihak berwenang. Backend produksi juga harus menerapkan ulang semua validasi ini secara server-side; validasi browser saja tidak cukup.
