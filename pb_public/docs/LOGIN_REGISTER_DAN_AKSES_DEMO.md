# Login, Registrasi, dan Akses Demo SiZisNur

## 1. Pilihan akses awal

Halaman awal autentikasi memiliki dua jalur utama:

- **Login sebagai Muzakki** — untuk akun pribadi yang mendaftar secara mandiri.
- **Login sebagai Panitia** — untuk akun anggota tim yang dibuat oleh Admin lembaga.

Di bagian terpisah tersedia **Akses Demo Langsung per akun/role**. Halaman ini sengaja dipisahkan dari form login dan hanya untuk melewati autentikasi ketika demonstrasi atau UAT.

## 2. Login Muzakki dan pendaftaran mandiri

Login Muzakki menggunakan username/email dan password. Jika belum memiliki akun, tautan **Tidak punya akun? Daftar di sini** membuka halaman registrasi mandiri.

Data profil yang diminta:

1. Nama lengkap
2. Nomor WhatsApp (opsional)
3. Email (opsional)
4. Alamat lengkap
5. Password dan konfirmasi password sebagai kredensial login

Password baru wajib minimal 12 karakter dan memuat huruf besar, huruf kecil, angka, serta simbol. Form menampilkan indikator kekuatan dan status kecocokan konfirmasi secara langsung. Minimal salah satu kontak aktif harus diisi (email atau nomor WhatsApp); keduanya boleh diisi, tetapi tidak wajib bersamaan. Jika hanya satu kontak tersedia, kanal itu digunakan. Jika email dan WhatsApp sama-sama diisi, pengguna memilih satu kanal melalui modal sebelum verifikasi dimulai; challenge hanya dibuat untuk kanal terpilih, sedangkan kontak yang tidak dipilih tetap belum terverifikasi. Email atau nomor WhatsApp yang sudah diverifikasi dapat dipakai sebagai pengenal saat login. Registrasi ini tidak meminta pilihan lembaga dan tidak membuat person, kartu Muzakki, atau membership lembaga. Setelah masuk, Muzakki memilih lembaga melalui menu Layanan Mandiri. Ketika membership berhasil dibuat (termasuk persetujuan penggunaan data), aplikasi membuat person dan kartu QR khusus Lembaga itu serta menampilkan simulasi pesan ke kontak yang terdaftar. Akun yang bergabung ke beberapa Lembaga memiliki kartu terpisah untuk masing-masing membership.

## 3. Login Panitia dan pendaftaran lembaga

Login Panitia hanya menerima akun dengan role lembaga (Admin, Pengurus, Operator, Amil, Bendahara, atau Relawan). Akun Muzakki dan Admin SiZisNur root tidak diterima pada jalur ini.

Panitia tidak mendaftarkan akun sendiri. Admin lembaga membuat akun petugas melalui menu **Akun & Peran**, mengisi nama lengkap, nomor WhatsApp, email, role, password awal, serta konfirmasi password. Password awal mengikuti kebijakan minimal 12 karakter dengan huruf besar, huruf kecil, angka, dan simbol. Nomor WhatsApp dan email wajib diisi. Nomor harus sudah terdaftar di WhatsApp; nomor seluler yang tidak memakai WhatsApp tidak dapat dipakai untuk verifikasi. Saat mengedit akun, Admin dapat memperbarui kontak dan mengganti password.

Pencegahan duplikasi berlaku pada Lembaga dan role yang sama: email dibandingkan tanpa membedakan huruf besar/kecil, sedangkan nomor WhatsApp dinormalisasi (spasi/tanda baca dibuang dan awalan 08/8 disetarakan dengan 628). Jika email **atau** nomor WhatsApp sudah dipakai pada role yang sama, penyimpanan ditolak. Kontak yang sama tetap boleh dipakai oleh orang yang sama pada role berbeda, misalnya Operator sekaligus Amil. Login Panitia meminta pilihan role agar akun dengan kontak yang sama tidak tertukar.

Nama tidak digunakan sebagai kunci unik. Jika nama lengkap sama tetapi kontak menunjukkan orang berbeda, form meminta **Nama panggilan / penanda** yang unik untuk membedakan tampilan dan penyebutan petugas. Nama panggilan ini ditampilkan pada daftar akun, akses demo, dan nama petugas di modul penugasan. Nilai nomor HP yang disediakan untuk akun demo adalah data sintetis untuk pengujian, bukan kontak orang sungguhan.

Tautan pendaftaran pada layar login Panitia membuka **Pendaftaran Lembaga**, bukan form akun Panitia. Pemohon mengisi nama lembaga, nama penanggung jawab, email, nomor WhatsApp, dan alamat. Pengajuan disimpan dengan status menunggu. Tombol pengajuan pada landing page diarahkan kembali ke jalur Login Panitia, sehingga tidak ada modal register lembaga yang memintas proses login dan link pendaftaran tersebut.

Setelah Admin SiZisNur menyetujui pengajuan, sistem membuat lembaga beserta satu akun **Admin awal**. Nomor WhatsApp penanggung jawab wajib diisi dan harus terdaftar di WhatsApp dan disalin ke data kontak Admin awal (dapat diubah pada form peninjauan). Prototype menghasilkan password sementara secara acak dan menampilkannya pada konfirmasi persetujuan. Admin awal wajib mengganti password pada login pertama. Akun petugas lainnya tetap dibuat oleh Admin lembaga dari menu Akun & Peran.

## 4. Akses Demo Langsung

Pilih **Akses Demo Langsung** pada halaman pilihan awal untuk melihat seluruh akun demo aktif. Menekan salah satu tile langsung membuka workspace sesuai role, tanpa melalui form email/password. Ini bukan jalur login normal dan tidak ditampilkan bercampur di halaman login.

## 5. Kredensial seed

Akun berikut tersedia untuk menguji form login simulasi. Kredensial ini hanya untuk data sintetis prototype:

| Jalur | Username / Email | Password |
|---|---|---|
| Muzakki | `muzakki01@sizisnur.test` | `Muzakki#2026` |
| Admin Masjid An-Nur | `admin.annur@sizisnur.test` | `Admin#2026` |
| Operator | `operator@sizisnur.test` | `Demo#2026` |
| Amil | `amil01@sizisnur.test` | `Demo#2026` |
| Bendahara | `bendahara@sizisnur.test` | `Demo#2026` |
| Relawan | `relawan@sizisnur.test` | `Demo#2026` |
| Pengurus | `pengurus@sizisnur.test` | `Demo#2026` |
| Admin Al-Hikmah | `admin.alhikmah@sizisnur.test` | `Admin#2026` |
| Admin SiZisNur | `root@sizisnur.demo` | `Root#2026` (Akses Demo Langsung) |

Akun Operator, Amil, Bendahara, Relawan, Pengurus, dan Admin dapat diuji melalui jalur **Login sebagai Panitia**. Akun root sengaja tidak masuk jalur Panitia.

## 6. Login sosial

Tombol Google, Facebook, dan Microsoft tersedia pada form login. Menu Akun & Keamanan juga menyediakan aksi tautkan provider. Pada prototype, penautan dan login sosial menjalankan simulasi persetujuan OAuth2 PocketBase secara lokal. Pengguna melihat layar persetujuan tiruan dan memilih Setujui dan tautkan/masuk; relasi provider disimpan sebagai metadata lokal. Tidak ada redirect, callback, token, SDK, endpoint, atau server PocketBase yang dipanggil. Ini mensimulasikan alur OAuth2, bukan autentikasi provider sungguhan. Integrasi sebenarnya membutuhkan aplikasi OAuth/OIDC masing-masing provider, redirect URI HTTPS, validasi token di backend, serta pemetaan akun. Apple telah diganti dengan Microsoft pada tampilan login.

## 7. Verifikasi kontak: Email OTP atau WhatsApp Reverse OTP

Prototype menyediakan simulasi verifikasi satu kanal pada tiap proses. Email memakai kode OTP enam digit pada pop-up pesan sementara. WhatsApp memakai **Reverse OTP / Out-of-Band Authentication**: kode enam digit ditampilkan pada halaman verifikasi, lalu pengguna membuka Kanal Pesan Demo → WhatsApp dan mengirim kode dari kontak yang sama. Challenge memeriksa kode dan nomor pengirim simulasi, berlaku lima menit, maksimal lima percobaan, maksimal tiga penerbitan ulang, dan cooldown 30 detik. Pada produksi, sender harus diverifikasi dari metadata webhook GOWA. Build ini belum memiliki backend/webhook dan tidak mengirim pesan WhatsApp sungguhan. SMS tidak didukung untuk verifikasi.

- Registrasi mandiri Muzakki: minimal satu kontak aktif (email atau nomor WhatsApp) wajib diisi. Jika keduanya diisi, modal meminta pilihan email atau WhatsApp dan hanya satu challenge dibuat. Akun dibuat setelah kanal terpilih berhasil diverifikasi; kontak lain tetap belum terverifikasi.
- Pengajuan lembaga: email dan nomor WhatsApp pemohon tersedia sebagai pilihan, tetapi hanya satu kanal yang dipilih dan diverifikasi sebelum pengajuan disimpan. Setelah disetujui root, status kanal terpilih diteruskan ke akun Admin awal.
- Login Muzakki/Panitia: setelah password benar, akun yang belum memiliki satu pun kontak terverifikasi memilih satu kanal untuk verifikasi sebelum sesi pertama dibuat. Setelah satu kanal berhasil diverifikasi, login berikutnya tidak memaksa verifikasi kontak kedua; kontak lain dapat diverifikasi secara terpisah dari Akun & Keamanan.
- Verifikasi/perubahan kontak pada **Akun & Keamanan**: perubahan profil atau kontak dikonfirmasi melalui satu kanal pilihan. Kontak baru yang tidak dipilih atau tidak diverifikasi tetap berstatus belum terverifikasi dan dapat diverifikasi terpisah. Untuk Muzakki, email/WhatsApp pada identitas login, akun, dan membership person diperbarui secara konsisten.
- Perubahan password dari pengaturan akun: password saat ini harus benar dan pengguna memilih satu kanal kontak untuk menyelesaikan verifikasi simulasi.
- Lupa password melalui form login maupun **Akun & Keamanan**: Muzakki dapat mencari akun dengan email/nomor WhatsApp; Panitia harus memilih role (Admin, Pengurus, Operator, Amil, Bendahara, atau Relawan). Satu kanal kontak terdaftar yang dipilih harus berhasil diverifikasi sebelum password baru diterima. Akun root memiliki pengaturan akun pada konsol platform, bukan jalur Login Panitia.
- Portal Zakat Publik: tetap memakai flow OTP publik yang terpisah untuk mengakses identitas/transaksi pada lingkup tautan lembaga dan periode.

Untuk identitas person Muzakki pada masing-masing Lembaga, nama lengkap sama atau mirip diperiksa dalam lingkup tenant. Konfirmasi menampilkan nama terdaftar, kontak dan alamat yang disamarkan; pengguna menentukan apakah orang yang sama. Jika berbeda, nama panggilan wajib unik hanya untuk nama lengkap yang sama di lembaga tersebut; nama panggilan boleh digunakan ulang untuk nama lengkap berbeda. Registrasi Muzakki global tidak menjalankan pencarian ini sampai pengguna bergabung ke lembaga. Formulir Publik memeriksa kandidat setelah OTP berhasil sekalipun kontak/alamat berbeda. Detail dan batas merge ada pada `docs/VALIDASI_IDENTITAS_DAN_AKUN_KEAMANAN.md`. Nomor WhatsApp dan email yang diisi harus unik di tenant yang sama. Pendaftaran akun mandiri dan formulir publik menerima salah satu kontak saja; semua kontak yang terisi divalidasi formatnya, tetapi hanya satu kanal pilihan diverifikasi dalam satu proses. Kontak yang sama masih dapat digunakan pada tenant berbeda. Ini aturan evaluasi prototype untuk menjaga pencarian dan bukan keputusan final mengenai keluarga/wali yang berbagi kontak; pengecualian serta metode verifikasi manual harus disetujui stakeholder sebelum produksi. Keputusan stakeholder 3 Desember 2026 tentang input tanggungan keluarga opsional adalah hal yang berbeda: pengisian nama+hubungan atau jumlah saja pada person per Lembaga. Form registrasi akun global Muzakki tetap tidak memuat input tanggungan; data keluarga dikelola setelah login di Layanan Mandiri.

Kartu Muzakki dapat dibuka dari Layanan Mandiri pada membership aktif sebagai PNG atau melalui Cetak / Simpan PDF. Kartu berlaku hanya pada Lembaga penerbit. Formulir Publik dapat membaca QR kartu untuk mengisi identitas, tetapi tetap meminta pengguna memilih dan menyelesaikan satu kanal verifikasi; pemindaian tidak menggantikan verifikasi kontak.

Kolom email/nomor WhatsApp yang hanya berfungsi sebagai **informasi operasional**—misalnya kontak profil lembaga, data Muzakki/Mustahik yang dicatat petugas pada layanan walk-in/konter, atau kontak opsional pada tiket bantuan—tidak otomatis menjadi identitas login dan tidak memicu OTP. Pada input identitas dan transaksi konter, email maupun nomor HP/WhatsApp sepenuhnya opsional dan keduanya boleh kosong; nomor HP biasa tetap dapat dicatat karena tidak melewati OTP dan petugas mengonfirmasi identitas di lokasi; jika diisi tetap harus lolos validasi format serta keunikan tenant. Tidak ada OTP untuk jalur konter: petugas mengonfirmasi identitas dan perubahan kontak secara langsung, tatap muka, dengan warga yang hadir. Untuk person Muzakki terdaftar yang datanya diubah melalui transaksi konter, aplikasi meminta konfirmasi tambahan sebelum menyimpan perubahan dan transaksi. Konfirmasi ini hanya berlaku pada jalur konter; perubahan kontak akun mandiri tetap melewati OTP di Akun & Keamanan. Data tersebut tidak boleh dipakai untuk mengklaim atau menggabungkan akun; pembuktian kepemilikan kontak hanya dilakukan melalui alur akun/registrasi/portal yang dijelaskan di atas.

Aturan simulasi OTP autentikasi akun: kode enam digit acak melalui Web Crypto, berlaku **5 menit**, maksimal **5 percobaan** per challenge, maksimal **3 kali kirim ulang**, dan jeda kirim ulang **30 detik**. Challenge memiliki tujuan, kanal, status, waktu kedaluwarsa, hitungan percobaan, serta jejak waktu. Kode dihapus setelah verifikasi berhasil atau challenge dikunci/kedaluwarsa. Kanal yang sudah diverifikasi tidak diminta ulang dalam flow yang sama. Batas Portal Zakat Publik mengikuti implementasi flow publiknya sendiri.

Halaman **Akun & Keamanan** tersedia bagi akun Muzakki dan role lembaga. Pengguna dapat mengubah username, nama lengkap, email, nomor WhatsApp, alamat lengkap, serta password; pengguna juga dapat menautkan Google, Facebook, dan Microsoft. Profil, username, dan perubahan password dilindungi verifikasi melalui satu kanal kontak yang dipilih pada kontak akun yang sudah terdaftar. Kontak baru ditandai belum terverifikasi sampai kanal baru diverifikasi. Tombol sosial hanya simulasi lokal, bukan OAuth produksi. Profil Root tetap dikelola dari pengaturan profil root yang terpisah.

Status `emailVerifiedAt` dan `phoneVerifiedAt` hanya diisi setelah email OTP atau WhatsApp Reverse OTP simulasi selesai. Status tersebut berguna untuk menguji state transition antarmuka dan business logic, tetapi karena kode ditampilkan di browser serta challenge berada pada `localStorage`, hal itu **bukan bukti kepemilikan kontak yang dapat dipercaya**.

## 8. Batasan keamanan dan kebutuhan produksi

Project ini masih berupa prototype browser tanpa server autentikasi maupun provider email atau WhatsApp. SMS tidak digunakan untuk verifikasi dan belum didukung pada alur ini. OTP login/registrasi/pemulihan akun dibuat dan diperiksa di sisi klien; challenge, kode demo, akun, hash password, dan sesi berada pada storage browser. Pengguna yang menguasai perangkat dapat membaca atau mengubah data tersebut. Tidak ada rate limit server, anti-bot, proteksi account enumeration, session revocation terpusat, otorisasi API, atau verifikasi provider sesungguhnya. Karena itu OTP dan pemulihan password hanya mensimulasikan alur yang akan dibangun, bukan keamanan produksi.

Untuk produksi, pindahkan seluruh operasi kredensial dan OTP ke backend: buat kode acak kriptografis di server, simpan hanya hash/representasi aman challenge, kirim melalui provider terverifikasi, validasi challenge secara atomik, terapkan rate limit per akun/IP/perangkat dan cooldown server-side, cegah enumerasi akun dengan respons yang seragam, batasi percobaan, cegah replay, catat audit server, cabut sesi lama setelah reset password, dan sediakan proses pemulihan bila kanal kontak tidak dapat diakses. Ikat challenge pada tujuan, akun, aksi, dan masa berlaku; jangan mempercayai nilai `verifiedAt` yang dikirim klien.

Hash password prototype menggunakan PBKDF2-SHA256 melalui Web Crypto di browser dan bukan pengganti penyimpanan kredensial server. Produksi memerlukan password hashing terkelola (misalnya Argon2id atau bcrypt dengan parameter yang sesuai), session cookie `HttpOnly` + `Secure` + `SameSite`, CSRF protection, MFA untuk role kritis, otorisasi server-side, pemantauan, backup, serta pengujian keamanan. Jangan memakai kredensial seed atau data pribadi/transaksi nyata di lingkungan demo.
\n\nKetentuan rinci validasi progresif password dan ikon provider dijelaskan pada [`PASSWORD_DAN_LOGIN_SOSIAL.md`](PASSWORD_DAN_LOGIN_SOSIAL.md).\n
## 8. Foto profil dan penghapusan akun

Bagian **Foto profil** tersedia pada menu **Akun & Keamanan** untuk akun Muzakki dan akun Panitia. Prototype menerima URL gambar publik berawalan `http://` atau `https://` (maksimal 2.048 karakter); aplikasi tidak mengunggah file atau menyediakan penyimpanan gambar server. URL disimpan pada data akun (`photoUrl`) di `localStorage` dan dipakai pada avatar topbar serta pratinjau pengaturan. Jika URL tidak diisi atau foto dihapus melalui tombol **Hapus foto** dan konfirmasi, avatar kembali ke tampilan default berupa inisial nama akun. URL eksternal dapat berubah, tidak aktif, atau gagal dimuat; dalam kondisi tersebut avatar tetap menampilkan inisial. Gunakan tautan langsung ke gambar yang memang boleh ditampilkan dan jangan memasukkan URL privat/token akses.

Bagian **Hapus akun** meminta password saat ini dan frasa konfirmasi `HAPUS AKUN`. Dampak yang ditampilkan sebelum tindakan mencakup berakhirnya akses login dan data operasional yang sengaja dipertahankan. Penghapusan pada prototype adalah **soft-delete/penonaktifan**, bukan penghapusan permanen semua data: transaksi, setoran, distribusi, membership/kartu, identitas person, dan audit tetap disimpan agar catatan Lembaga tidak kehilangan referensi. Akun yang sudah ditandai dihapus tidak dapat diaktifkan kembali lewat tombol status biasa pada Manajemen Akun.

- **Operator, Amil, Bendahara, Relawan, dan Pengurus**: permintaan dicatat dengan status menunggu persetujuan Admin Lembaga yang sama. Akun tetap aktif selama menunggu. Pemilik akun dapat membatalkan permintaan setelah konfirmasi; Admin dapat menyetujui atau menolak melalui panel **Persetujuan penghapusan akun Panitia** di **Manajemen Akun & Role**. Keputusan Admin meminta konfirmasi tambahan. Jika disetujui, akses dinonaktifkan; shift Amil yang masih terbuka ditutup melalui alur penutupan shift yang sudah ada. Jika ditolak, akun tetap aktif.
- **Admin Lembaga**: penghapusan diproses langsung setelah password dan frasa konfirmasi diverifikasi. Admin aktif terakhir pada Lembaga tidak dapat menghapus akunnya sendiri; aktifkan Admin pengganti terlebih dahulu.
- **Muzakki**: penghapusan menonaktifkan akun global sehingga akses layanan mandiri pada semua Lembaga terhenti. Membership, kartu, person, transaksi ZIS, dan catatan historis per Lembaga tetap dipertahankan.
- **Admin SiZisNur (root)**: merupakan akun sistem terpisah dan tidak dapat dihapus melalui menu Akun & Keamanan Lembaga.

Semua status dan antrean tersebut masih tersimpan pada database prototype di browser yang sama. Tidak ada email/WhatsApp pemberitahuan, proses lintas perangkat, atau penghapusan backend. Kebijakan retensi, hak penghapusan subjek data, periode tunggu, pemulihan, dan verifikasi identitas untuk produksi harus ditetapkan sebelum go-live.
