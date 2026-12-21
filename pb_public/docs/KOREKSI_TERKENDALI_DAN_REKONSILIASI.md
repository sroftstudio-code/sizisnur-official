# Koreksi Terkendali, Rekonsiliasi, dan Buku Sumber Dana per Kategori

## Tujuan dan prinsip pemisahan dana

Setiap jenis penerimaan merupakan sumber dana tersendiri. Nilai Zakat Fitrah, Zakat Maal, Zakat Profesi, Fidyah, Kafarat, dan Infak/Sedekah tidak boleh saling menutup atau digabung dalam satu saldo yang dapat dipakai lintas kategori. Karena itu, rekonsiliasi kas/rekening pada tingkat total hanya membuktikan jumlah yang diterima; **buku sumber dana per kategori** tetap menjadi dasar kepemilikan dan peruntukan dana.

Koreksi tidak menimpa baris `transactions.lines` atau nilai transaksi sumber. Pengajuan koreksi baru menyimpan target nominal masing-masing kategori dan media. Bendahara memeriksa delta per kategori sebelum menyetujui. Penjumlahan kategori uang harus sama dengan `effectiveTotals(tx).money`; penjumlahan beras harus sama dengan `effectiveTotals(tx).rice`. Media beras hanya sah untuk Zakat Fitrah. Perubahan antar kategori harus dinyatakan secara eksplisit, bukan disimpulkan dari delta total.

## Model data

- `transactions.lines` tetap menjadi rincian transaksi asal yang immutable dari sisi alur koreksi.
- `corrections.categoryTargets` menyimpan target nominal yang diajukan untuk setiap kategori/media.
- Saat Bendahara menyetujui, sistem menghitung `corrections.categoryDeltas` dari buku kategori efektif terkini. Setiap delta memiliki `category`, `type` (`uang`/`beras`), dan `delta`.
- `deltaMoney` dan `deltaRice` tetap tersedia sebagai ringkasan agregat agar total transaksi, berita acara, dan jurnal tetap kompatibel.
- `effectiveCategoryLedger(tx)` membangun buku kategori efektif dari rincian asal, override pemetaan koreksi lama (bila ada), dan seluruh koreksi kategori yang disetujui. Hasil harus sama dengan total efektif agregat dan tidak boleh memiliki kategori tidak dikenal, saldo negatif, atau beras non-Fitrah.
- `reconciledCategorySourceBalances(periodId)` menghitung penerimaan kategori dari seluruh transaksi tenant/periode yang tertaut ke berita acara berstatus `terverifikasi`. Query tidak bergantung pada transaksi yang terlihat oleh role aktif, sehingga Bendahara dan Pengurus menggunakan dasar yang sama.

Enam kategori ditampilkan pada subbuku sumber dana. Zakat Maal, Zakat Profesi, dan Infak/Sedekah tetap dicatat dan memiliki saldo historis terpisah, tetapi tidak menjadi sumber alokasi internal. Alokasi internal hanya menggunakan Zakat Fitrah (periode Ramadhan), Fidyah, dan Kafarat sesuai `docs/KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md`.

## Alur dan kewenangan

1. **Amil atau Operator mengajukan.** Transaksi harus berada pada status yang dapat dikoreksi (`paid`, `disetor`, `kas_diterima`, atau `terverifikasi`). Pemohon mengisi target untuk setiap kategori/media serta alasan. Nominal negatif, kategori/media tidak sah, beras selain Fitrah, total kategori yang tidak sama dengan total efektif, pengajuan tanpa perubahan, dan pengajuan kedua yang masih menunggu ditolak.
2. **Bendahara meninjau.** Bendahara melihat nilai efektif kini, target per kategori, delta per kategori, total uang/beras, dan alasan. Persetujuan memvalidasi ulang sumber data dan menghitung delta dari buku kategori efektif terkini, bukan hanya snapshot saat pengajuan dibuat. Pengajuan lama yang hanya memuat total tanpa target kategori tidak dapat disetujui; pemohon harus mengajukan ulang setelah data sumber dipetakan.
3. **Keputusan dan audit.** Persetujuan/penolakan menyimpan aktor, waktu, status, catatan, dan delta kategori. Penolakan tidak mengubah saldo. Satu transaksi hanya boleh memiliki satu pengajuan berstatus menunggu.
4. **Pembatalan oleh pemohon.** Amil/Operator hanya dapat menarik permintaan miliknya sendiri selama status masih `menunggu`; alasan wajib. Pembatalan tidak mengubah nominal, berita acara, subbuku, atau jurnal. Koreksi yang sudah diputuskan tidak dapat dihapus atau dibatalkan; koreksi balik memerlukan pengajuan baru.

Status koreksi: `menunggu` → `disetujui`, `ditolak`, atau `dibatalkan`. Pengajuan yang sudah selesai tidak dapat diputuskan ulang.

## Dampak pada berita acara dan jurnal agregat

Ketika koreksi disetujui, nominal harapan (`declaredMoney` dan `declaredRice`) pada berita acara terkait dihitung ulang berdasarkan total efektif transaksi. Nilai aktual kas/beras, mutasi rekening/logistik, nomor referensi, dan catatan pemeriksaan yang telah dimasukkan tidak otomatis ditimpa. Bila nilai baru tidak lagi cocok, tahap terkait dibuka ulang untuk pemeriksaan dan pencatatan hasil aktual terbaru.

| Kondisi setelah nilai harapan dihitung ulang | Status setoran | Tahap berikutnya |
|---|---|---|
| Nilai fisik belum pernah dicatat | `menunggu` | Tahap 1 — kas fisik |
| Nilai fisik berbeda dari nilai harapan terbaru | `selisih` | Ulangi Tahap 1 |
| Fisik cocok, rekening belum dicatat | `kas_diterima` | Tahap 2 — rekening/logistik |
| Fisik cocok, rekening lama berbeda | `selisih_bank` | Ulangi Tahap 2 |
| Fisik dan rekening cocok | `terverifikasi` | Selesai; jurnal dasar dipastikan tercatat satu kali |

Jurnal dasar setoran (`ZIS-IN` dan `ZIS-RICE-IN`) mencatat nilai transaksi asal. Jurnal koreksi (`ADJ+`/`ADJ-` dan `ADJ-RICE+`/`ADJ-RICE-`) mencatat delta agregat uang dan beras secara terpisah. Jurnal delta agregat **tidak ditambahkan lagi sebagai debit/kredit per kategori**, karena akan menggandakan pencatatan kas; rincian sumber kategori disajikan pada subbuku dari `categoryDeltas`. Total jurnal dasar + delta agregat harus sama dengan total efektif. Verifikasi ulang setoran idempoten dan tidak membuat jurnal dasar duplikat.

## Saldo tersedia, komitmen, dan penahanan alokasi

Untuk tiap kategori internal:

`Saldo tersedia kategori = penerimaan terverifikasi kategori − seluruh komitmen alokasi aktif kategori tersebut`.

Komitmen dihitung hanya terhadap kategori yang sama. Jika koreksi mengurangi kategori yang sudah memiliki alokasi aktif, setiap alokasi terdampak diberi `correctionHold`. Sistem menahan pengajuan/persetujuan lanjutan, pembuatan batch baru, dan konfirmasi Relawan pada alokasi tersebut.

Pelepasan hold memerlukan semua kondisi berikut:

- Bendahara menyelesaikan pemeriksaan dan memberi catatan;
- Pengurus meninjau setelah Bendahara, menggunakan akun yang berbeda;
- seluruh koreksi historis pada buku sumber sudah dipetakan dan buku kategori valid;
- saldo kategori mencukupi seluruh komitmen setelah koreksi.

Jika saldo kategori kurang, hold tidak dapat dilepas. Alokasi perlu disesuaikan melalui prosedur yang sah dan tercatat; dana dari kategori lain tidak boleh dipakai menutup kekurangan. Penyaluran yang sudah tercatat tidak diubah atau dihapus. Koreksi terhadap dana yang telah tersalurkan memerlukan penyelesaian lanjutan yang disepakati lembaga, bukan penulisan ulang histori penerima.

## Pemetaan koreksi historis yang hanya memiliki total

Koreksi yang disetujui pada versi sebelumnya mungkin hanya memiliki `deltaMoney`/`deltaRice` tanpa `categoryDeltas`. Sistem menandainya sebagai belum dipetakan, tidak memasukkannya ke saldo kategori, dan menahan pembuatan alokasi baru. Bendahara perlu membuka tindakan pemetaan kategori dan memasukkan nominal efektif tiap kategori dari bukti transaksi/rekonsiliasi. Total pemetaan harus sama dengan total efektif; sistem menyimpan override, ID koreksi yang dicakup, delta pemetaan, aktor, waktu, dan jejak audit.

Sistem **tidak menebak** kategori dari total koreksi. Pengajuan lama berstatus menunggu yang tidak memiliki target per kategori tidak dapat disetujui; tolak permintaan dan minta pemohon mengajukan ulang dengan rincian yang benar. Bila bukti tidak cukup untuk menentukan komposisi kategori, transaksi tetap ditahan dari saldo alokasi sampai lembaga menyelesaikan pemeriksaan manual.

## Pengujian regresi

`tests/correction-reconciliation.test.cjs` dan `tests/ramadan-fund-policy.test.cjs` mencakup:

- persetujuan koreksi sebelum/sesudah rekonsiliasi dan pelestarian bukti fisik/rekening;
- validasi target per kategori, penjumlahan total, media beras hanya Fitrah, dan pencegahan delta kategori negatif;
- transfer nominal antar kategori dan pemisahan saldo Fidyah/Kafarat;
- sumber saldo yang konsisten lintas role dan hanya berasal dari setoran `terverifikasi`;
- pemetaan aman koreksi lama, penahanan saat belum dipetakan, dan pelepasan setelah review Bendahara/Pengurus berbeda serta kecukupan saldo;
- proteksi asnaf Fidyah/Kafarat pada tahap alokasi hingga konfirmasi Relawan;
- idempotensi jurnal dasar, penolakan, pembatalan pemohon, dan pencegahan permintaan aktif ganda.

Jalankan seluruh suite dengan `node --test tests/*.test.cjs`.

## Batas prototype

Database masih disimpan dalam `localStorage` browser. Audit, role, dan isolasi tenant berjalan pada lapisan JavaScript klien, bukan batas keamanan server. Perubahan ini memperbaiki konsistensi business logic prototype; belum merupakan pembukuan backend produksi atau integrasi bank. Sebelum digunakan untuk dana/data nyata, validasi kategori, otorisasi, persetujuan ganda, idempotency key, audit append-only, serta transaksi jurnal harus ditegakkan kembali di backend dan diselaraskan dengan kebijakan akuntansi lembaga.
