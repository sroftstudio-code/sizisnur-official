# Kanal Pesan Simulasi Pengguna SiZisNur

Tanggal pembaruan: 20 Desember 2026

## 1. Tujuan dan akses

Halaman **Kanal Pesan Demo** adalah alat evaluasi alur prototype, bukan implementasi pengiriman pesan produksi. Halaman dapat dibuka dari **Login → Akses Demo Langsung → Buka kanal pesan demo** atau melalui rute publik `/pesan-demo`. Halaman menyediakan dua kanal: Email bergaya inbox dan WhatsApp bergaya percakapan.

Kanal ini sengaja memakai data pesan dan challenge yang sama dengan state machine aplikasi; ia bukan inbox tiruan terpisah yang membuat data bisnis baru.

## 2. Sumber kontak dan pesan

Kontak dibentuk dari person/akun/membership yang memiliki salah satu dari: (a) job pada `db.notifications`, (b) challenge pada `db.authOtpChallenges`, (c) pesan verifikasi sementara pada sesi aktif, atau (d) sesi handshake Kartu Mustahik. Pesan operasional membaca `db.notifications` yang juga dimonitor Admin. Cakupannya meliputi struk transaksi zakat, kartu Muzakki, Kartu Mustahik setelah handshake, dan pengingat Ramadhan.

Membuka inbox tidak membuat transaksi atau kartu. Preview kartu berasal dari attachment/metadata job yang dibuat oleh alur kartu. Challenge OTP tetap terpisah dari antrean notifikasi umum karena memiliki TTL, percobaan, penerbitan ulang, dan transisi state sendiri.

## 3. Interaksi Email dan WhatsApp

### Email OTP

Pesan Email simulasi menampilkan kode enam digit, kontrol salin, dan input verifikasi. Kode yang dimasukkan diteruskan ke callback proses asal. Kesalahan tetap menambah percobaan pada challenge yang sama; keberhasilan tunduk pada TTL, batas percobaan, penerbitan ulang, dan tahap registrasi/login yang sudah ada.

### WhatsApp Reverse OTP

Pada verifikasi akun, kode rahasia ditampilkan di halaman verifikasi, bukan dikirim ke chat oleh sistem. Pengguna membuka percakapan WhatsApp demo, memilih kontak dengan nomor yang sama, kemudian mengirim enam digit tersebut. Kanal pesan meneruskan pesan masuk ke `completeOtpFlow` atau callback Portal Publik dengan `senderDestination` dari kontak simulasi.

Kode dan nomor harus cocok; challenge juga harus aktif dan belum kedaluwarsa. Kesalahan menambah percobaan, lima kegagalan mengunci challenge, dan kode dihapus sesudah verifikasi. Penerbitan ulang membuat kode baru dan tidak membuat job WhatsApp outbound. Pada GOWA produksi, nomor pengirim wajib diperoleh dari metadata webhook terverifikasi, bukan dari kontak UI.

### Handshake Kartu Mustahik

Percakapan Mustahik memakai sesi terpisah dari challenge akun:

1. Admin hanya dapat memulai sesi untuk Mustahik pada tenant aktif dengan survei `terverifikasi` dan nomor telepon berformat valid. Memulai sesi tidak mengirim pesan outbound.
2. Pengguna mengirim `START` atau `MULAI` di chat demo; sistem menjawab dengan permintaan persetujuan khusus kartu.
3. `YA` atau `Y` mencatat consent khusus untuk satu kartu dan menghasilkan kode enam digit yang hanya terlihat panel Admin. `TIDAK` menolak; `STOP` saat menunggu kode membatalkan sesi dan mencabut consent.
4. Chat simulasi menampilkan tautan verifikasi satu kali. Pengguna membuka halaman dan memasukkan kode yang diberikan Admin melalui jalur terpisah. Kode berlaku 10 menit dan maksimal lima percobaan; sesi awal berlaku 24 jam.
5. Hanya setelah pemeriksaan token, kode, nomor, relasi person, dan status survei lolos, kartu diterbitkan dan job Email/WhatsApp dibuat. WhatsApp mengikuti jadwal queue. Chat tidak pernah menampilkan kode Admin.

### Balasan pengguna

Balasan pada notifikasi biasa dicatat pada `record.simulation.replies`. Balasan challenge autentikasi dicatat pada `challenge.mailboxReplies`, dan percakapan handshake disimpan pada `mustahikWaHandshakes`. Balasan maksimal 1.000 karakter. Interaksi inbox biasa tidak mengubah transaksi, pembayaran, status kartu, atau status antrean provider. Command handshake hanya mengubah state handshake yang memang dimaksudkan untuk command tersebut.

## 4. Sinkronisasi dengan Notifikasi Admin

Status baca dan balasan job operasional dibaca dari record yang sama oleh inbox dan halaman Notifikasi Admin. Challenge autentikasi ditampilkan pada monitor Admin dengan kode, token, dan tujuan sensitif disamarkan. Percakapan handshake tersimpan pada collection lokal `db.mustahikWaHandshakes`.

Status inbox berbeda dari status delivery. Membaca atau membalas pesan tidak mengubah status menjadi `terkirim`. Job WhatsApp yang jadwalnya jatuh tempo dapat berubah menjadi `simulasi-terkirim` saat scheduler lokal diproses; label ini berarti pesan tersedia pada inbox demo, bukan bukti GOWA telah mengirim atau perangkat penerima menerimanya.

## 5. Batas dan persiapan produksi

- Seluruh data dan interaksi berjalan lokal melalui browser/storage prototype. Tidak ada GOWA, provider Email, webhook, worker backend, atau sinkronisasi lintas perangkat.
- Pada simulasi Reverse OTP, sender cocok berdasarkan kontak UI. Produksi harus menggunakan nomor pengirim asli pada webhook terautentikasi dari GOWA.
- Kontrol role/tenant frontend hanya perlindungan UX. Produksi perlu backend otoritatif untuk queue, akun, challenge, consent, webhook, otorisasi, retensi, audit, deduplikasi, dan opt-out.
- Jangan memasukkan data pribadi warga, nomor telepon nyata, OTP, atau credential produksi ke demo publik.

## 6. Checklist evaluasi

1. Jalankan verifikasi WhatsApp akun; periksa kode di halaman proses, buka kanal WhatsApp demo, kirim kode dari kontak yang sama, dan pastikan challenge menjadi verified.
2. Ulangi dengan kode salah dan nomor kontak yang tidak sesuai; pastikan percobaan bertambah dan lima kegagalan mengunci challenge.
3. Pada Portal Publik, ulangi Reverse OTP dan pastikan status identitas hanya berubah setelah kode serta pengirim cocok.
4. Sebagai Admin, buka Mustahik berstatus `terverifikasi` dan mulai handshake. Pastikan belum ada pesan outbound atau kartu terbit.
5. Di chat simulasi kirim `START`, lalu `YA`. Pastikan consent khusus kartu tercatat dan kode Admin hanya tampil pada panel Admin.
6. Masukkan kode Admin dari jalur terpisah pada halaman token. Pastikan kartu baru terbit setelah token/kode lolos; job WA mengikuti jadwal.
7. Uji `TIDAK`, `STOP`, kode salah lima kali, token/kode kedaluwarsa, nomor berubah, dan status survei berubah; pastikan kartu tidak diterbitkan.
8. Uji jalur Email/lokal; pastikan hanya job Email dibuat. Pastikan preview Admin tidak menampilkan kode/secret.
