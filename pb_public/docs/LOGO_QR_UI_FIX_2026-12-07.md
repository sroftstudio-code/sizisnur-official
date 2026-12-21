# Perapian logo lembaga dan QR — 7 Desember 2026

## Sasaran dan batas

Perubahan ini hanya menyentuh presentasi identitas pada Formulir Publik, kartu Muzakki, struk PNG/PDF/thermal, banner QR, dan QR yang dibuat melalui generator bersama. Sumber logo tenant tetap `tenants[].logoUrl`; tidak ada field, migrasi, atau upload server baru.

## Perilaku tampilan

- Logo lembaga tampil sebagai identitas utama pada lockup bersama. Mark SiZisNur tidak lagi ditempatkan sebagai logo kedua di samping logo lembaga.
- Mark SiZisNur menjadi watermark latar dengan opacity sekitar 3,5–4,5%, diletakkan di belakang konten dan tidak menerima interaksi pointer.
- Jendela thermal adalah dokumen HTML terpisah; stylesheet-nya sekarang memiliki aturan mandiri untuk lebar/tinggi slot logo dan `object-fit: contain`. Perbaikannya tidak bergantung pada stylesheet halaman utama.
- Canvas ekspor menggambar watermark sebelum teks dan QR; logo lembaga dipertahankan rasio aspeknya. Mark tengah QR digambar ulang sebagai aset lokal setelah QR SVG selesai dirender.
- QR menggunakan error correction level H dan menyisakan bidang putih di tengah untuk mark SiZisNur. Nilai token dan format QR tidak berubah.

## Batas eksternal untuk ekspor PNG

`logoUrl` saat ini adalah URL eksternal. Browser mengizinkan gambar tersebut tampil di halaman, tetapi Canvas hanya dapat membaca dan menyematkannya ke PNG bila server gambar memberikan header CORS yang sesuai. Kode tetap meminta CORS secara eksplisit sebelum membaca gambar; bila ditolak, generator menampilkan monogram nama lembaga sebagai fallback yang aman. Supaya logo URL eksternal selalu muncul pada PNG, host gambar harus mengirim `Access-Control-Allow-Origin` untuk origin aplikasi. Solusi ini tidak menggunakan proxy pihak ketiga dan tidak melemahkan pembatasan keamanan browser.

## Verifikasi

- `tests/tenant-branding-and-report-cleanup.test.cjs`: satu logo foreground, branding tenant tetap terisolasi, serta pengecekan watermark dan Canvas QR.
- `tests/receipt-printing.test.cjs`: logo thermal tetap terukur, watermark rendah, dokumen thermal 80 mm, QR dan data transaksi dipertahankan.
- `tests/public-intake.test.cjs`: identitas tenant pada Formulir Publik, branding banner, kartu dan QR setelah pendaftaran publik.
- `tests/qr-branding.test.cjs`: logo tengah pada generator QR bersama dan error correction level H.
- Uji otomatis belum menggantikan pengujian visual nyata di browser/perangkat dan pemindaian dengan kamera pada hasil cetak.

## Konteks alur yang dijaga

`index.html` memuat `app.js` sebagai inti, kemudian renderer V5 dan modul role/platform, Portal Publik, autentikasi, validasi identitas, serta intake publik. Modul berbagi state/database lokal lewat `window.__SiZisNurBridge`. `tenantId` tetap menjadi pembatas identitas lembaga. QR tetap membawa token yang sama untuk transaksi atau kartu; penambahan logo hanya mengubah rendering SVG/Canvas. Business logic transaksi Pending, verifikasi Amil, masa berlaku QR dua jam, setoran Bendahara, alokasi Pengurus, penyaluran Relawan, privasi Portal Publik, dan akses tujuh role tidak diubah.
