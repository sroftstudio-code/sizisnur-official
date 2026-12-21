# Validasi Identitas dan Akun & Keamanan

Tanggal implementasi: 4 Desember 2026  
Cakupan: prototype SiZisNur V5 (localStorage, tanpa backend produksi)

## 1. Prinsip arsitektur yang dipertahankan

Akun login, person, dan membership lembaga merupakan tiga konsep berbeda. Akun Muzakki dapat dibuat secara global tanpa person dan tanpa membership. Saat akun itu mendaftar ke suatu lembaga, barulah person dan membership untuk lembaga tersebut dibuat. Satu akun dapat memiliki membership pada beberapa lembaga, dengan person dan kartu yang berbeda pada masing-masing lembaga.

Validasi nama tidak menjadikan nama lengkap sebagai primary key dan tidak melakukan penggabungan record secara otomatis. Relasi transaksi, kartu, membership, dan riwayat tetap menunjuk record person asalnya. Pemilihan “orang yang sama” hanya boleh menggunakan person yang telah terdaftar pada lembaga tersebut pada jalur penciptaan identitas baru yang memang aman untuk menggunakan ulang person itu.

## 2. Aturan pencocokan nama tenant-scoped

Helper terpusat `js/identity-validation.js` dipakai pada jalur input identitas yang telah diintegrasikan. Pencarian hanya memeriksa data pada `tenantId` aktif; hasil dari lembaga lain tidak ikut ditampilkan atau dipakai untuk menentukan konflik.

Nama dinormalisasi (termasuk kapitalisasi, aksen, tanda baca, dan spasi) lalu dibandingkan dengan ukuran kemiripan string/token. Karena ini pendeteksi kandidat, bukan verifikasi identitas, kemiripan tidak pernah dianggap bukti bahwa dua record adalah orang yang sama.

Ketika kandidat ditemukan, dialog menampilkan nama lengkap yang tercatat, kontak yang disamarkan sebagian (email/nomor WhatsApp bila tersedia), dan alamat lengkap yang disamarkan sebagian. Pengguna memilih:

- **Orang yang sama:** pada jalur pembuatan person baru, gunakan person terpilih yang ada di lembaga aktif. Data kontak/alamat yang sudah terdaftar tidak ditimpa hanya karena nama cocok. Khusus Formulir Publik, OTP hanya membuktikan akses ke kontak yang baru dimasukkan, bukan kepemilikan record terdaftar; karena itu kontak, alamat, dan data keluarga person lama tetap dipertahankan.
- **Orang berbeda:** buat identitas person terpisah dan minta nama panggilan/penanda.
- **Batal:** hentikan proses yang sedang berjalan.

Nama panggilan unik untuk kombinasi nama lengkap yang sama di lembaga yang sama. Contoh `Joko (Jo)` dan `Joko (Joko A)` diperbolehkan, sedangkan dua person bernama lengkap Joko dengan panggilan `Jo` yang sama ditolak. Nama panggilan `Jo` dapat dipakai oleh `Joko` dan `Jonatan`, karena nama lengkapnya berbeda. Validasi ini tidak lintas lembaga.

Nama panggilan adalah penanda tampilan, bukan identifier akun, bukan pengganti nama resmi, dan bukan kunci relasi transaksi.

Untuk tampilan di dalam aplikasi Lembaga, nama person dan akun petugas ditulis sebagai **Nama Lengkap (Nama Panggilan)** apabila nama panggilan tersedia dan berbeda dari nama lengkap. Aturan tampilan ini berlaku pada direktori, pilihan identitas transaksi konter, daftar pencocokan, struk, laporan/ekspor, notifikasi, tiket bantuan, serta jejak aktivitas yang baru dibuat. Nilai nama lengkap pada form edit dan record sumber tetap disimpan sebagai nama resmi tanpa menambahkan teks tanda kurung; ID person, ID akun, membership, dan relasi transaksi tidak berubah.

Daftar kandidat pada dialog pencocokan internal dan tahap pencocokan Formulir Publik ditampilkan **10 kandidat per halaman** dengan navigasi Sebelumnya/Selanjutnya. Paginasi hanya membatasi kandidat yang terlihat pada satu layar; seluruh kandidat yang ditemukan tetap tersedia untuk ditinjau. Saat berpindah halaman, sistem mempertahankan input nama panggilan. Pemilihan kandidat tetap memakai kunci kandidat dan ID person yang sudah ada serta pencarian tetap dibatasi pada Lembaga aktif.

## 3. Jalur identitas yang diperiksa

| Jalur | Waktu pemeriksaan | Perilaku |
|---|---|---|
| Data Muzakki / input identitas petugas | Sebelum simpan | Cari nama sama/mirip di lembaga aktif; pilih person atau buat person berbeda dengan nama panggilan yang lolos aturan. |
| Input transaksi konter yang membuat identitas | Sebelum transaksi disimpan | Pemeriksaan memakai lembaga aktif; person yang dipilih digunakan kembali pada transaksi yang dibuat. |
| Akun Panitia yang dibuat Admin | Saat pembuatan/penyimpanan akun | Pencarian mencakup person dan akun petugas tenant aktif; akun petugas terpilih dapat ditautkan ke person melalui helper. |
| Muzakki mandiri | Saat pendaftaran akun global: tidak diperiksa | Akun global tetap tidak membuat person/membership. Pemeriksaan baru berjalan saat Muzakki memilih dan bergabung ke suatu lembaga. |
| Formulir Publik lembaga | Setelah OTP publik berhasil | Pencarian dilakukan pada tenant dari tautan. Nama yang cocok/mirip memunculkan konfirmasi sekalipun kontak atau alamat berbeda. Pilihan sama/tidak sama diselesaikan sebelum person/identitas publik difinalisasi. |
| Profil person Muzakki di lembaga | Sebelum perubahan identitas | Jika perubahan nama bertabrakan dengan person lain, aplikasi tidak menggabungkan dua person. Pengguna diberi tahu bahwa perubahan perlu diselesaikan tanpa memutus referensi transaksi/kartu/membership. |

Pendaftaran akun Muzakki global dengan demikian tidak dapat melihat apakah nama yang sama ada di satu lembaga tertentu sampai pengguna sendiri memilih lembaga tersebut. Ini disengaja untuk menjaga pemisahan akun global dan data person tenant.

## 4. Batas aman untuk pilihan “orang yang sama”

Menggunakan person yang sudah ada diperbolehkan untuk jalur pembuatan identitas baru yang belum memiliki record person sendiri, misalnya membership baru atau pendaftaran publik yang cocok ke person lembaga.

Untuk edit record person yang sudah memiliki relasi, memilih record lain sebagai “orang yang sama” tidak mengeksekusi merge otomatis. Menggabungkan person memerlukan migrasi foreign key untuk transaksi, kartu, distribusi, riwayat, audit, serta pemeriksaan konflik lintas membership. Operasi tersebut tidak aman dilakukan sebagai efek samping edit form. Prototype menghentikan proses dan mempertahankan kedua record sampai tersedia alur merge terotorisasi yang eksplisit.

## 5. Akun & Keamanan

Menu Akun & Keamanan untuk akun Muzakki dan Panitia memuat perubahan:

- username (unik secara global pada koleksi akun),
- nama lengkap,
- email dan nomor WhatsApp,
- alamat lengkap,
- password (password lama diminta sebelum penggantian),
- tautan akun Google, Facebook, dan Microsoft.

Perubahan profil dilindungi melalui satu kanal pilihan pada kontak akun yang telah terdaftar sebelum perubahan. Jika email dan WhatsApp tersedia, pengguna memilih salah satunya pada modal sebelum challenge dibuat. Setelah verifikasi berhasil, perubahan profil diterapkan. Kontak baru yang tidak dipilih sebagai tujuan challenge tetap berstatus belum terverifikasi dan dapat diverifikasi kemudian dari Akun & Keamanan.

Untuk akun Muzakki, nama/kontak/alamat akun dan snapshot profil person pada membership-nya diperbarui konsisten. Username dan password merupakan kredensial akun, bukan atribut person. Untuk Panitia, pembaruan profil mengaitkan person tenant setelah OTP selesai dan tetap tunduk pada aturan identitas lembaga.

Perubahan password memerlukan password saat ini dan verifikasi melalui satu kanal kontak yang dipilih dari kontak yang sudah terdaftar. Jika kontak lama tidak lagi dapat diakses, prototype tidak menyediakan verifikasi alternatif yang kuat; kebutuhan pemulihan terawasi harus dibangun di backend produksi.

## 6. Google, Facebook, dan Microsoft

Tombol Apple pada form login diganti dengan Microsoft. UI Akun & Keamanan menyediakan aksi menautkan Google, Facebook, dan Microsoft melalui layar persetujuan simulasi OAuth2 PocketBase. Login sosial pada akun tertaut juga memakai persetujuan simulasi dan tidak meminta OTP kontak tambahan.

**Penting: OAuth2 masih simulasi lokal.** Persetujuan hanya menyimpan metadata `pocketbase-oauth2-simulation`; tidak ada redirect, callback, token, SDK, endpoint, koneksi PocketBase, atau validasi akun eksternal. Karena itu tombol tersebut hanya mensimulasikan alur antarmuka dan tidak boleh dipakai sebagai login produksi atau klaim bahwa akun eksternal benar-benar tertaut.

Implementasi produksi perlu registrasi aplikasi resmi pada tiap provider, OAuth 2.0 / OpenID Connect sesuai provider, redirect URI HTTPS, `state` dan `nonce`, PKCE bila sesuai, validasi signature/issuer/audience/expiry token di backend, pemetaan `subject` provider ke akun internal, persetujuan penautan ulang, pencabutan link, audit, dan kebijakan MFA. Token rahasia tidak boleh disimpan dalam JavaScript atau localStorage.

## 7. Pengujian

Test otomatis yang relevan:

- `tests/identity-validation.test.cjs`: normalisasi/kemiripan nama, batas tenant, keunikan nama panggilan per nama lengkap, reuse nama panggilan untuk nama lengkap berbeda, masking, dan pengaitan akun petugas ke person.
  Tes ini juga memeriksa format Nama Lengkap (Nama Panggilan), batas 10 kandidat per halaman, navigasi, dan penjagaan pilihan kandidat.
- `tests/public-intake.test.cjs`: deteksi nama setelah OTP, kontak/alamat yang berbeda, pilihan person yang sama, serta validasi nama panggilan.
  Tes ini juga memeriksa paginasi kandidat pada tahap pencocokan publik dan pemilihan identitas yang sama setelah berpindah halaman.
- `tests/authentication.test.cjs`: form akun, username, OTP profil/password, status kontak belum diverifikasi, dan provider sosial yang ditampilkan.
- `node --test tests/*.test.cjs`: pemeriksaan regresi seluruh suite prototype.

Test otomatis menggunakan harness/mock browser. Tetap diperlukan UAT manual di browser untuk memastikan modal, fokus keyboard, ukuran alamat tersamarkan, navigasi mobile, dan state setelah reload berjalan baik.

## 8. Batasan dan checklist sebelum produksi

Semua data, OTP challenge, status verifikasi, dan penanda provider pada build ini tersimpan di browser `localStorage`. OTP email ditampilkan pada pop-up sementara di browser; WhatsApp memakai Reverse OTP: kode tampil pada halaman verifikasi lalu pengguna mengirim kode melalui chat simulasi; kode dan nomor pengirim harus cocok. Tidak ada pesan provider sungguhan dan SMS tidak didukung untuk verifikasi. Tidak ada backend yang dapat dipercaya untuk isolasi tenant, unique constraint, transaksi atomik, otorisasi, password, atau MFA. Jangan memasukkan data pribadi warga sungguhan.

Sebelum produksi:

1. Pindahkan akun, person, membership, pencocokan, OTP, dan seluruh mutasi profil ke API/backend; terapkan unique constraint dan pemeriksaan tenant di database/server.
2. Kirim OTP melalui provider dan simpan challenge hanya di server dengan rate limit, expiry, anti-replay, audit, serta respons anti-enumeration.
3. Tambahkan workflow merge person terpisah dengan pratinjau relasi terdampak, hak akses khusus, persetujuan, transaksi atomik, pencatatan before/after, dan mekanisme rollback.
4. Implementasikan OAuth/OIDC nyata untuk provider terpilih dan MFA berbasis faktor yang diverifikasi server; jangan menganggap penanda `local-simulation` sebagai tautan eksternal.
5. Tinjau ambang kemiripan nama dengan data sintetis yang beragam dan UAT stakeholder. Ambang ini hanya heuristic untuk mengundang konfirmasi; jangan pernah menolak/menyatukan orang secara otomatis atas dasar skor nama.
6. Lakukan tinjauan privasi dan minimisasi tampilan data. Alamat/kontak yang disamarkan tetap merupakan data personal; batasi kepada petugas berwenang dan catat aksesnya.


## 7. Kebijakan password dan UI progresif

Semua password baru pada registrasi Muzakki, akun Panitia, Admin awal, penggantian password pertama, perubahan password akun, dan pemulihan password wajib minimal 12 karakter serta memiliki huruf besar, huruf kecil, angka, dan simbol. UI menampilkan progres kriteria, meter kekuatan, kecocokan konfirmasi, dan kontrol tampil/sembunyikan password. Handler proses memvalidasi ulang sebelum penyimpanan/OTP. Rincian implementasi terdapat pada `docs/PASSWORD_DAN_LOGIN_SOSIAL.md`.

Ikon Google, Facebook, dan Microsoft pada login dan akun tertaut memakai Iconify. Status tautan tetap simulasi lokal; perubahan ikon tidak menambahkan OAuth.
