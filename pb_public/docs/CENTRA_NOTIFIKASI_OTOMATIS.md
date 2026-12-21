# Pusat Notifikasi Otomatis SiZisNur

Tanggal pembaruan: 20 Desember 2026

## 1. Sasaran dan batas

Menu **Notifikasi** pada Admin Lembaga adalah pusat monitoring event sistem, bukan alat broadcast. Tidak ada composer, penerima bebas, isi pesan bebas, atau tombol kirim manual. Admin dapat melihat antrean, memfilter status, membuka preview aman, dan membatalkan job yang belum mulai diproses.

Implementasi pada repo ini berjalan di browser dengan schema V5 dan storage lokal. Modul `js/features/notification-center.js` mengelola representasi antrean; pengiriman produksi memerlukan backend, database server, worker, provider Email/GOWA, serta callback status. Status lokal bukan bukti delivery.

## 2. Event yang membentuk job

| Event | Kanal antrean | Pemicu dan guardrail |
|---|---|---|
| Struk transaksi + QR verifikasi | Email dan WhatsApp | Setiap transaksi berubah menjadi `paid` setelah pembayaran fisik dan akad dikonfirmasi Amil. Job hanya dibuat jika struk resmi dapat dirender dan SVG QR berasal dari token transaksi otoritatif. WhatsApp memerlukan consent transaksional; Email dan WhatsApp membawa lampiran yang sama. |
| Kartu Muzakki | Email dan WhatsApp | Kartu terbit saat registrasi/membership atau saat pemilik meminta ulang. WhatsApp memerlukan consent transaksional. |
| Kartu Mustahik | Email dan WhatsApp setelah handshake; atau Email saja melalui fallback | Perubahan status survei menjadi `terverifikasi` tidak otomatis menerbitkan kartu. Admin harus memulai Consent-Based Delivery/Two-Factor Handshake; hanya sesudah penerima membalas `YA` dan kode Admin tervalidasi, kartu diterbitkan dan kedua job dibuat. Jalur **Terbitkan Email/lokal** secara eksplisit hanya membuat job Email. |
| Pengingat zakat fitrah tahunan | Email dan WhatsApp | Admin memicu kampanye sekali pada periode Ramadhan aktif, atau pemeriksaan otomatis pada 15 Ramadhan. WhatsApp tetap memerlukan consent. |
| Email OTP / WhatsApp Reverse OTP | Di luar antrean notifikasi umum | Challenge autentikasi mempunyai TTL, percobaan, penerbitan ulang, dan state machine sendiri. Monitor Admin hanya menampilkan metadata dengan rahasia disamarkan. |

Kanal Pesan Demo (`/pesan-demo`) membaca job dan challenge yang sama untuk menyimulasikan percakapan pengguna. Reverse OTP akun menggunakan pesan masuk pengguna dan tidak membuat job WhatsApp OTP outbound. Detail interaksinya ada di `docs/KANAL_PESAN_SIMULASI.md`.

## 3. Consent dan kontrol kanal

### WhatsApp transaksi

Persetujuan umum penggunaan data tidak otomatis menjadi persetujuan pesan transaksional WhatsApp. Job WhatsApp tanpa consent berada pada `menunggu-persetujuan`, tidak memperoleh jadwal, dan tidak ditampilkan seolah-olah sudah diterima. Consent dapat dicabut; `reconcileConsentQueues` akan menahan job yang belum diproses.

### Kartu Mustahik

Kartu Mustahik memerlukan consent spesifik per kategori melalui handshake:

- Admin memulai sesi hanya setelah survei `terverifikasi`; sesi tidak langsung mengirim outbound.
- Pengguna memulai chat dengan `START`/`MULAI`, lalu memberikan persetujuan khusus dengan `YA` atau menolak dengan `TIDAK`.
- Setelah `YA`, kode enam digit dibuat dan hanya ditampilkan ke Admin. Pengguna membuka tautan satu kali dan menginput kode Admin dari jalur komunikasi terpisah.
- Kode berlaku 10 menit, maksimal lima percobaan; sesi awal 24 jam. `STOP` sebelum penerbitan membatalkan proses; setelah penerbitan, `STOP` mencabut consent dan membatalkan job WhatsApp yang belum diproses. Job Email independen tidak dibatalkan.
- Setelah pemeriksaan dua faktor berhasil, kartu diterbitkan dan Email/WhatsApp dibuat sebagai job. Job WhatsApp mengikuti antrean normal dan jadwal tetap.

Fallback Email/lokal hanya membuat job Email, tidak menciptakan job WhatsApp yang menunggu consent.

## 4. Aturan kanal dan antrean

### Email

Job Email mengikuti urutan normal tanpa throttle khusus prototype. Status `terkirim` hanya boleh diberikan setelah provider memberikan konfirmasi delivery.

### WhatsApp

Kategori operasional yang didukung adalah struk transaksi zakat, kartu Muzakki, Kartu Mustahik setelah handshake, dan pengingat fitrah tahunan. OTP Reverse OTP tidak masuk antrean ini.

Guardrail frontend prototype: maksimal 50 job WhatsApp per hari per lembaga, jeda minimum tetap 30 menit untuk penerima yang sama, dan jeda global minimum 60 detik antar-job untuk semua penerima/tenant. Worker simulasi memproses batch satu job per siklus dan mengambil urutan jadwal paling awal (FIFO). Ketika batas harian tercapai, jadwal bergeser ke pukul 08.00 WIB pada hari Jakarta berikutnya. Jadwal dihitung deterministik di `Asia/Jakarta`; tidak diterapkan jeda acak atau rotasi template untuk menyamarkan otomasi/menghindari penegakan provider. Proses lokal tetap berjalan hanya ketika aplikasi/browser aktif. Produksi memerlukan worker server persisten dengan concurrency/rate limit, idempotency, retry terbatas, dan pemantauan provider.

Saat waktu antrean tercapai, `processScheduledWhatsApp()` mengubah job menjadi `simulasi-terkirim` agar tampil pada Kanal Pesan Demo. Status ini sengaja berbeda dari `terkirim`: ia hanya simulasi lokal, bukan konfirmasi GOWA, provider, atau perangkat penerima.

## 5. Dynamic message template dan lampiran struk

Setiap job dirender terpisah per penerima dan kanal. Template default tersedia untuk `transaction_receipt`, `muzakki_card`, `mustahik_card`, dan `fitrah_reminder`. Lembaga dapat memasok override di `tenant.notificationTemplates[type]`; override per kanal dapat diletakkan pada properti `email` atau `whatsapp`, dan properti `subject`, `body`/`message`, serta `footer` dapat memakai placeholder yang sama.

Placeholder yang disediakan antara lain `{{recipientName}}`, `{{recipientEmail}}`, `{{recipientPhone}}`, `{{tenantName}}`, `{{transactionSerial}}`, `{{transactionId}}`, `{{transactionDate}}`, `{{transactionStatus}}`, `{{moneyTotal}}`, `{{riceTotal}}`, `{{periodName}}`, `{{cardCode}}`, `{{cardReference}}`, `{{mustahikReference}}`, `{{servicePhone}}`, `{{serviceEmail}}`, `{{serviceAddress}}`, dan `{{serviceContact}}`. Footer default menyesuaikan tujuan notifikasi, kanal, dan kontak layanan tenant. Data yang tidak tersedia dirender kosong atau memakai nilai fallback; data tenant lain tidak dipakai.

Untuk `transaction_receipt`, sistem mencari transaksi berdasarkan `tenantId`, `personId`, dan `sourceRef`, memastikan statusnya telah dibayar/diterima, lalu memanggil renderer struk V5. Job **tidak dibuat** bila struk atau SVG QR tidak tersedia. Token QR diambil dari fungsi token transaksi resmi, bukan dirakit oleh modul notifikasi. Descriptor attachment berisi file name, QR token, metadata transaksi, preview, serta format ekspor PNG/PDF. Email dan WhatsApp dibuat sebagai dua job terpisah tetapi membawa referensi dan QR transaksi yang sama.

Di Kanal Pesan Demo, pengguna melihat preview lampiran struk lengkap dengan QR, dapat mengunduh PNG, atau membuka dialog cetak dan memilih Simpan sebagai PDF. WhatsApp tetap tidak menampilkan body maupun lampiran sebelum consent tersedia. Renderer dan ekspor memakai record transaksi yang sesuai dengan `transactionId`, `tenantId`, dan `personId` pada attachment.

**Batas lampiran prototype:** preview HTML/SVG berada pada data lokal dan ekspor PNG/PDF berlangsung di browser saat pengguna meminta. Belum ada file binary yang diunggah ke media provider, MIME attachment Email, atau upload media GOWA. Implementasi produksi wajib menghasilkan file di backend, menyimpan objek media dengan akses terotorisasi/berumur terbatas, lalu mengirimnya sebagai attachment provider; QR harus tetap berasal dari token transaksi otoritatif.

## 6. Pengingat Ramadhan

Kampanye terikat pada tenant dan periode aktif. Tombol **Jalankan pengingat fitrah** tersedia saat periode aktif diklasifikasikan `isRamadan === true`; Admin mengonfirmasi dialog. Setelah record kampanye tenant+periode dibuat, pemicu manual/otomatis lain pada periode yang sama ditolak.

Pemeriksaan otomatis menggunakan kalender `islamic-umalqura`, zona waktu `Asia/Jakarta`, dan `hijriDayOffset` lembaga. Pada tanggal 15 Ramadhan ketika periode Ramadhan aktif, kampanye otomatis dibuat jika belum ada.

Prototype menjalankan pemeriksaan saat aplikasi aktif, halaman terlihat/focus, serta interval satu menit. Browser tertutup tidak menjalankan scheduler. Produksi wajib memakai scheduler backend persisten dengan unique key tenant+periode dan idempotency.

## 7. Preview, pembatalan, status, dan retensi

Preview menampilkan penerima, jenis event, kanal, isi pesan hasil template, jadwal, serta attachment kartu/struk. Pada notifikasi transaksi, attachment berisi renderer struk resmi beserta QR SVG yang memakai token transaksi yang sama dengan QR di halaman transaksi. Kanal Pesan Demo menyediakan unduh PNG dan cetak/simpan PDF. Challenge Email OTP/WhatsApp Reverse OTP hanya memperlihatkan template; kode dan secret tidak pernah ditampilkan kepada Admin. Job berstatus `Menunggu`, `Terjadwal`, atau `Menunggu persetujuan` dapat dibatalkan setelah konfirmasi. Job `Sedang mengirim` tidak dapat dibatalkan dari UI.

| Status | Kebijakan retensi prototype |
|---|---|
| Terkirim / Dibatalkan | Dihapus setelah lewat 24 jam |
| Gagal | Dihapus setelah lewat 7 hari |
| Menunggu / Terjadwal / Menunggu persetujuan / Sedang mengirim | Dipertahankan sampai status berubah |
| Simulasi lokal · belum terkirim | Tetap diperlakukan sebagai simulasi lokal; bukan delivery provider |

Retensi browser bukan pengganti audit/retensi produksi.

## 8. Isolasi dan keamanan

Job dibatasi `tenantId` aktif pada prototype; preview melakukan escaping. OTP, kode Admin handshake, token sesi, dan secret autentikasi tidak dimasukkan ke event notifikasi umum. Kode handshake hanya ditampilkan pada panel Admin; kartu dibuat dari renderer internal setelah faktor kedua lolos.

Validasi role/tenant frontend hanya perlindungan UX. Backend produksi harus mengotorisasi tenant dari sesi tepercaya, memeriksa relasi data, consent, status Mustahik, idempotency, opt-out, dan semua transisi state secara server-side. Jangan menerima markup kartu atau tenant ID browser sebagai sumber otoritatif.

## 9. Kebutuhan sebelum produksi

1. Persistensi server untuk notification jobs, campaign key, consent/revoke, challenge, handshake, lampiran/objek media dan status provider.
2. Worker terpisah Email/WhatsApp dengan batch/concurrency limit, idempotency key, retry terbatas, jadwal deterministik, global + per-recipient rate limit server-side.
3. Renderer template tervalidasi dan generator file struk (PDF/PNG) di backend; simpan QR/token tetap identik dengan transaksi otoritatif.
4. Adapter GOWA hanya pada backend, secret management, autentikasi webhook, verifikasi sender metadata, upload media dan callback status.
5. Scheduler Ramadhan server-side berdasarkan tanggal dan aturan kalender lembaga.
6. Consent khusus per kategori, opt-out yang ditindaklanjuti, template transparan, audit, observability, serta kebijakan minimisasi data.
7. Uji multi-tenant, replay, rate-limit, duplicate webhook, perubahan nomor/status, kedaluwarsa, dan kegagalan provider.

## 10. Regression tests

`tests/notification-center.test.cjs` menguji job per kanal, consent umum dan consent khusus Kartu Mustahik, revoke, Email-only fallback, template tenant/per kanal, receipt attachment + QR, fail-closed untuk transaksi belum dibayar/tanpa QR, batch satu job, jeda global dan penerima, batas harian, idempotensi kampanye Ramadhan, retensi, preview aman, serta tidak adanya kirim manual. `tests/message-center.test.cjs` menguji preview receipt QR pada Email/WhatsApp serta kontrol ekspor yang memeriksa referensi transaksi/penerima. Regression gate keseluruhan adalah `npm run verify`.
