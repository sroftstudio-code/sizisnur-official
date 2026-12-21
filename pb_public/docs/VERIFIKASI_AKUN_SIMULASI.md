# Verifikasi Akun SiZisNur — Email OTP dan WhatsApp Reverse OTP

Tanggal pembaruan: 20 Desember 2026

## 1. Ruang lingkup dan prinsip

Dokumen ini menjelaskan verifikasi kontak pada prototype SiZisNur untuk registrasi Muzakki, login step-up, pemulihan akun, perubahan kontak, pengaturan keamanan akun, pengajuan lembaga, dan verifikasi identitas Portal Publik. Setiap proses hanya menggunakan **satu kanal pilihan**. Bila email dan nomor WhatsApp tersedia, pengguna memilih salah satu; kanal yang tidak dipilih tidak otomatis diverifikasi.

Email memakai OTP enam digit pada simulasi lokal. WhatsApp memakai pola **Reverse OTP / Out-of-Band Authentication**: aplikasi menampilkan kode pada halaman verifikasi, lalu pengguna memulai percakapan dan mengirim kode tersebut dari kanal WhatsApp pengguna. Tidak ada pesan OTP outbound yang diprakarsai sistem.

Repo ini masih frontend browser/local-first. Belum ada backend autentikasi, database server, instance GOWA, perangkat tertaut, kredensial gateway, maupun webhook. Karena itu validasi nomor pengirim di prototype menggunakan kontak simulasi yang dipilih di Kanal Pesan Demo; validasi ini bukan bukti kepemilikan nomor pada perangkat WhatsApp sesungguhnya.

## 2. Alur Email OTP

1. Pengguna memilih Email sebagai satu-satunya kanal verifikasi untuk proses tersebut.
2. Aplikasi membuat kode numerik enam digit dengan sumber acak kriptografis browser, TTL lima menit, maksimal lima percobaan, maksimal tiga kali penerbitan ulang, dan cooldown penerbitan ulang 30 detik.
3. Kode tampil pada pesan Email simulasi. Pengguna mengirim kode melalui kontrol verifikasi pada kanal pesan atau callback proses asal.
4. Jika kode, status challenge, dan TTL cocok, state machine bisnis asal dilanjutkan tanpa mengubah validasi lain.

Email juga belum benar-benar dikirim oleh provider pada prototype.

## 3. Alur WhatsApp Reverse OTP / Out-of-Band

1. Pengguna memilih WhatsApp. State machine membuat challenge dengan kode enam digit, `verificationMode: reverse-otp-oob-simulation`, TTL lima menit, maksimal lima percobaan, maksimal tiga penerbitan ulang, dan cooldown 30 detik.
2. Kode rahasia ditampilkan pada halaman verifikasi yang sedang dibuka pengguna. Kode tidak dimasukkan ke antrean notifikasi umum dan tidak dikirim lebih dahulu oleh bot.
3. Pengguna membuka **Kanal Pesan Demo → WhatsApp**, memilih percakapan nomor yang sedang diverifikasi, lalu mengirim enam digit kode dari halaman verifikasi. Pada integrasi riil, langkah ini dilakukan dengan membuka WhatsApp dan mengirim pesan ke nomor layanan SiZisNur.
4. Penerimaan pesan harus mengikat dua hal: isi kode yang cocok dan nomor pengirim asli yang cocok dengan nomor tujuan challenge. Prototype memeriksa nomor kontak simulasi; backend produksi wajib memakai metadata sender JID/nomor asli yang diberikan webhook GOWA, bukan nomor yang dikirim pengguna di body pesan.
5. Kode yang salah atau pengirim yang tidak cocok menambah percobaan. Pada lima kegagalan, challenge dikunci. Challenge yang kedaluwarsa atau sukses tidak dapat digunakan ulang.
6. Setelah berhasil, kode dihapus dari challenge dan state machine asal melanjutkan proses registrasi/login/pemulihan/perubahan kontak/verifikasi identitas. Proses bisnis lanjutan tetap menggunakan pemeriksaan tenant, identitas, akun, dan kartu yang sudah ada.

Penerbitan ulang membuat kode baru dan mengatur ulang TTL/percobaan sesuai batas yang sama. Penerbitan ulang tidak mengirim pesan keluar; pengguna harus mengirim kode terbaru dari percakapan WhatsApp.

## 4. Perbedaan Reverse OTP akun dan handshake Kartu Mustahik

Reverse OTP di atas memverifikasi penguasaan kontak untuk sebuah proses akun/identitas. Pengiriman Kartu Mustahik adalah proses yang berbeda karena Mustahik didata oleh Admin lembaga dan belum tentu memiliki akun mandiri. Proses kartu menggunakan Consent-Based Delivery dan Two-Factor Handshake tersendiri:

1. Setelah survei berstatus `terverifikasi`, Admin dapat memulai sesi handshake. Perubahan status survei itu sendiri tidak menerbitkan kartu dan tidak mengirim WhatsApp.
2. Pengguna memulai percakapan simulasi dengan mengirim `START` atau `MULAI`. Sistem meminta persetujuan spesifik untuk kartu ini; pengguna membalas `YA` atau `TIDAK`.
3. Setelah `YA`, aplikasi mencatat consent khusus Kartu Mustahik, lalu membuat kode enam digit yang hanya terlihat pada panel Admin. Pengguna menerima tautan satu kali pada chat simulasi dan memasukkan kode Admin pada halaman konfirmasi melalui jalur terpisah.
4. Kode Admin berlaku 10 menit, maksimal lima percobaan. Sesi awal berlaku 24 jam. `TIDAK` menolak; `STOP` saat menunggu kode membatalkan sesi dan mencatat pencabutan consent. Setelah verifikasi berhasil, `STOP` tetap tersedia dari chat sampai masa sesi habis, mencabut consent dan membatalkan antrean WhatsApp Kartu Mustahik yang belum diproses; job Email terpisah tidak terpengaruh.
5. Kartu baru diterbitkan setelah token tautan, kode Admin, status survei, relasi identitas, dan nomor tujuan lolos pemeriksaan. Setelah itu Email dan WhatsApp masuk antrean; WhatsApp mengikuti jadwal terkontrol dan bukan dikirim langsung oleh halaman konfirmasi.

Jika Admin memilih jalur **Terbitkan Email/lokal**, aplikasi hanya membuat job Email dan tidak membuat job WhatsApp.

## 5. Kontrak backend produksi yang diperlukan

Kontrak berikut adalah rancangan integrasi, bukan endpoint yang sudah tersedia pada repo.

### Web app membuat challenge

`POST /api/auth/whatsapp/challenges`

Backend mengikat challenge ke `challenge_id`, akun/identitas, tenant, tujuan yang dinormalisasi, purpose, TTL, dan status. Kode harus dibuat dengan CSPRNG dan disimpan sebagai hash atau bentuk terlindungi yang sesuai sehingga kebocoran database tidak langsung mengungkap kode. Tantangan harus mempunyai batas percobaan, penerbitan ulang, dan throttle server-side.

### GOWA meneruskan pesan masuk

`POST /api/wa-webhook`

Webhook harus diverifikasi memakai secret/signature atau kontrol autentikasi yang setara, menerima event pesan masuk yang sah, mengambil nomor pengirim dari metadata provider, lalu memproses kode hanya pada challenge aktif yang sesuai. Backend harus atomik saat mengunci challenge, menaikkan percobaan, mengubah status verified, dan melanjutkan state machine. Respons ke chat (bila dikirim) merupakan balasan atas pesan masuk, bukan OTP outbound yang diprakarsai server.

### Pengamanan wajib

- Jangan menerima `sender_phone` dari isi pesan sebagai bukti identitas; gunakan metadata provider yang tervalidasi.
- Jangan percaya `tenant_id`, role, atau pemilik challenge dari browser tanpa validasi sesi dan relasi server.
- Gunakan TTL, batas percobaan, rate limit per akun/nomor/IP/perangkat, idempotency, replay protection, audit, dan mekanisme revoke.
- Simpan secret GOWA dan webhook secret di server/secret manager. PWA tidak boleh memuat credential API, device secret, atau melakukan panggilan langsung ke GOWA.
- Jangan kirim password, PIN, token akses, nomor identitas penuh, atau isi kartu sensitif di chat. Gunakan URL pendek umur dengan token sekali pakai dan minimalkan data.
- GET, preview crawler, dan link unfurl harus read-only. Perubahan status autentikasi hanya dilakukan oleh server setelah event masuk yang tervalidasi.

## 6. File implementasi prototype

- `js/authentication.js` — challenge email/reverse OTP dan state transition autentikasi akun.
- `js/public-intake.js` — challenge email/reverse OTP sementara untuk verifikasi identitas Portal Publik.
- `js/features/message-center.js` — kanal percakapan pengguna yang menerima kode Reverse OTP dan meneruskan validasi ke state machine asal.
- `js/features/notification-center.js` — monitor challenge Admin dengan kode/rahasia disamarkan.
- `js/whatsapp-magic-link.js` dan route `/konfirmasi-whatsapp` — kompatibilitas jalur Magic Link lama; tidak digunakan oleh flow WhatsApp baru.

## 7. Batas prototype

Status verified lokal hanya membuktikan bahwa alur simulasi berhasil; ia tidak membuktikan kepemilikan nomor WhatsApp sesungguhnya. Semua data challenge berada di browser dan tidak tersinkron antarperangkat. Sebelum produksi, implementasikan backend otoritatif, webhook GOWA, penyimpanan aman, worker, observability, dan uji keamanan lintas perangkat. Jangan memakai data pribadi warga atau kredensial nyata saat demo.
