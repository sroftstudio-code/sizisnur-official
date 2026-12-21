# Navigasi Akun Muzakki

Menu akun Muzakki dibagi menjadi tiga halaman agar fungsi tidak menumpuk pada satu halaman.

## 1. Dashboard Zakat Saya

Halaman ini mempertahankan ringkasan pribadi yang sudah tersedia: status zakat periode aktif, total uang dan beras yang tercatat, rincian jenis zakat, status verifikasi Bendahara, serta riwayat zakat periode sebelumnya. Panel profil/keluarga/kalkulator tidak lagi ditampilkan sebagai dropdown di halaman ini.

Pada tabel **Jenis zakat yang tercatat periode ini**, tombol **Lihat bukti / QR** membuka kembali struk transaksi yang sama dengan layar setelah pembuatan rencana, termasuk QR dan opsi unduh PNG atau cetak/simpan PDF. Muzakki tidak perlu mengunduh bukti pada saat pertama kali membuat rencana; bukti dapat dibuka kembali selama transaksi tersimpan dan terkait dengan akun atau membership miliknya.

Tombol **Batalkan** hanya muncul untuk transaksi mandiri berstatus `pending` yang belum memiliki penanda verifikasi Amil, penugasan petugas, shift, maupun berita acara setoran. Muzakki wajib mengisi alasan dan konfirmasi. Sistem mengubah status menjadi `batal` tanpa menghapus transaksi, mencatat waktu/pelaku/alasan ke audit, dan menampilkan transaksi pada bagian **Transaksi tidak aktif periode ini**. QR transaksi yang dibatalkan tidak berlaku lagi. Transaksi `paid`, `disetor`, `kas_diterima`, `terverifikasi`, transaksi konter, atau transaksi yang sudah tertaut berita acara tidak dapat dibatalkan dari akun Muzakki.

## 2. Layanan Mandiri

Halaman ini berisi daftar lembaga yang terhubung, tombol untuk bergabung dengan lembaga lain, pengaturan profil dan wilayah alamat pada lembaga aktif, pengelolaan keluarga tanggungan, serta kalkulator zakat. Jika akun belum terhubung dengan lembaga, halaman menampilkan data akun global dan tombol **Pilih lembaga**. Setelah bergabung, formulir layanan mandiri tersedia.

**Data keluarga tanggungan** tetap menjadi satu-satunya tempat bagi Muzakki mandiri untuk mengelola nama dan hubungan anggota keluarga. Form registrasi akun global tidak meminta tanggungan dan tidak ditambah panel tanggungan lain. Jumlah pada daftar keluarga dipakai sebagai nilai awal jiwa Fitrah pada rencana transaksi mandiri. Saat data keluarga disimpan, aplikasi mencerminkan daftar itu pada `familyDependents` di person seluruh membership akun agar direktori Data Muzakki pada setiap Lembaga tetap konsisten.

### Kartu Muzakki pada Layanan Mandiri

Bagian Kartu Muzakki tersedia setelah akun terhubung ke Lembaga. Kartu ditampilkan untuk membership lembaga yang sedang aktif dan memuat QR yang hanya berlaku pada lembaga penerbit. Gunakan **Unduh kartu PNG** untuk menyimpan gambar atau **Cetak / Simpan PDF** melalui dialog browser. Akun global yang belum memilih lembaga belum mempunyai kartu; ketika bergabung ke lembaga lain, sistem membuat kartu berbeda untuk membership tersebut.

Saat pertama kali bergabung, aplikasi menampilkan simulasi pesan WhatsApp/email yang berisi pratinjau gambar kartu dan QR. Prototype tidak mengirim pesan sungguhan. Kartu dapat dipindai pada form publik lembaga yang sama, tetapi tetap wajib memilih dan menyelesaikan satu kanal verifikasi kontak.

## 4. Akun & Keamanan

Menu **Akun & Keamanan** terpisah dari Layanan Mandiri. Muzakki dapat memeriksa status verifikasi email dan nomor WhatsApp, memperbarui nama/kontak, memverifikasi kontak yang belum tervalidasi, mengubah password dengan password saat ini dan verifikasi satu kanal pilihan, serta membuka alur **Lupa password?**. Kontak baru hanya disimpan setelah OTP pada kanal yang berubah berhasil.

Bagian **Foto profil** menerima URL gambar publik `http://`/`https://`; mengosongkan URL atau mengonfirmasi **Hapus foto** mengembalikan avatar inisial default. Bagian **Hapus akun** meminta password saat ini serta frasa `HAPUS AKUN`. Akun Muzakki dinonaktifkan secara global, sementara membership, kartu, person, transaksi, dan riwayat di tiap Lembaga tetap disimpan pada prototype. Permintaan penghapusan Panitia non-Admin menunggu keputusan Admin tenant yang sama; lihat rincian seluruh role pada `LOGIN_REGISTER_DAN_AKSES_DEMO.md`.

Pada prototype, verifikasi email menampilkan OTP enam digit pada pop-up pesan sementara dengan tombol salin satu klik. Verifikasi WhatsApp memakai Reverse OTP: kode enam digit tampil pada halaman verifikasi, lalu pengguna mengirim kode dari nomor yang sama melalui Kanal Pesan Demo. Kode dan nomor pengirim simulasi harus cocok sebelum proses dilanjutkan. Bila kedua kontak tersedia, pengguna memilih satu kanal; kontak lain tetap belum diverifikasi. SMS tidak didukung dan pesan email/WhatsApp sungguhan tidak dikirim. Jangan memakai data pribadi atau menganggap status verifikasi lokal sebagai bukti kepemilikan kontak produksi.

## 3. Rencana Bayar Zakat

Halaman ini menampilkan lembaga aktif, periode zakat, jumlah keluarga, dan status rencana. Tombol **Mulai rencana bayar zakat** membuka formulir transaksi mandiri yang sudah ada. Jumlah jiwa Zakat Fitrah menggunakan jumlah anggota dari **Data keluarga tanggungan** sebagai nilai awal; tidak ditambahkan form tanggungan terpisah pada form transaksi mandiri. Perhitungan jenis zakat, nominal atau jumlah beras, konfirmasi, status Pending, dan penerbitan QR tetap mengikuti proses transaksi bersama. Bila satu transaksi memuat Fitrah uang dan beras, total jiwa lintas baris diselaraskan dengan jumlah keluarga. Muzakki kemudian menunjukkan QR kepada Amil untuk pemeriksaan penerimaan fisik dan akad.

Satu rencana aktif per lembaga dan periode tetap diberlakukan oleh validasi transaksi. Tombol pembuatan rencana tidak tersedia ketika periode belum dibuka atau rencana periode tersebut sudah dibuat. Akun yang belum memilih lembaga diarahkan untuk menghubungkan akun ke lembaga terlebih dahulu.

## Catatan prototype

Semua data dan transaksi masih berupa simulasi lokal di browser. Status Pending bukan bukti pembayaran diterima; pembayaran baru disahkan setelah proses pemeriksaan Amil dan rekonsiliasi Bendahara yang berlaku pada alur SiZisNur.
