# Portal Zakat Publik & Pendataan Mandiri — Evaluasi Prototype

**Status: TAHAP EVALUASI SIMULASI. BUKAN IMPLEMENTASI PRODUKSI.**  
Tanggal pembaruan: 16 Desember 2026

> Portal ini belum menggunakan backend standar aman produksi. Seluruh data berada pada `localStorage` browser, challenge verifikasi dibuat lokal dan data tidak disinkronkan ant perangkat. Email menggunakan pop-up pesan sementara dengan kode enam digit dan tombol salin satu klik; WhatsApp memakai Reverse OTP: kode ditampilkan pada halaman verifikasi lalu pengguna mengirimkannya dari chat WhatsApp melalui Kanal Pesan Demo. Tidak ada pesan email atau WhatsApp sungguhan yang dikirim. SMS tidak didukung untuk verifikasi. Gunakan data sintetis saja; jangan masukkan data warga, kontak, alamat, ataupun transaksi nyata. Fitur ini tidak menerima atau memproses pembayaran uang/beras sungguhan.

## 1. Tujuan dan ruang lingkup

Portal Zakat Publik memungkinkan warga membuka formulir khusus satu Lembaga tanpa membuat akun dan tanpa login Muzakki. Tautan dapat dibagikan petugas melalui WhatsApp atau dicetak sebagai QR pada banner/meja pelayanan masjid. Formulir membuat identitas Muzakki lokal dan rencana transaksi berstatus `pending` di dataset prototype lembaga terkait.

Fitur ini menyatukan tiga jalur input pada model data transaksi yang sama:

1. Input konter oleh Operator/Amil melalui menu operasional yang sudah ada.
2. Input mandiri dari tautan publik yang dibagikan kepada warga.
3. Input mandiri di lokasi melalui QR banner yang menuju tautan publik lembaga.

QR formulir publik dan QR transaksi adalah dua artefak berbeda. QR formulir hanya membuka formulir publik satu Lembaga; QR transaksi mewakili satu rencana transaksi.

## 2. Penanda evaluasi yang wajib terlihat

Penanda berikut tampil pada halaman manajemen, halaman publik, banner cetak, dan bukti transaksi:

- `TAHAP EVALUASI SIMULASI`.
- Belum menggunakan backend standar aman produksi.
- Verifikasi hanya simulasi lokal; pop-up email dan pesan masuk WhatsApp Reverse OTP tidak terhubung ke provider sungguhan. SMS tidak didukung.
- Data tersimpan lokal pada browser dan tidak dibagikan ant perangkat.
- Bukti yang dibuat adalah struk rencana simulasi, bukan bukti pembayaran resmi.
- Dilarang memasukkan data pribadi atau transaksi nyata.

Penanda ini tidak boleh dihapus dari build evaluasi atau disembunyikan ketika tautan dipakai pada banner demo.

## 3. Pengelolaan tautan oleh petugas

Menu: **Formulir Publik & QR Warga**.

Role yang dapat membuka dan mengelola menu pada prototype:

- Admin lembaga.
- Amil.
- Operator.

Bendahara, Relawan, Pengurus, dan Muzakki tidak mendapat akses pengelolaan tautan.

Petugas dapat:

1. Menerbitkan tautan bila lembaga aktif dan memiliki periode zakat aktif.
2. Melihat daftar tautan, periode, waktu penerbitan, dan status.
3. Menyalin tautan.
4. Membuka tautan WhatsApp dengan pesan siap dibagikan.
5. Mencetak banner QR.
6. Melihat pratinjau halaman publik.
7. Mencabut tautan; tautan yang dicabut tidak dapat membuka formulir.

Tautan terikat pada satu Lembaga (kunci internal `tenantId`) dan satu `periodId` pada saat diterbitkan. Halaman publik menolak tautan bila token tidak ditemukan, dicabut, lembaga tidak aktif, portal publik dinonaktifkan, atau periode yang ditautkan bukan lagi periode aktif. Periode baru memerlukan tautan baru.

Token demo dibuat memakai `crypto.getRandomValues` di browser dan disimpan sebagai nilai biasa pada database lokal prototype. Token ini hanya cukup untuk demonstrasi opaque-link; ia bukan credential produksi, belum di-hash di server, dan tidak membuktikan keamanan akses.

## 4. Alur warga

### Langkah 1 — Identitas

- Nama lengkap: wajib.
- Nomor WhatsApp: opsional; nomor harus sudah terdaftar pada layanan WhatsApp, bukan sekadar nomor seluler yang tidak memakai WhatsApp.
- Email: opsional.
- Minimal salah satu kontak wajib diisi. Jika email dan WhatsApp sama-sama diisi, modal meminta pengguna memilih satu kanal; hanya challenge kanal terpilih yang dibuat. Jika hanya satu kontak diisi, kanal itu otomatis digunakan. Format nomor WhatsApp dan email tetap divalidasi.
- Alamat lengkap: wajib pada prototype.
- Domisili: warga daerah lembaga atau dari luar daerah.
- Tanggungan keluarga (opsional): pilih **nama lengkap + hubungan** setiap anggota, atau **jumlah saja** tanpa nama anggota untuk menjaga privasi. Data melekat pada person/kepala keluarga pada Lembaga terkait.
- Persetujuan: warga harus mencentang bahwa ia memahami batas simulasi dan tidak menggunakan data nyata.
- Pemilik kartu lembaga yang sama dapat menggunakan opsi scan QR kartu atau menempel token QR untuk mengisi awal nama/kontak. Pilihan ini opsional; verifikasi satu kanal kontak tetap wajib.

### Langkah 2 — Verifikasi kontak simulasi

- **Email:** kode OTP enam digit dihasilkan lokal menggunakan Web Crypto dan muncul di pop-up pesan email simulasi. Pop-up tertutup otomatis setelah 20 detik; tombol **Salin kode** menyalin kode dengan satu klik. Pengguna dapat membuka ulang pesan dari halaman verifikasi.
- **WhatsApp:** pengguna menekan **Kirim Link WA**; frontend mengirim permintaan ke backend, membaca `retry_after` baik pada HTTP 200 maupun 429, menonaktifkan tombol, dan menampilkan countdown. Prototype memperlihatkan modal pesan simulasi dengan tombol **Buka tautan verifikasi**, lalu halaman konfirmasi dengan tombol **Konfirmasi**. Hanya tombol Konfirmasi yang melakukan POST; GET biasa tidak mengonsumsi token.
- Hanya satu challenge dibuat untuk kanal pilihan. Kanal lain tidak menerima kode atau permintaan verifikasi. Untuk WhatsApp, request dan confirm dipisah menjadi dua endpoint backend.
- Challenge berlaku 5 menit, maksimal 5 percobaan, dan maksimal 3 kali kirim ulang. Cooldown WhatsApp mengikuti `retry_after` dari respons backend; contoh simulasi adapter adalah 60 detik. Cooldown email tetap mengikuti aturan OTP email.
- Sesi setelah verifikasi berlaku 10 menit pada memori halaman.
- Ubah data atau mulai ulang mengharuskan pembuatan challenge baru.

Ini masih simulasi antarmuka pada build saat ini. Tidak ada pengiriman email atau WhatsApp sungguhan karena backend/GOWA belum dikonfigurasi. Pada produksi, GOWA hanya dipanggil backend; token disimpan dalam bentuk hash, GET halaman bersifat read-only, dan POST Konfirmasi melakukan konsumsi token secara atomik. Status lokal bukan bukti penguasaan kontak pada perangkat lain.

### Langkah 3 — Pemeriksaan identitas dan transaksi

Setelah kanal pilihan berhasil diverifikasi, aplikasi mencari identitas hanya pada Lembaga yang membuka tautan (kunci internal `tenantId`) dan periode terkait. Pencocokan dilakukan pada kontak sesuai kanal verifikasi, dinormalisasi, serta nama yang harus cocok dengan identitas tersimpan. Jika QR kartu dipindai, hasil scan harus cocok dengan person yang sama; scan tidak menggantikan verifikasi satu kanal kontak.

Kasus ambigu dihentikan dan diarahkan ke petugas, antara lain:

- satu kontak terhubung ke beberapa identitas;
- nomor WhatsApp dan email mengarah ke orang berbeda;
- kontak ditemukan tetapi nama tidak cocok.

Aplikasi tidak otomatis menggabungkan dua data hanya karena nomor HP/email sama. Pada prototype per 1 Desember 2026, nomor HP dan email yang diisi juga ditolak bila sudah digunakan person lain dalam Lembaga yang sama. Aturan ketat ini mengurangi hasil pencarian ambigu, tetapi dapat menolak keluarga yang berbagi satu kontak; pengecualian keluarga/wali belum diputuskan untuk produksi. Ini tidak membatalkan keputusan terpisah pada 3 Desember 2026 bahwa tanggungan boleh dicatat sebagai nama+hubungan atau jumlah saja; kedua kebijakan memiliki tujuan berbeda.

### Kartu Muzakki lembaga setelah OTP

Jika QR kartu dipindai pada Langkah 1, sistem memeriksa bahwa kartu aktif dan diterbitkan oleh Lembaga dari tautan yang sedang dibuka. Nama dan setiap kontak yang diisi harus sesuai dengan data person pemilik kartu; nomor HP atau email yang tidak disertakan tidak menjadi syarat tambahan. Jika email dan WhatsApp disertakan, pengguna memilih satu kanal untuk verifikasi; hanya kanal terpilih yang diverifikasi dan QR tidak membuka histori atau transaksi sebelum proses tersebut berhasil.

Jika setelah OTP person belum ditemukan, aplikasi membuat person tenant-scoped dan langsung menerbitkan kartu sebelum warga membuat transaksi. Kartu memakai kode unik dan QR `SIZISNUR|MUZAKKI|tenantId|personId|cardCode`. Modal/popup browser menampilkan pesan simulasi WhatsApp/email beserta pratinjau kartu gambar yang memiliki QR, serta opsi unduh PNG dan cetak/simpan PDF. Person yang sudah memiliki kartu tidak mendapat kartu duplikat.

Kartu hanya berlaku pada Lembaga penerbit. Token kartu dari tenant lain, kartu nonaktif, atau token yang tidak cocok dengan data person akan ditolak. Kartu identitas ini berbeda dari QR formulir publik dan QR transaksi Pending.

### Langkah 4 — Transaksi

Jika tidak ada rencana yang masih belum diselesaikan, warga dapat mengisi formulir zakat dan kalkulator berdasarkan tarif lembaga. Daftar yang tersedia mengikuti kalkulator prototype: Zakat Fitrah, Zakat Maal, Zakat Profesi, Fidyah, Kafarat, dan Infak/Sedekah.

Sebelum kalkulator menyimpan transaksi, jumlah tanggungan pada identitas publik/person dipakai untuk menyelaraskan total jiwa seluruh baris Zakat Fitrah, termasuk bila pembayaran dipisah menjadi Fitrah uang dan beras. Jika belum ada data tanggungan, nilai awal Fitrah adalah satu jiwa. Rincian media Fitrah tidak boleh lebih banyak daripada total jiwa tanggungan. Kategori selain Fitrah tetap memakai kuantitasnya sendiri.

Transaksi disimpan dengan:

- `source: public-intake`;
- `tenantId` dan `periodId` dari tautan;
- `personId` hasil identitas atau person baru;
- `status: pending`;
- nomor transaksi dengan awalan `PU-`;
- masa verifikasi transaksi maksimal 2 jam sejak transaksi dibuat atau sampai periode ditutup, mana yang lebih dahulu; warga wajib menunjukkan QR ke meja Amil sebelum tenggat;
- kontak dan kanal OTP simulasi yang digunakan.

Transaksi muncul pada daftar transaksi lembaga yang sama sehingga petugas dapat melanjutkan pemeriksaan QR, penerimaan fisik, akad, dan verifikasi memakai alur operasional yang sudah tersedia.

### Langkah 5 — Domisili dan Master Wilayah

- Formulir publik memakai kontrol domisili yang sama dengan input identitas Operator/Amil.
- Bila memilih **Warga daerah**, warga memilih RW dan RT dari Master Wilayah Lembaga yang aktif; daftar RT mengikuti RW yang dipilih.
- Bila memilih **Non-daerah**, kolom RW/RT disembunyikan dan nilai relasi wilayah Lembaga tidak disimpan.
- Master Wilayah yang kosong harus dilengkapi Admin Lembaga sebelum opsi Warga daerah dapat dipakai. Warga luar daerah tetap dapat melanjutkan dengan pilihan Non-daerah.

### Langkah 6 — Modul input transaksi bersama

Formulir publik menggunakan pembangun form, mesin kalkulasi, parser baris, pemeriksaan kelebihan, model rincian, dan renderer struk yang sama dengan Layanan Mandiri Muzakki serta input konter Operator/Amil. Satu pembayar dapat menginput maksimal tujuh kombinasi unik dalam satu nomor transaksi/QR: Fitrah uang, Fitrah beras, Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Kombinasi yang telah dipilih tidak dapat dipilih ulang; tombol tambah mengambil kombinasi yang masih tersedia dan baris dapat dihapus. Dalam aturan prototype, media beras tersedia untuk Fitrah; kategori lain menggunakan uang. Total uang (Rp) dan beras (kg) dihitung terpisah. Jumlah jiwa Fitrah uang/beras tetap disinkronkan ke tanggungan dan ditolak bila jumlah rincian media melebihi target.

Label **Sumber Input** pada transaksi publik menggunakan format `Publik (INISIAL)` berdasarkan nama Muzakki yang mengisi formulir. Label ini konsisten dengan format `Amil (INISIAL)`, `Konter (INISIAL)`, dan `Mandiri (INISIAL)` pada kanal lain; enum teknis asal transaksi tidak diubah.

- Input Rupiah diformat dengan titik ribuan sesuai lokal Indonesia, misalnya `1.250.000`.
- Input beras menerima koma desimal, misalnya `2,5` kg.
- Setiap baris menampilkan kewajiban, nilai dibayar, kekurangan/kelebihan, dan parameter kategori yang relevan.
- Kewajiban positif pada setiap rincian harus dibayar minimal sesuai estimasi; kurang bayar ditolak. Kelebihan Fitrah/Maal/Profesi/Fidyah/Kafarat dialihkan ke Infak/Sedekah pada media yang sama setelah persetujuan. Dialog tidak menyediakan opsi menyimpan kelebihan pada kategori asal.
- Struk publik memakai renderer yang sama dengan transaksi petugas dan Muzakki: identitas Lembaga, nomor, status, semua baris dan media, unit, total uang/beras, serta QR aktif bila transaksi belum terminal.

Rincian kalkulasi dan aturan yang sama lintas jalur tercatat pada `docs/INPUT_TRANSAKSI_TERPADU.md`.

## 5. Deteksi transaksi yang sudah ada

Setelah verifikasi kontak simulasi, pencarian dibatasi pada tenant dan periode tautan. Status `pending` diperlakukan sebagai transaksi belum selesai yang menghalangi pembuatan transaksi baru. Halaman memperlihatkan transaksi yang ditemukan dan membuka bukti/QR.

Status yang sudah disahkan Amil/diteruskan ke Bendahara/selesai rekonsiliasi tidak dianggap sebagai transaksi unpaid. Riwayat transaksi tersebut ditampilkan pada bagian riwayat; warga dapat melanjutkan formulir baru sesuai aturan prototype. Di produksi, kebijakan bisnis perlu diputuskan apakah transaksi baru boleh dibuat setelah pembayaran sebelumnya selesai.

## 6. Pembatalan publik

Pembatalan bukan penghapusan. Pada prototype, pembatalan dapat dilakukan hanya bila seluruh syarat berikut dipenuhi:

- transaksi milik `personId` hasil sesi kontak yang telah diverifikasi;
- `tenantId` cocok dengan tautan yang dibuka;
- sumber transaksi `public-intake` atau `self-service`;
- status tepat `pending`;
- belum memiliki penanda `verifiedAt`, `verifiedBy`, `handledBy`, `operatorId`, `assignedAmilId`, `shiftId`, atau `depositId`;
- belum tercantum pada berita acara/setoran;
- belum kedaluwarsa;
- alasan pembatalan minimal 5 karakter dan konfirmasi dicentang.

Jika memenuhi syarat, status menjadi `batal`; alasan, waktu, kanal, dan event audit disimpan. QR transaksi batal tidak ditampilkan lagi sebagai QR aktif. Status `paid`, `disetor`, `kas_diterima`, `terverifikasi`, atau transaksi yang sudah diproses petugas tidak dapat dibatalkan dari Portal Publik.

Pemeriksaan pada browser hanya simulasi. Produksi harus mengulang seluruh pemeriksaan secara atomik di backend, bukan mempercayai nilai yang dikirim browser.

## 7. Batasan prototype yang harus dipahami

| Area | Kondisi simulasi | Konsekuensi |
|---|---|---|
| Database | `localStorage` pada satu browser | Perangkat warga tidak tersinkron ke perangkat petugas |
| Tautan/QR | Token dicatat pada data lokal | QR yang dibuka di perangkat lain biasanya tidak menemukan data tautannya |
| OTP | Kode dibuat dan ditampilkan di halaman | Tidak ada verifikasi nomor/email sungguhan |
| Pencarian identitas | Query pada dataset lokal | Bukan pemeriksaan identitas resmi |
| Anti-duplikasi | Validasi JavaScript lokal | Tidak tahan race condition antar perangkat |
| Pembatalan | Mutasi object lokal dan audit demo | Tidak tahan manipulasi DevTools atau perubahan data browser |
| Bukti | QR/struk dihasilkan sisi browser | Bukan kuitansi resmi, bukan bukti uang/beras diterima |
| Pembayaran | Tidak ada payment gateway/bank | Tidak ada dana sungguhan yang diterima |
| Audit | Record pada localStorage | Dapat diubah oleh pemilik browser |
| Offline | Shell aplikasi dapat di-cache | Tidak ada sinkronisasi transaksi cloud |

**Cara mengevaluasi di satu perangkat:** login sebagai Admin/Amil/Operator, terbitkan tautan, buka pratinjau pada browser yang sama, isi data sintetis, selesaikan OTP email dari pop-up atau WhatsApp Reverse OTP dengan mengirim kode dari kontak yang sama melalui Kanal Pesan Demo, buat transaksi, kemudian buka menu transaksi sebagai petugas (tetap pada browser dan dataset yang sama). Untuk meniru perpindahan warga ke petugas, salin link dan buka tab lain pada profil browser yang sama. Jangan menganggap ini uji lintas perangkat.

## 8. Persyaratan keamanan dan arsitektur produksi

Semua item berikut merupakan pekerjaan sebelum Portal Zakat Publik boleh dipakai warga secara nyata.

### 8.1 Backend, database, dan isolasi tenant

- Sediakan API backend dan database relasional bersama (misalnya PostgreSQL) dengan transaksi ACID.
- Semua operasi publik menggunakan HTTPS.
- Tenant ditentukan dari token tautan yang diverifikasi server; jangan mempercayai `tenantId` dari payload browser.
- Terapkan tenant scoping pada setiap query serta Row-Level Security bila sesuai arsitektur.
- Pastikan primary/foreign key dan relasi transaksi, person, periode, dan tenant diverifikasi server.
- Tidak boleh menyertakan data tenant lain pada response publik, error, log, export, maupun cache.
- Jangan meletakkan secret, API key provider, signing key, atau database credential di JavaScript/browser.
- Tentukan sumber kebenaran untuk periode aktif, status lembaga, tarif, dan status transaksi pada server.

### 8.2 Token tautan publik dan QR formulir

- Gunakan CSPRNG sisi server dengan entropi minimal 256 bit untuk token opaque.
- Simpan hash token di database; jangan menyimpan token mentah bila tidak diperlukan.
- Token tidak memuat nama, nomor HP, email, alamat, ID transaksi, atau informasi pribadi.
- Tautan memiliki status aktif/dicabut, masa berlaku, tanggal penerbitan, pencabut, dan rotasi token.
- Sediakan tombol cabut dan terbitkan ulang; cabut token lama secara server-side.
- Batasi permission token hanya untuk form publik pada satu tenant dan periode, bukan akses umum ke API tenant.
- Atur kebijakan referrer, query logging, dan analytics agar token tidak bocor melalui log, pihak ketiga, screenshot, atau URL referer.
- QR banner harus dapat diuji dan dicabut; sertakan identitas lembaga yang mudah dikenali tanpa menampilkan PII.

### 8.3 OTP dan verifikasi kontak

- Integrasikan GOWA melalui backend SiZisNur dengan challenge Reverse OTP (misalnya `POST /api/auth/whatsapp/challenges`) dan webhook inbound (misalnya `POST /api/wa-webhook`). Tidak ada OTP outbound untuk verifikasi akun: pengguna mengirim kode dari chat yang dimulai sendiri. Webhook memvalidasi signature/replay, sender JID/nomor dari metadata provider, challenge, tenant, purpose, TTL, percobaan, dan transisi atomik. Nama endpoint adalah kontrak rancangan, bukan endpoint yang tersedia pada prototype. SMS bukan kanal verifikasi yang direncanakan pada tahap ini.
- OTP dibuat dengan CSPRNG pada server, di-hash saat disimpan, sekali pakai, maksimum 5 menit, dan terikat pada tujuan, kontak, tenant, serta sesi.
- Terapkan batas kirim/resend, batas percobaan, cooldown, lockout adaptif, deteksi otomatisasi, dan rate limit per IP, nomor, email, token, serta perangkat.
- Jangan mengembalikan OTP pada response API; jangan menulis OTP atau isi lengkap pesan ke log.
- Pesan error tidak boleh membocorkan apakah nomor/email telah terdaftar (anti-enumeration).
- Gunakan idempotency untuk permintaan kirim ulang dan kendalikan biaya/provider abuse.
- OTP hanya membuktikan akses ke kontak, bukan identitas hukum atau kepemilikan tunggal nomor yang dipakai keluarga. Kasus kontak bersama/duplikat harus mempunyai verifikasi tambahan oleh petugas.
- Siapkan proses kegagalan provider, delivery status, retry aman, dan kanal alternatif yang tidak melemahkan pemeriksaan.

### 8.4 Identitas, privasi, dan persetujuan

- Tentukan data yang benar-benar diperlukan; minimalkan data dan hindari meminta data sensitif tanpa dasar yang jelas.
- Berikan pemberitahuan privasi sebelum pengiriman: pengendali data, tujuan, dasar pemrosesan, kategori data, masa simpan, penerima data, hak subjek, dan kontak pengaduan.
- Rekam versi pemberitahuan/persetujuan, timestamp, sumber, dan tindakan pengguna sesuai dasar pemrosesan yang telah ditetapkan penasihat hukum.
- Tentukan retensi untuk form gagal, OTP, identitas, transaksi batal/kedaluwarsa, bukti, dan audit; lakukan penghapusan atau anonimisasi sesuai kebijakan.
- Enkripsi koneksi dengan TLS; enkripsi data sensitif saat tersimpan dan kelola kunci terpisah dari database.
- Redaksi nomor HP/email/alamat pada log, telemetry, error report, dan dashboard yang tidak membutuhkan detail.
- Sediakan prosedur koreksi, akses, ekspor, dan penghapusan data sesuai ketentuan pelindungan data yang berlaku.
- Lakukan tinjauan hukum dan privasi sebelum publikasi, termasuk UU Pelindungan Data Pribadi dan aturan terkait pengelolaan zakat.

### 8.5 Pencocokan identitas dan anti-duplikasi

- Cocokkan berdasarkan Lembaga dan periode; tetapkan algoritma normalisasi nomor Indonesia/email dan aturan perubahan kontak.
- Perilaku prototype saat ini: nomor HP dan email yang diisi harus unik di dalam satu tenant; normalisasi nomor Indonesia dan email dipakai sebelum perbandingan. Kontak identik lintas tenant tetap dapat digunakan pada membership berbeda.
- Jangan menganggap aturan unik prototype sebagai kebijakan final. Stakeholder perlu memutuskan alur keluarga dengan kontak bersama, wali/pengasuh, kontak alternatif, verifikasi manual, koreksi kontak, dan pencegahan pengambilalihan akun.
- Bila record legacy menghasilkan lebih dari satu kecocokan, nama/kontak tidak selaras, atau QR tidak menunjuk person yang sama, hentikan alur mandiri dan arahkan ke petugas tanpa membocorkan data orang lain.
- Terapkan unique/partial index atau mekanisme lock transaksi untuk mencegah lebih dari satu transaksi terbuka untuk kunci bisnis yang disepakati (tenant, periode, person/account, jenis aturan bila diperlukan).
- Periksa status transaksi pada server tepat sebelum insert.
- Gunakan idempotency key untuk mencegah double-submit akibat klik berulang, jaringan terputus, refresh, atau retry.
- Prototype saat ini menerapkan keputusan stakeholder tujuh kombinasi rincian unik per pembayar dalam satu nomor transaksi/QR, dengan Fitrah uang dan beras sebagai dua kombinasi terpisah. Duplikasi ditolak di mesin transaksi; kurang bayar pada kewajiban positif ditolak; kelebihan dialihkan ke Infak/Sedekah pada media yang sama. Lihat `docs/KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md`. Sebelum produksi, tetap diperlukan desain pencatatan akuntansi, batas transaksi aktif per periode, pengembalian, settlement parsial, dan validasi ulang aturan di server.

### 8.6 State machine transaksi, QR transaksi, dan bukti

- Tetapkan state machine yang eksplisit dan tervalidasi server: dibuat/pending, diproses, paid, disetor, rekonsiliasi, terverifikasi, batal, kedaluwarsa, ditolak, serta aturan transisinya.
- Hanya actor yang berwenang yang dapat memindahkan status; publik tidak dapat mengubah `paid` atau mengesahkan penerimaan.
- QR transaksi membawa identifier opaque/signed token tanpa PII; verifikasi harus memeriksa tenant, serial, status, masa berlaku, dan signature di server.
- Gunakan HMAC atau tanda tangan digital dengan key yang disimpan server untuk QR yang perlu diverifikasi offline/antar sistem; tetapkan rotasi key.
- Struk rencana harus jelas berbeda dari kuitansi pembayaran. Kuitansi resmi hanya dibuat setelah proses penerimaan dan verifikasi yang ditetapkan lembaga selesai.
- QR transaksi batal/kedaluwarsa/terpakai harus ditolak server, bukan sekadar disembunyikan oleh UI.

### 8.7 Pembatalan atomik dan audit

- Endpoint pembatalan harus mengunci row atau menggunakan compare-and-swap/version agar tidak bentrok dengan verifikasi Amil.
- Backend memeriksa tenant, person, source, status, expiry, actor, shift, setoran, dan setiap penanda proses panitia pada saat yang sama dengan update status.
- Bila Amil memproses transaksi lebih dahulu, pembatalan publik harus gagal; bila pembatalan lebih dahulu, Amil tidak boleh mengesahkan QR lama.
- Simpan alasan, waktu server, pihak, channel, request ID, versi state, serta hasil keputusan pada audit append-only.
- Jangan menghapus transaksi asal; koreksi/pembatalan harus menjadi event yang dapat ditelusuri.
- Audit harus memiliki kontrol akses, integrity protection, retensi, monitoring, serta backup terpisah.

### 8.8 Proteksi aplikasi dan infrastruktur

- Gunakan secure session cookie `HttpOnly`, `Secure`, `SameSite` atau pola token yang sesuai threat model; jangan simpan session produksi di `localStorage`.
- Terapkan CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, proteksi clickjacking, CORS allowlist, dan CSRF control bila menggunakan cookie.
- Validasi schema dan batas ukuran semua input di server; encode output, cegah XSS, SQL injection, SSRF, path traversal, mass assignment, dan insecure direct object reference.
- Gunakan CAPTCHA/bot management yang ramah warga, rate limiting, WAF, monitoring pola request, dan proteksi denial-of-wallet pada OTP.
- Terapkan MFA untuk Admin lembaga dan Root; role dan kewenangan diperiksa pada setiap API, bukan hanya menu.
- Terapkan least privilege, pemisahan tugas, dan audit perubahan role/tautan/tarif/periode.
- Kelola secret di secret manager; lakukan rotasi dan pencabutan kredensial vendor.
- Siapkan backup terenkripsi, pemulihan berkala, rencana insiden, notifikasi pelanggaran data, pemantauan, dan disaster recovery.

### 8.9 Uji pra-produksi dan operasi

- Threat modeling serta security review berdasarkan alur warga, petugas, Lembaga, provider OTP, QR, dan transaksi.
- Unit/integration tests untuk tenant isolation, OTP abuse, duplicate concurrency, state transition, pembatalan race, token revoke, dan akses lintas person.
- Penetration test eksternal dan pengujian OWASP ASVS/Top 10 yang relevan.
- Uji perangkat Android/iOS, browser, aksesibilitas, jaringan lambat/putus, provider OTP gagal, dan beban puncak Ramadan.
- UAT bersama Admin, Amil, Operator, Bendahara, Pengurus, dan warga.
- Tetapkan SOP antrian lapangan, verifikasi fisik, fallback manual, pelatihan, serta prosedur saat koneksi/provider down.
- Tetapkan pemilik proses, SLA, helpdesk, monitoring, dan respons insiden.

## 9. Checklist gate sebelum produksi

- [ ] Backend dan database bersama tersedia dan diuji.
- [ ] Isolasi tenant ditetapkan dan telah diuji.
- [ ] Token tautan opaque di-hash di server, dapat dicabut, dan kedaluwarsa.
- [ ] Provider OTP sungguhan terintegrasi dan anti-abuse aktif.
- [ ] Kebijakan pencocokan identitas dan keluarga dengan kontak bersama (termasuk wali/kontak alternatif) disetujui. Keputusan fungsional input tanggungan opsional telah disahkan; yang belum selesai adalah verifikasi kontak dan tata kelola produksi.
- [ ] Pencegahan duplikasi atomik dan idempotency aktif.
- [ ] State machine dan aturan pembatalan diverifikasi backend.
- [ ] QR transaksi ditandatangani/diotorisasi server dan tidak memuat PII.
- [ ] Bukti rencana dibedakan dari kuitansi pembayaran resmi.
- [ ] Privasi, retensi, persetujuan, dan prosedur hak subjek disahkan.
- [ ] Enkripsi, session hardening, WAF/rate limit, audit, monitoring, backup, dan incident response siap.
- [ ] Threat modeling, code review, penetration test, UAT, dan persetujuan stakeholder selesai.

## 10. Pengujian prototype

Tes otomatis: `node tests/public-intake.test.cjs`.

Tes tersebut mencakup:

- role pengelola tautan Admin/Amil/Operator dan penolakan Bendahara;
- penerbitan token, binding tenant/periode, tampilan QR dan halaman manager;
- akses form tanpa login dan penanda simulasi;
- data warga tidak terekspos sebelum verifikasi OTP;
- OTP demo dan sesi kontak;
- pemindaian QR kartu pada form publik, pemeriksaan tenant pemilik, dan pembuktian bahwa tahap OTP tetap diwajibkan;
- pembuatan identitas dan kartu tenant-scoped setelah OTP, simulasi pesan berisi pratinjau kartu QR, serta transaksi Pending tenant-scoped;
- deteksi transaksi unpaid dan blokir duplikasi;
- akses bukti dan pembatalan yang memenuhi syarat;
- larangan pembatalan setelah diproses petugas atau berstatus Paid;
- riwayat Paid tidak memblokir rencana baru;
- pencabutan tautan dan isolasi data lintas tenant.

Tes ini menggunakan mock browser Node dan tidak menguji pengiriman OTP/provider, perangkat lain, backend, produksi, atau keamanan nyata.


## Tanggungan keluarga pada Formulir Publik — keputusan stakeholder 3 Desember 2026

Panel tanggungan berada pada langkah identitas, bukan registrasi akun Muzakki global. Pengisi dapat melewatinya, mencatat nama lengkap dan hubungan anggota, atau hanya memasukkan jumlah. Data yang dipilih dipertahankan selama OTP demo; setelah verifikasi, data disimpan/diperbarui pada identitas person yang sesuai. Form transaksi membaca tanggungan tersebut sebagai acuan total jiwa Zakat Fitrah lintas media. Keputusan ini telah disahkan dan bukan lagi kebutuhan validasi stakeholder yang tertunda. Detail struktur, aturan default, validasi dan pengecualian akun mandiri terdapat pada `KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md`.
