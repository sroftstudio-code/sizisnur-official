# Review UI, ikon, dan animasi SiZisNur — 7 Desember 2026

## 1. Konteks sistem yang diperiksa

Project merupakan prototype web statis Vanilla HTML/CSS/JavaScript. `index.html` memuat `app.js` sebagai inti, lalu lapisan V5, konsol platform, halaman informasi, portal publik, pengaturan prototype, autentikasi, validasi identitas, intake publik, dan halaman error. Antar-modul berbagi state dan akses data melalui `window.__SiZisNurBridge`.

Database demo menggunakan `localStorage` dengan schema V5 (`sizisnur_demo_database_v5`). Service worker menyimpan shell aplikasi; tidak ada backend atau sinkronisasi cloud aktif secara default. Data browser tetap lokal.

Aktor yang dijaga tetap terpisah:
- Tujuh role lembaga: Admin, Pengurus, Operator, Amil, Bendahara, Relawan, dan Muzakki.
- Admin SiZisNur sebagai aktor platform/root dengan `scope: platform`, koleksi dan audit platform tersendiri, bukan anggota tenant.
- Data operasional lembaga tetap dibatasi `tenantId`; istilah teknis database dipertahankan untuk kompatibilitas.

Alur yang dipertahankan: persiapan periode/tarif, layanan Muzakki dan transaksi Pending, pemindaian QR serta verifikasi/akad oleh Amil, serah-terima dan rekonsiliasi Bendahara, jurnal/koreksi, persetujuan alokasi oleh Pengurus, batch/penyaluran Relawan, laporan, audit, portal publik, autentikasi simulasi, dan dukungan. Status transaksi, masa berlaku QR, kalkulasi zakat, pembatasan role, serta isolasi tenant bukan sasaran perubahan.

## 2. Cakupan perubahan presentasi

- Mengonsolidasikan glyph/emoji antarmuka yang sebelumnya tersebar ke Iconify Material Design Icons dengan pewarisan `currentColor`, agar warna tetap mengikuti tema SiZisNur.
- Menerapkan pemetaan di satu lapisan UI sehingga ikon dari template yang dirender dinamis tetap ditangani pada navigasi, statistik, role, konsol root, autentikasi, portal publik, pengaturan, modal, dan halaman error.
- Mengganti path SVG ikon halaman error dengan komponen Iconify. SVG QR, ilustrasi peta, dan visualisasi/data tidak diganti karena memiliki makna atau fungsi tersendiri, bukan ikon antarmuka.
- Mengganti ikon menu mobile dan dekorasi plus/minus ringkasan dengan ikon Iconify.
- Menambahkan reveal AOS pada hero, ringkasan, kartu fitur, tahapan alur, visual multi-lembaga, dan CTA. Fallback IntersectionObserver lokal menjaga konten tetap dapat dilihat bila CDN AOS tidak tersedia.
- Menambahkan floating motion pada `lp-product-visual`, penyorotan empat tahap alur secara auto-play/loop, serta tombol play/pause.
- Menghormati `prefers-reduced-motion`: animasi dekoratif dan auto-play dinonaktifkan ketika preferensi tersebut aktif.

## 3. Batas perubahan

Perubahan dilakukan pada pemuatan aset UI, `ui-enhancements.js`, CSS presentasi, markup landing page, interaksi ikon menu, dan renderer ikon halaman error. Tidak ada perubahan pada skema database, key localStorage, objek transaksi, perhitungan uang/beras/jiwa, aturan masa berlaku QR, status workflow, otorisasi, isolasi tenant, atau alur persistensi.

Iconify dan AOS dimuat dari CDN. Ketika koneksi eksternal tidak tersedia, glyph fallback menjaga penanda ikon tetap terlihat dan animasi scroll memakai fallback lokal. Data serta business logic prototype tidak bergantung pada CDN ini.

## 4. Pemeriksaan

Sebelum perubahan, seluruh 33 file test Node (`tests/*.test.cjs`) lulus. Setelah perubahan ditambahkan 1 file test khusus UI; seluruh 34 file test (36 subtest) lulus. Pemeriksaan sintaks seluruh 15 file JavaScript aplikasi dan service worker juga lulus. Cache shell Service Worker dinaikkan ke v19 dan memasukkan aset CSS/JS UI baru.
