# Rancangan Integrasi WhatsApp SiZisNur dengan GOWA

Tanggal pembaruan: 20 Desember 2026

## 1. Batas arsitektur

GOWA adalah gateway transport WhatsApp. Backend SiZisNur harus menjadi pemilik autentikasi, tenant scope, challenge, consent, antrean, template, jadwal, idempotency, audit, dan kebijakan retry. PWA/browser tidak boleh menyimpan credential GOWA, device secret, webhook secret, atau memanggil endpoint GOWA langsung.

Repo saat ini adalah prototype statis/local-first. Belum ada PocketBase server yang aktif, collection server, pb_hooks, instance GOWA, perangkat tertaut, credential, maupun webhook. File dan alur di repo hanya mensimulasikan pengalaman pengguna dan administrasi di browser.

## 2. Pola WhatsApp per jenis alur

| Jenis | Pola | Aturan |
|---|---|---|
| Verifikasi akun/identitas | Reverse OTP / Out-of-Band, user-initiated | Kode tampil pada halaman verifikasi; pengguna mengirim kode dari nomor yang sedang diverifikasi. Tidak ada OTP outbound. Webhook memvalidasi kode dan sender metadata. |
| Kartu Muzakki | Permintaan pemilik / hybrid | Pengguna terautentikasi meminta kartu atau pengiriman ulang; worker hanya memproses job setelah consent untuk notifikasi WhatsApp tersedia. |
| Struk/terima kasih | Outbound terkontrol setelah event bisnis | Job dibuat oleh event transaksi sah; consent, opt-out, tenant, idempotency, dan jadwal diperiksa worker. |
| Pengingat fitrah | Outbound terjadwal | Kampanye maksimal sekali per tenant/periode; job mengikuti kuota dan jadwal yang ditetapkan backend. |
| Kartu Mustahik | Consent-Based Delivery + Two-Factor Handshake | Admin memulai sesi, tetapi pesan awal menunggu pesan masuk `START`/`MULAI`. Penerima harus `YA`, lalu membuka tautan sekali pakai dan memasukkan kode yang Admin sampaikan melalui jalur terpisah. Baru kemudian kartu diterbitkan dan antrean dibuat. |

## 3. Reverse OTP: rancangan alur server

### 3.1 Membuat challenge

Setelah pengguna memilih WhatsApp, web app meminta backend membuat challenge melalui endpoint internal SiZisNur, misalnya `POST /api/auth/whatsapp/challenges`. Backend mengikat challenge ke akun/identitas, purpose, tenant, nomor ternormalisasi, TTL, dan batas percobaan. Kode acak enam digit untuk UX ditampilkan pada halaman proses. Backend menyimpan representasi terlindungi/hash kode dengan masa berlaku singkat (prototype menggunakan lima menit).

Tidak ada panggilan pengiriman pesan ke GOWA pada tahap ini. Tombol di web hanya membuka percakapan WhatsApp dengan teks yang sudah disiapkan; pengguna tetap harus menekan Send sendiri. Dalam prototype, interaksi ini direpresentasikan oleh Kanal Pesan Demo dan tombol buka chat.

### 3.2 Webhook pesan masuk

GOWA meneruskan event inbound ke endpoint backend, misalnya `POST /api/wa-webhook`. Backend:

1. Memverifikasi autentikasi/signature webhook dan mencegah replay event.
2. Mengambil sender ID/nomor dari metadata asli provider, bukan dari body teks pesan.
3. Mencari challenge aktif yang cocok dengan sender, tenant, purpose, status, dan TTL.
4. Membandingkan kode secara aman, menambah percobaan pada kegagalan, serta mengunci/invalidate challenge sesuai batas.
5. Melakukan transisi verified secara atomik dan idempotent, lalu melanjutkan state machine bisnis asal.
6. Jika perlu, membalas chat sebagai respons pesan masuk yang baru diterima; jangan mengirim OTP sebelum pengguna memulai percakapan.

### 3.3 Aturan challenge

Prototype menggunakan enam digit, TTL lima menit, maksimal lima percobaan, maksimal tiga penerbitan ulang, dan cooldown 30 detik untuk penerbitan ulang. Server produksi tetap harus menjadi sumber kebenaran dan menegakkan rate limit per akun, nomor, IP, dan perangkat. Penerbitan ulang menginvalidasi kode lama.

## 4. Mustahik: Consent-Based Delivery dan Two-Factor Handshake

Skenario Mustahik berbeda dari akun Muzakki karena data dimasukkan Admin lembaga dan penerima belum tentu mempunyai akun. Alur prototype baru:

1. Admin lembaga membuka Mustahik yang surveinya sudah `terverifikasi`, memeriksa nomor, lalu menekan **Mulai handshake WA**. Sesi dibuat tenant-scoped. Tidak ada pesan outbound otomatis.
2. Penerima memulai percakapan dengan `START`/`MULAI`. Setelah pesan inbound, sistem meminta persetujuan khusus pengiriman Kartu Mustahik ini.
3. `YA`/`Y` menyimpan timestamp consent; `TIDAK` menolak dan tidak ada kartu yang diterbitkan. `STOP` saat menunggu kode membatalkan sesi; setelah handshake berhasil, `STOP` juga mencabut izin dan membatalkan job WhatsApp yang belum diproses. Job yang sudah diproses provider tidak dapat ditarik kembali.
4. Sesudah `YA`, backend membuat token tautan acak sekali pakai dan kode Admin enam digit. Pesan balasan berisi link singkat; kode hanya ditampilkan kepada Admin agar dapat disampaikan lewat jalur terpisah (misalnya ketika survei tatap muka/telepon terverifikasi).
5. Penerima membuka halaman HTTPS melalui token dan memasukkan kode Admin. Token diikat ke session, tenant, mustahik, tujuan, status, dan expiry. Kode berlaku 10 menit dan maksimal lima percobaan; sesi awal 24 jam pada prototype.
6. Backend memvalidasi token+kode+sender/nomor+status survei+relasi identitas secara atomik. Jika cocok, kartu diterbitkan satu kali dan Email/WhatsApp jobs dibuat. Job WhatsApp tunduk pada consent dan queue policy. Link/token/kode invalid setelah sukses.

Jika Admin memilih **Terbitkan Email/lokal**, tidak ada job WhatsApp. Perubahan status survei menjadi terverifikasi sendiri tidak lagi menerbitkan kartu.

### Catatan provider

Prototype hanya memeriksa format nomor, bukan menjalankan pemeriksaan resmi nomor terdaftar di WhatsApp. Apabila GOWA menyediakan kemampuan pengecekan nomor pada konfigurasi produksi, hasilnya harus diperlakukan sebagai petunjuk transport, bukan bukti consent atau identitas. Jangan mengirim kartu sebelum handshake lolos.

## 5. Outbound terkontrol dan pusat notifikasi

Backend menyediakan outbox tersendiri per tenant/kanal. Template di-render per penerima/tenant dengan footer layanan sesuai tenant. Notifikasi transaksi membawa struk PDF/PNG sebagai media attachment dengan QR yang menggunakan token transaksi otoritatif; file media dibuat dan disimpan pada backend dengan kontrol akses. Job WhatsApp hanya dapat dibuat dari event bisnis yang sah dan template terkontrol. Worker harus memeriksa consent per kategori, revoke/opt-out, destination, tenant, idempotency, batas antrean, dan status percakapan/provider sebelum mengirim.

Guardrail prototype yang dipertahankan:

- Maksimal 50 job WhatsApp per hari per lembaga.
- Jeda minimum tetap 30 menit untuk penerima yang sama.
- Prototype juga mensimulasikan jeda global minimum 60 detik dan batch satu job per siklus; produksi harus menegakkan rate limit/concurrency pada worker server, bukan bergantung browser.
- Jadwal deterministik di zona waktu `Asia/Jakarta`.
- Email tidak memakai throttle WhatsApp.
- Status lokal `simulasi-terkirim` bukan status `terkirim` provider.
- Kampanye Ramadhan idempotent per tenant/periode, manual oleh Admin atau otomatis saat 15 Ramadhan; produksi memerlukan cron server-side.

Dokumen diskusi lama menyebut jeda acak dan rotasi variasi untuk menyamarkan pola. Hal tersebut tidak diterapkan: pengacakan/rotasi untuk menghindari deteksi atau penegakan provider bukan kontrol kepatuhan. Gunakan batas transparan, template yang sesuai, consent yang dapat diaudit, mekanisme STOP/opt-out, dan kebijakan resmi penyedia layanan.

## 6. File prototype terkait

- `js/authentication.js` — Reverse OTP untuk alur akun dan state transition bisnis yang sudah ada.
- `js/public-intake.js` — Reverse OTP untuk verifikasi identitas Portal Publik.
- `js/features/message-center.js` — percakapan WhatsApp demo, pesan masuk Reverse OTP, dan integrasi sesi handshake Mustahik.
- `js/features/mustahik-whatsapp-handshake.js` — consent, command `START/YA/TIDAK/STOP`, link token, kode Admin, dan penerbitan kartu setelah handshake.
- `js/features/notification-center.js` — consent per kategori, antrean, schedule, monitor, dan simulasi status lokal.
- `js/revision-v5.js` — pemisahan verifikasi survei, preview kartu, penerbitan email/lokal, dan tombol mulai handshake.
- `service-worker.js` — precache module baru dan menghindari cache URL token handshake.
- `js/whatsapp-magic-link.js` / route lama — jalur Magic Link terdahulu untuk kompatibilitas, bukan flow verifikasi WhatsApp baru.

## 7. Checklist keamanan sebelum produksi

- Webhook GOWA mempunyai autentikasi/signature, replay defense, allowlist/network boundary jika relevan, rate limit, dan observability.
- Sender JID/nomor berasal dari metadata provider yang tervalidasi.
- Challenge, nonce, token, dan kode disimpan aman, terikat tenant/purpose/tujuan, mempunyai TTL, one-time use, dan invalidasi atomik.
- Consent mempunyai timestamp, sumber, kategori, versi wording, actor, revoke, dan bukti inbound.
- Kode Admin hanya dapat dilihat role Admin pada tenant yang benar; kode dikirim melalui jalur terpisah.
- Queue worker memeriksa consent saat enqueue dan tepat sebelum send; menangani opt-out, idempotency, retry terbatas, kuota, dan jadwal.
- Data kartu diminimalkan; tidak menaruh data identitas sensitif pada teks WA, URL, log, analytics, atau referrer.
- Status queued, accepted by GOWA, sent, delivered, read, failed, dan cancelled dibedakan.
- Uji tenant isolation, race condition, duplicate webhook, nomor berubah, code replay, expiry, STOP, decline, provider offline, dan pemulihan worker.

## 8. Batas implementasi saat ini

Repo ini belum melakukan panggilan GOWA atau provider Email. Simulasi menunjukkan urutan pesan dan status lokal di browser; nomor pengirim tidak berasal dari webhook sesungguhnya, scheduler tidak berjalan ketika browser ditutup, dan data tidak lintas perangkat. Jangan menganggap hasil demo sebagai autentikasi atau delivery produksi. Backend PocketBase, schema, pb_hooks, worker, GOWA, serta uji keamanan produksi masih harus dibangun secara terpisah.

## 9. Regression gate

Jalankan `npm run verify`. Tes repo mencakup Reverse OTP akun/Portal Publik, validasi sender simulasi, expiry/lockout/resend, chat simulasi, consent kartu Mustahik, two-factor handshake, Email-only fallback, antrean/scheduler lokal, batas kuota, retensi, tenant/business invariants, dan shell Service Worker. Integrasi GOWA/backend, keamanan webhook, multi-device, dan delivery produksi belum tercakup.
