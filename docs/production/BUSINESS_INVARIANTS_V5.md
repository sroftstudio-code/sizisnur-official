# SiZisNur V5 — Business Invariants Baseline

Dokumen ini mencatat perilaku V5 yang harus dipertahankan selama migrasi dari browser prototype menuju backend. Ini adalah kontrak karakterisasi aplikasi, bukan pengganti pengesahan akuntansi, hukum, atau kebijakan syariah.

## 1. Identitas, tenant, dan periode

1. Setiap data operasional lembaga mempunyai `tenantId`; pembacaan dan perubahan harus dibatasi ke tenant aktif.
2. Akun Muzakki bersifat global dan dapat mempunyai membership per lembaga. Data person/kartu/membership tetap tenant-scoped.
3. Admin SiZisNur adalah akun platform terpisah (`platformAdmins`, `scope: 'platform'`), bukan Admin lembaga.
4. Satu periode aktif berlaku per lembaga.
5. `periods[].isRamadan` adalah klasifikasi eksplisit untuk periode baru. Data lama yang belum mempunyai flag tersebut memiliki migrasi kompatibilitas heuristik berdasarkan nama; jangan mengulang heuristik tersebut untuk periode baru.
6. ID historis, relasi, dan record lama tidak boleh diubah hanya untuk mempermudah migrasi tanpa pemetaan dan audit.

## 2. Role dan actor attribution

Role lembaga: `Admin`, `Pengurus`, `Operator`, `Amil`, `Bendahara`, `Relawan`, dan `Muzakki`.

- Operator melihat/mengelola transaksi yang dicatat olehnya; Operator tidak mengesahkan pembayaran.
- Amil melihat transaksi yang diinput atau disahkannya. Amil dapat mencari transaksi Pending tenant aktif melalui QR/nomor seri untuk verifikasi eksplisit, tanpa membuka daftar transaksi semua actor.
- Bendahara melihat transaksi terkait pekerjaan/setoran yang ditangani; antrean shift tertutup tanpa berita acara dapat diambil Bendahara lain. Agregat saldo jurnal tetap merupakan cakupan lembaga.
- Relawan hanya memperoleh akses ke batch/distribusi yang ditugaskan atau record yang mempunyai relasi eksplisit.
- Admin dan Pengurus mempunyai akses baca tenant-wide untuk data operasional yang ditetapkan.
- Pengurus bersifat read-only pada data operasional tertentu, tetapi mempunyai kewenangan keputusan yang secara eksplisit diberikan, misalnya approval alokasi dan peninjauan pelepasan correction hold.
- Atribusi actor memakai ID (`recordedBy`, `operatorId`, `handledBy`, `verifiedBy`, `createdBy`, `approvedBy`, dll.), bukan menebak dari label/inisial.

Aturan tersebut saat ini diimplementasikan dalam JavaScript V5. Backend harus mengulang validasi dari authenticated actor dan database; jangan mempercayai field actor/tenant yang dikirim browser.

## 3. Penerimaan dan rincian transaksi

### 3.1 Kombinasi kategori/media

Pada transaksi umum, maksimum tujuh kombinasi input unik:

1. Zakat Fitrah — uang
2. Zakat Fitrah — beras
3. Zakat Maal — uang
4. Zakat Profesi — uang
5. Fidyah — uang
6. Kafarat — uang
7. Infak/Sedekah — uang

Satu kombinasi hanya boleh muncul satu kali pada input pembayar. Media beras hanya berlaku untuk Zakat Fitrah. Untuk konteks Mustahik terverifikasi pada input konter, kategori yang tersedia hanya Fidyah, Kafarat, dan Infak/Sedekah; aturan tiga kombinasi ini tidak boleh tertukar dengan batas umum tujuh.

### 3.2 Kalkulasi dan kelebihan

- Jika kewajiban sebuah rincian lebih besar dari nol, pembayaran pada rincian tersebut minimal harus sama dengan kewajibannya.
- Kelebihan dari satu kategori tidak boleh menutup kekurangan kategori lain.
- Pembayaran di atas kewajiban positif hanya dapat dilanjutkan setelah selisih dialihkan menjadi Infak/Sedekah pada media yang sama.
- Kewajiban bernilai nol tidak menghasilkan kelebihan atau alokasi otomatis.
- Kelebihan yang dialihkan merupakan rincian turunan pembukuan, bukan kombinasi input tambahan untuk batas tujuh.
- Validasi harus dijalankan ulang saat submit, bukan hanya ketika form berubah.

### 3.3 Tanggungan keluarga dan jiwa Fitrah

- Tanggungan keluarga opsional tersimpan pada person per lembaga.
- Mode bernama menyimpan nama dan hubungan anggota; mode privat menyimpan jumlah saja.
- Bila tanggungan tidak tersedia, fallback prototype adalah satu jiwa.
- Total jiwa pada baris Fitrah uang dan beras harus sama dengan total tanggungan untuk transaksi Muzakki yang relevan; total lintas media, bukan nilai per baris, yang harus cocok.
- Tanggungan tidak digunakan pada transaksi Mustahik.

### 3.4 Lifecycle penerimaan

- Kanal petugas, mandiri Muzakki, dan formulir publik membuat transaksi `pending`.
- QR/struk Pending adalah rencana pembayaran, bukan bukti bahwa pembayaran telah diterima.
- Amil memeriksa identitas, rincian, akad/prosedur, serta penerimaan fisik sebelum pengesahan.
- Status `paid` merepresentasikan pembayaran yang telah disahkan Amil; status itu belum berarti lulus rekonsiliasi Bendahara.
- Pending dapat ditolak dengan alasan sebelum terikat shift/setoran; record tidak dihapus.
- Transaksi yang telah diproses (`paid`, `disetor`, `kas_diterima`, `terverifikasi`) tidak ditolak melalui jalur penolakan Pending; gunakan Koreksi Terkendali.
- Pending berakhir maksimal dua jam dari waktu dibuat atau pada saat periode ditutup, mana yang lebih dahulu, sesuai karakterisasi prototype yang tercatat.
- Pembatasan satu transaksi aktif per identitas/periode harus tetap diuji lintas kanal.

## 4. Shift, setoran, dan rekonsiliasi

1. Transaksi yang disahkan Amil harus dikaitkan dengan actor/shift yang sesuai.
2. Berita acara setoran dibuat setelah shift Amil ditutup.
3. Nilai harapan setoran dihitung dari transaksi yang termasuk dalam shift/berita acara.
4. Tahap 1 mencatat penerimaan kas dan beras fisik aktual; selisih tidak boleh disamarkan.
5. Tahap 2 memeriksa mutasi rekening dan/atau saldo logistik/beras secara terpisah.
6. Status setoran yang dipakai V5 meliputi `menunggu`, `selisih`, `kas_diterima`, `selisih_bank`, dan `terverifikasi`.
7. Nilai fisik, mutasi rekening, referensi, dan catatan pemeriksaan yang telah disimpan tidak otomatis ditimpa saat nilai harapan berubah.
8. Jurnal dasar setoran hanya boleh tercatat satu kali. Verifikasi ulang harus idempotent.

## 5. Koreksi terkendali dan buku sumber dana

1. `transactions.lines` adalah rincian sumber dan tidak ditimpa oleh koreksi.
2. Pengajuan baru menyimpan `categoryTargets`; saat persetujuan sistem menghitung `categoryDeltas` dari buku kategori efektif terkini.
3. Total kategori uang harus sama dengan total efektif uang; total beras harus sama dengan total efektif beras.
4. Beras hanya sah pada Zakat Fitrah.
5. Perpindahan kategori harus eksplisit melalui delta kategori.
6. Pemohon koreksi adalah Amil atau Operator; Bendahara meninjau/memutuskan.
7. Satu transaksi hanya boleh mempunyai satu pengajuan koreksi berstatus menunggu.
8. Pemohon dapat membatalkan hanya pengajuannya sendiri yang masih menunggu, dengan alasan.
9. Keputusan selesai tidak dapat diubah/diulang; koreksi balik membutuhkan pengajuan baru.
10. Koreksi historis agregat yang belum memiliki pemetaan kategori tidak boleh ditebak dan tidak menjadi saldo kategori sampai dipetakan dari bukti dengan audit.
11. Jurnal penyesuaian uang/beras tetap agregat; subbuku kategori memakai category deltas. Jangan mencatat delta kategori sebagai jurnal kas kedua yang menggandakan pencatatan.
12. Bila saldo kategori yang sudah dialokasikan berkurang, alokasi terdampak mendapat `correctionHold`. Pelepasan membutuhkan verifikasi Bendahara dan tinjauan Pengurus dari akun berbeda, tidak ada pemetaan yang tertunda, dan saldo cukup untuk seluruh komitmen.
13. Histori penyaluran yang sudah tercatat tidak dihapus atau ditulis ulang oleh koreksi.

## 6. Saldo dan distribusi

- Saldo sumber dana dihitung dari transaksi tenant/periode yang terkait dengan berita acara setoran `terverifikasi`.
- Saldo tersedia per kategori = penerimaan terverifikasi kategori dikurangi komitmen alokasi aktif kategori itu.
- Saldo satu kategori tidak dapat menutup kategori lainnya.
- Enam subbuku sumber yang tetap terpisah: Zakat Fitrah, Zakat Maal, Zakat Profesi, Fidyah, Kafarat, Infak/Sedekah.
- Sumber internal alokasi: Zakat Fitrah (hanya periode Ramadhan), Fidyah, dan Kafarat. Zakat Maal, Zakat Profesi, dan Infak/Sedekah disimpan/diarsipkan terpisah, bukan dialokasikan internal melalui workflow prototype.
- Hanya Mustahik `terverifikasi` yang dapat dipilih.
- Fitrah dapat dialokasikan kepada delapan asnaf; Fidyah dan Kafarat hanya kepada Fakir/Miskin.
- Validasi eligibility harus berulang saat draft, submit approval, approval, pembentukan batch, dan konfirmasi distribusi.
- Batch/distribusi tidak boleh dikonfirmasi dua kali; Relawan hanya boleh bertindak atas tugasnya.
- Pembagian rata adalah asumsi demonstrasi yang belum menjadi formula resmi stakeholder.

## 7. Audit, QR, dan kanal publik

- Perubahan penting harus mempunyai actor, waktu, alasan/konteks, dan histori.
- Hash chain audit di localStorage hanya alat deteksi lokal; bukan immutable evidence atau tanda tangan server.
- QR kartu mengidentifikasi membership Muzakki per lembaga dan berbeda dari QR transaksi Pending.
- QR transaksi tidak membuktikan uang/beras telah diterima.
- Public portal hanya boleh menampilkan aggregate/field yang diizinkan; tidak membuka PII, transaksi lintas tenant, atau identifier internal yang tidak diperlukan.
- Notifikasi lokal bukan bukti pesan benar-benar terkirim melalui email/WhatsApp.

## 8. Sumber kontrak dan test karakterisasi

- `pb_public/docs/KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md`
- `pb_public/docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md`
- `pb_public/docs/IMPLEMENTASI_REVISI_ACTOR.md`
- `pb_public/docs/INPUT_TRANSAKSI_TERPADU.md`
- `pb_public/docs/KOREKSI_TERKENDALI_DAN_REKONSILIASI.md`
- `pb_public/docs/KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md`
- `pb_public/docs/SKENARIO_UAT.md`
- Test terkait tercantum dalam `SPRINT_0_BASELINE.md`.

Jika dokumen keputusan stakeholder berbeda dari perilaku kode, jangan menyelesaikannya dengan asumsi. Catat discrepancy, minta keputusan pemilik proses, dan tambahkan test karakterisasi sebelum perubahan.
