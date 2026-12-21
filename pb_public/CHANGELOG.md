# Changelog SiZisNur Prototype

## Dynamic notification templates, throttled queue, dan lampiran struk QR — 20 Desember 2026

- Menambahkan renderer template pesan per penerima, tenant, event, dan kanal; mendukung override `tenant.notificationTemplates` untuk subject/body/footer Email maupun WhatsApp, serta footer layanan dari profil tenant.
- Mengubah pesan Kartu Muzakki, Kartu Mustahik, dan pengingat fitrah ke template dinamis berbasis metadata, tanpa mengubah aturan penerbitan kartu atau alur kampanye.
- Menambahkan throttle global WhatsApp minimum 60 detik antar-job dan batch worker simulasi satu job per siklus; tetap mempertahankan batas 50 job/hari/tenant, jeda 30 menit/penerima, FIFO, dan jadwal deterministik.
- Memastikan notifikasi transaksi Email dan WhatsApp membawa lampiran struk dari renderer V5 dengan QR/token transaksi otoritatif yang sama. Job tidak dibuat bila transaksi belum berstatus dibayar/diterima atau render QR tidak tersedia.
- Menambahkan preview lampiran pada Kanal Pesan Demo, unduh PNG dan cetak/simpan PDF, dengan validasi kepemilikan transaksi berdasarkan transaction ID, tenant ID, dan person ID. Consent WhatsApp yang belum ada tetap menyembunyikan isi pesan dan lampiran.
- Memperbarui dokumen pusat notifikasi, UAT, arsitektur dan integrasi GOWA. Cache Service Worker dinaikkan ke `sizisnur-shell-20261220-wa-receipt-queue-v1`.
- Batas prototype: lampiran masih preview lokal HTML/SVG dan ekspor browser, bukan binary yang dikirim provider. Backend worker, media storage, MIME Email attachment, instance GOWA dan upload media tetap diperlukan sebelum produksi.


## WhatsApp Reverse OTP, consent, dan Two-Factor Handshake Mustahik — 20 Desember 2026

- Meninjau ulang alur autentikasi, Portal Publik, Kanal Pesan Demo, pusat notifikasi, penerbitan Kartu Mustahik, router, Service Worker, dokumentasi, dan test karakterisasi berdasarkan `discussion/wa-flow.md` serta guardrail pusat notifikasi yang sudah berlaku.
- Mengganti verifikasi WhatsApp aktif untuk akun dan identitas Portal Publik menjadi Reverse OTP / Out-of-Band: kode hanya ditampilkan pada halaman verifikasi, lalu pengguna mengirim kode melalui kanal pesan simulasi. Callback memvalidasi kode, nomor pengirim, TTL, dan batas percobaan; tidak ada OTP yang dikirim keluar melalui WhatsApp.
- Memisahkan verifikasi survei dari penerbitan kartu. Two-Factor Handshake Kartu Mustahik menggunakan `START` → persetujuan eksplisit `YA`/`TIDAK` → tautan konfirmasi satu kali dan kode Admin yang dibagikan melalui jalur terpisah. Kartu dan antrean notifikasi baru dibuat setelah tautan, kode, identitas, status, dan nomor kontak tervalidasi.
- Menambahkan pencabutan persetujuan melalui `STOP`, termasuk pembatalan job WhatsApp kartu yang belum diproses tanpa membatalkan job Email. Fallback penerbitan Email-only tetap tersedia secara eksplisit dan tidak membuat job WhatsApp.
- Mempertahankan antrean outbound terkontrol: maksimal 50 job per hari per lembaga, jarak tetap minimum 30 menit per penerima, jadwal deterministik `Asia/Jakarta`, serta persetujuan khusus Kartu Mustahik. Pesan jatuh tempo hanya menjadi `simulasi-terkirim` lokal, bukan klaim pengiriman GOWA/provider.
- Menambahkan modul handshake, rute konfirmasi, proteksi token dari shell cache, dokumentasi, dan regresi. Business logic transaksi, pembayaran, membership, survei, role, dan tenant tidak diubah.
- Batas implementasi: prototype tetap local-first. Backend PocketBase, instance/perangkat GOWA, webhook inbound, worker, provider Email, dan scheduler persisten belum tersedia; tidak ada pesan eksternal yang dikirim.

## Refactor modular setoran dan rekonsiliasi setelah koreksi — 20 Desember 2026

- Memeriksa ulang roadmap refactoring, arsitektur runtime, schema V5/localStorage, alur koreksi transaksi, serah-terima Bendahara, dua tahap rekonsiliasi, jurnal, audit, batas role/tenant, Service Worker, serta test karakterisasi sebelum ekstraksi.
- Memisahkan kebijakan status rekonsiliasi pascakoreksi ke `js/domains/deposits/reconciliation-policy.js`, adapter pembacaan tenant-scoped/dinamis ke `js/infrastructure/repositories/deposit-repository-v5.js`, dan orkestrasi sinkronisasi ke `js/application/deposits/sync-after-correction.js`. Dependency clock, actor, ledger, dan audit diinjeksi dari composition root V5.
- Mempertahankan ambang pencocokan nominal, nilai status/tahap, urutan transaksi terkait, whitelist status transaksi yang dapat diselaraskan, histori koreksi, bukti fisik/rekening, posting jurnal, serta audit sesuai implementasi V5 sebelumnya. Tidak mengganti UI, form/action key, route, schema V5, storage key, atau desain.
- Menambahkan unit test policy/repository/application serta memperbarui test arsitektur dan seluruh harness V5 yang memuat script secara langsung. Cache Service Worker dinaikkan ke `sizisnur-shell-20261220-deposit-modules-v1` dan tiga aset baru dimasukkan ke shell offline.
- Ekstraksi ini belum menyelesaikan seluruh bounded context setoran: renderer dan form Tahap 1/2, workflow persetujuan koreksi, serta posting jurnal tetap di V5. Alokasi, distribusi, dan reporting juga belum diekstrak; benchmark performa browser belum dilakukan.

## Kanal pesan simulasi pengguna — 19 Desember 2026

- Menambahkan halaman publik `/pesan-demo` yang dapat dibuka langsung melalui **Login → Akses Demo Langsung → Buka kanal pesan demo**, dengan dua kanal pengguna: Email bergaya Gmail dan WhatsApp bergaya WhatsApp yang mengikuti identitas warna SiZisNur.
- Kontak inbox berasal dari penerima yang benar-benar memiliki job notifikasi Email/WhatsApp atau challenge verifikasi pada data prototype; daftar tidak sekadar menampilkan seluruh akun/person. Inbox membaca antrean `db.notifications` dan challenge `db.authOtpChallenges` yang sama.
- Email OTP pada inbox menyediakan input enam digit yang diteruskan ke `completeOtpFlow`, sehingga kode salah/benar, TTL, batas percobaan, dan status verifikasi tetap mengikuti state machine autentikasi asli. WhatsApp Magic Link tetap membutuhkan tindakan buka dan konfirmasi eksplisit melalui callback verifikasi asal. Pop-up verifikasi cepat pada registrasi/login/Formulir Publik tetap dipertahankan.
- Menambahkan status dibaca dan balasan pengguna pada record simulasi; data balasan dan status inbox job operasional terlihat pada monitoring/preview Notifikasi Admin. Challenge verifikasi menampilkan status dibaca/balasan tanpa membocorkan kode OTP, token, atau link rahasia pada halaman Admin.
- Memisahkan status inbox demo dari status antrean provider dan persetujuan WhatsApp. Membuka atau membalas pesan tidak mengubah antrean menjadi `terkirim`; job WhatsApp yang belum memiliki consent tetap tidak tersedia sebagai pesan masuk. Tidak ada email/WhatsApp sungguhan yang dikirim.
- Menambahkan stylesheet responsif, rute publik, service-worker shell cache, dokumentasi evaluasi, dan tes untuk kontak penerima, OTP, Magic Link, status baca/balasan, routing, serta regresi antrean notifikasi.

## Pusat Notifikasi Otomatis Admin Lembaga — 18 Desember 2026

- Mengganti halaman Notifikasi dari composer/pengiriman manual menjadi monitor event sistem: daftar job per kanal, filter status, preview pesan dan lampiran kartu, dialog pembatalan, ringkasan OTP/Magic Link yang disamarkan, serta riwayat kampanye Ramadhan.
- Menghubungkan penerbitan/permintaan ulang kartu Muzakki, penerbitan kartu Mustahik (Email-only), dan transaksi zakat yang disahkan Amil menjadi job notifikasi Email/WhatsApp sesuai kebijakan tipe pesan. OTP tetap mengikuti satu kanal pilihan pada state machine autentikasi.
- Menambahkan persetujuan WhatsApp transaksional opsional di Formulir Publik, pendaftaran membership, dan Layanan Mandiri. Persetujuan data umum tidak dianggap sebagai izin WhatsApp; pencabutan menghentikan job WhatsApp yang belum mulai diproses.
- Menetapkan guardrail antrean prototype: maksimum 50 pesan WhatsApp per hari per lembaga dan jarak minimum 30 menit untuk penerima yang sama. Tidak memakai jeda acak atau rotasi template untuk menyamarkan otomasi/menghindari pemblokiran.
- Menambahkan pemicu pengingat fitrah satu kali per periode Ramadhan, auto-check pada 15 Ramadhan ketika aplikasi aktif, preview dan pembatalan job, retensi terminal 24 jam/7 hari, serta mempertahankan job pending/sedang mengirim sampai status berubah.
- Memperbarui cache Service Worker ke `sizisnur-shell-20261218-notification-center-v1`, dokumentasi pusat notifikasi/arsitektur/privasi/GOWA, dan tes regresi. Semua 90 tes otomatis lulus melalui `npm run verify` (setelah final verification).
- Batas prototype: tidak ada backend, worker, provider Email, GOWA instance, webhook, atau scheduler server; job tetap antrean lokal dan bukan bukti pesan terkirim.

## Pratinjau identitas pada sumber input dan aktor — 17 Desember 2026

- Menambahkan helper presentasi identitas terpusat pada `js/app.js` untuk menampilkan pratinjau foto profil, nama lengkap, nama panggilan bila tersedia, dan role saat label sumber input atau aktor dipilih. Avatar menggunakan inisial sebagai fallback jika foto profil tidak tersedia; URL foto dibatasi pada protokol `http`/`https`.
- Mendukung pratinjau melalui hover pada perangkat desktop, tap/klik untuk mempertahankan pratinjau pada perangkat sentuh, serta fokus keyboard dan tombol Escape. Pratinjau dilengkapi atribut aksesibilitas, penutupan saat area di luar dipilih atau viewport bergulir/berubah ukuran, dan styling yang mengikuti tema aplikasi.
- Mengintegrasikan pratinjau pada sumber dan aktor di daftar transaksi, dashboard dan riwayat Muzakki, detail/verifikasi transaksi, aktivitas shift, setoran dan pemeriksaan rekening, jurnal, koreksi, batch/distribusi, laporan, audit, pengelolaan akun lembaga, permintaan penghapusan akun, serta konsol Admin SiZisNur.
- Menambahkan resolusi identitas sumber transaksi berdasarkan relasi person/akun dan ID actor yang sudah tersedia. Pencarian akun dibatasi pada tenant transaksi atau lingkup platform yang sesuai; label lama tetap ditampilkan tanpa pratinjau bila relasi aktor tidak tersedia atau tidak dapat dipastikan, sehingga nama yang ambigu tidak dikaitkan secara spekulatif.
- Mempertahankan label sumber transaksi, ID relasi, status dan alur transaksi, aturan role, serta isolasi tenant yang sudah ada. Pratinjau hanya mengubah lapisan presentasi; struk cetak/PDF dan keluaran cetak tetap menggunakan label teks biasa agar markup interaktif tidak masuk ke dokumen.
- Memperbarui cache Service Worker ke `sizisnur-shell-20261217-identity-peek-v1` dan menambahkan tes regresi untuk interaksi hover/tap/keyboard, kelengkapan metadata profil, batas tenant pada resolusi actor, serta pemisahan tampilan interaktif dan struk cetak.

## GOWA WhatsApp API Gateway dan Magic Link dua tahap — 16 Desember 2026

- Mengganti seluruh referensi integrasi WhatsApp lama (FlowKirim) menjadi **GOWA** sebagai gateway server-side untuk autentikasi verifikasi dan notifikasi. PWA tidak menyimpan kredensial GOWA dan hanya berkomunikasi dengan endpoint backend SiZisNur.
- Menambahkan `js/whatsapp-magic-link.js` sebagai adapter frontend untuk `POST /api/auth/whatsapp/magic-link`, `POST /api/auth/whatsapp/magic-link/confirm`, dan `POST /api/notifications/whatsapp`. Antrean manual di menu Notifikasi memanggil endpoint GOWA melalui backend hanya setelah Admin memberi flag persetujuan penerima; endpoint server tetap perlu diimplementasikan sebelum integrasi produksi.
- Menyamakan parsing `retry_after` pada respons HTTP 200 dan 429; tombol **Kirim Link WA** dinonaktifkan dan countdown mundur ditampilkan sesuai jumlah detik dari respons.
- Mengubah verifikasi WhatsApp menjadi Magic Link dua tahap: membuka tautan hanya memuat halaman konfirmasi, sedangkan tombol **Konfirmasi** menjalankan POST JavaScript. Token link baru diletakkan pada URL fragment agar tidak dikirim sebagai bagian GET; GET/preview tidak mengonsumsi token.
- Memakai pola yang sama pada autentikasi akun dan Portal Zakat Publik tanpa mengubah state machine registrasi/login/pemulihan/kontak, pencocokan identitas tenant-scoped, kartu Muzakki, maupun transaksi yang sudah ada.
- Menambahkan rute `/konfirmasi-whatsapp`, pengecualian cache Service Worker untuk tautan token legacy, serta dokumentasi keputusan arsitektur pada `docs/WHATSAPP_GOWA_INTEGRATION.md`, `docs/VERIFIKASI_AKUN_SIMULASI.md`, `docs/ARCHITECTURE.md`, dan `docs/THIRD_PARTY.md`.
- Memperbarui tes adapter, countdown, POST one-time token, modal dua tahap, deep-link/router, autentikasi, Portal Publik, dan penguncian boundary server-side GOWA.
- **Batas prototype:** belum ada backend, GOWA instance/perangkat terpasang, atau kredensial provider. Pesan autentikasi dan antrean otomatis kartu/transaksi tetap simulasi lokal. Antrean manual menu Notifikasi menggunakan endpoint backend GOWA bila dikonfigurasi dan consent eksplisit tersedia; pada Repo ini backend belum disertakan sehingga belum ada pesan eksternal yang dikirim.

## Foto profil dan pengelolaan penghapusan akun — 15 Desember 2026

- Menambahkan **Foto profil** pada Akun & Keamanan untuk akun Muzakki dan Panitia. URL gambar publik `http`/`https` disimpan di `photoUrl` pada database prototype; avatar topbar dan preview menampilkan gambar bila tersedia, sementara URL yang dihapus atau gagal dimuat kembali ke avatar default berbasis inisial. Tidak ada upload file maupun API backend baru.
- Menambahkan **Hapus akun** dengan verifikasi password saat ini, frasa konfirmasi `HAPUS AKUN`, uraian dampak, dan penonaktifan akun yang mempertahankan transaksi, setoran, distribusi, membership, kartu, person, serta audit. Admin aktif terakhir tidak dapat menghapus akunnya sendiri; akun Admin SiZisNur root tetap mengikuti tata kelola platform terpisah.
- Permintaan Operator, Amil, Bendahara, Relawan, dan Pengurus masuk antrean persetujuan Admin Lembaga pada tenant yang sama. Akun tetap aktif selama menunggu; pemilik dapat membatalkan, Admin dapat menyetujui/menolak dengan konfirmasi kedua, dan persetujuan menutup shift Amil yang terbuka melalui hook V5 yang sudah ada. Pemeriksaan tenant diterapkan di daftar maupun proses keputusan.
- Menambahkan koleksi `accountDeletionRequests` melalui inisialisasi kompatibel pada schema V5 tanpa mengganti storage key atau merombak relasi operasional. Memperbarui panduan autentikasi, navigasi akun, README, dan catatan privasi untuk menjelaskan batas penyimpanan lokal serta kebutuhan kebijakan produksi.
- Menambahkan uji regresi untuk URL foto dan pemulihan avatar default, validasi protokol, autentikasi penghapusan, antrean/isolasi tenant, keputusan Admin, preservasi histori, perlindungan Admin terakhir, serta akun root.

## Halaman Coming Soon dan Maintenance operasional — 14 Desember 2026

- Menambahkan `/coming-soon/index.html` sebagai halaman publik mandiri dengan identitas visual SiZisNur, dukungan tema terang/gelap, serta konten pengembangan yang mengikuti cakupan prototype.
- Memisahkan dokumen Coming Soon dari SPA dan menyesuaikan `serve.json`, `netlify.toml`, serta `vercel.json` agar `/coming-soon` dan variasi URL-nya dilayani sebagai berkas statis, sementara deep link aplikasi tetap memakai fallback SPA.
- Mengganti blokir maintenance sederhana menjadi halaman SPA `maintenance` di `/app/pemeliharaan` untuk pengguna operasional Panitia dan Muzakki yang memiliki konteks Lembaga.
- Mempertahankan `platformSettings.maintenanceMode` dan `maintenanceMessage` sebagai sumber pengaturan yang hanya dikelola Admin SiZisNur root; halaman publik dan konsol root tetap dapat diakses.
- Menyelaraskan pemeriksaan konteks Muzakki dengan resolver membership/session V5, tanpa mengubah aturan transaksi, role modul, status lembaga ditangguhkan, atau data operasional.
- Menambahkan stylesheet maintenance SPA, cache offline halaman statis, dokumentasi routing/root, serta pengujian route dan pengecualian akun root.

## Simulasi verifikasi satu kanal dan kanal autentikasi — 14 Desember 2026

- Meninjau keseluruhan jalur autentikasi dan kontak yang diverifikasi: registrasi akun Muzakki, pengajuan lembaga, login saat kontak belum diverifikasi, pemulihan/penggantian password, Akun & Keamanan, Formulir Publik, akun Admin awal, serta pengecualian Input Konter. Alur transaksi, role/tenant, membership, dan aturan bisnis di luar kebutuhan verifikasi tetap dipertahankan.
- Mengubah proses email + WhatsApp agar meminta pilihan kanal terlebih dahulu dan hanya membuat satu challenge. Kontak yang tidak dipilih tidak diminta diverifikasi pada proses yang sama; login normal berikutnya cukup dengan minimal satu kontak yang sudah diverifikasi.
- Menambahkan `js/verification-simulation.js`: pop-up pesan email dengan OTP enam digit, tombol salin satu klik, auto-dismiss 20 detik, serta pop-up WhatsApp FlowKirim Verify Tap-to-Verify tanpa kode manual.
- Mempertahankan masa berlaku 5 menit, maksimum 5 percobaan, maksimum 3 kirim ulang, dan cooldown 30 detik. Halaman verifikasi difokuskan pada satu input kode untuk email atau tindakan Tap-to-Verify untuk WhatsApp, dengan aksi kirim ulang dan pembatalan.
- Menambahkan simulasi persetujuan OAuth2 PocketBase untuk Google, Facebook, dan Microsoft tanpa redirect, provider, SDK, token, endpoint, atau server PocketBase aktual. Semua jalur OTP/SMS diubah menjadi kanal email/WhatsApp; SMS masih boleh dipilih hanya untuk antrean notifikasi umum simulasi, bukan OTP.
- Memperjelas label dan keterangan nomor WhatsApp pada bagian akun yang membutuhkan verifikasi. Input Konter tetap menerima nomor HP/WhatsApp tanpa OTP karena petugas mengonfirmasi identitas secara langsung dan tatap muka.
- Memperbarui README, panduan autentikasi, panduan Akun & Keamanan, evaluasi Portal Publik, skenario UAT, hasil QA, tutorial dalam aplikasi, serta menambahkan `docs/VERIFIKASI_AKUN_SIMULASI.md`. Cache Service Worker dinaikkan ke `sizisnur-shell-20261214-verification-simulation-v1`.
- Menambahkan tes popup salin kode/auto-dismiss/close dan Tap-to-Verify. Verifikasi akhir: `node --test tests/*.test.cjs` — **71/71 test lulus dari 45 file test**; pemeriksaan sintaks seluruh JavaScript dan Service Worker lulus.
- Semua integrasi email, WhatsApp/FlowKirim, OAuth, dan PocketBase tetap simulasi lokal. Tidak ada pesan atau autentikasi provider sungguhan yang dijalankan.

## Konfirmasi logout lintas role — 13 Desember 2026

- Tombol **Keluar / Keluar dari akun** pada workspace seluruh role lembaga, dropdown akun mobile, konsol Admin SiZisNur/root, Pengaturan Prototype, dan halaman pembatasan akses kini membuka dialog konfirmasi bertema SiZisNur terlebih dahulu.
- Pengguna dapat memilih **Tetap di sini** untuk membatalkan atau **Ya, keluar** untuk melanjutkan logout. Sesi baru diakhiri setelah pilihan konfirmasi kedua.
- Jalur `logout()` programatik tetap dipertahankan untuk kedaluwarsa sesi dan penegakan akses; penutupan shift otomatis Amil saat logout yang benar-benar dijalankan juga tetap menggunakan hook V5 yang sama.
- Tidak mengubah schema, storage key, autentikasi, otorisasi role, pergantian akun, tenant context, maupun workflow transaksi/keuangan. Ditambahkan tes regresi untuk semua role dan seluruh entrypoint logout eksplisit.
- Cache Service Worker dinaikkan ke `sizisnur-shell-20261213-logout-confirmation-v1`.

## Rute URL client-side dan navigasi Back/Forward — 12 Desember 2026

- Menambahkan `js/router.js` sebagai lapisan routing terpusat di atas SPA Vanilla JavaScript yang sudah ada. Pemetaan URL menggunakan `state.page` dan renderer yang sama; navigasi internal memperbarui URL melalui History API tanpa reload dokumen.
- Mengelola rute halaman publik, halaman informasi, login beserta subview autentikasi, Portal Publik per lembaga, formulir publik ber-token, konsol platform, dan seluruh halaman kerja berdasarkan role melalui satu registry rute.
- Mengintegrasikan `popstate` untuk tombol Back/Forward, pemulihan scroll saat tersedia, validasi akses langsung menggunakan pemeriksaan role yang sudah ada, serta pemetaan URL tidak dikenal ke state error existing (`error-page`). Render ulang modal/tabel/data tidak membuat entri history baru.
- Memperbarui tautan QR formulir publik agar menggunakan rute kanonis `/formulir-publik?portal=...`; menutup kamera Portal Publik/formulir saat perpindahan rute; menambahkan rewrite SPA Netlify/Vercel, base URL shell untuk direct-link, serta aset router pada cache Service Worker.
- Menambahkan `docs/CLIENT_SIDE_ROUTING.md` dan `tests/client-router.test.cjs`. Tidak mengubah skema database, transaksi, autentikasi, perhitungan, rekonsiliasi, alokasi, distribusi, atau business logic yang ada.
- Verifikasi: `node --test tests/*.test.cjs` dan pemeriksaan sintaks seluruh file JavaScript. Cache Service Worker dinaikkan ke `sizisnur-shell-20261212-client-router-v1`.

## Grafik Tren Penerimaan Harian pada Dashboard — 11 Desember 2026

- Menambahkan kartu **Tren Penerimaan Harian** tepat di bawah Grafik Penerimaan per Kategori pada halaman Dashboard (Ringkasan) untuk memvisualisasikan pergerakan transaksi masuk pada periode aktif.
- Menyediakan filter satuan **Uang (Rp)** dan **Beras (kg)** serta pilihan rentang waktu **7 Hari Terakhir** dan **14 Hari Terakhir** yang dikelompokkan berdasarkan tanggal transaksi (`createdAt`) dan nilai efektif transaksi.
- Menampilkan ringkasan total penerimaan dan rata-rata harian di bagian bawah grafik menggunakan komponen batang responsif tanpa dependensi library pihak ketiga.
- Menjaga pemisahan akses peran (Muzakki tetap diarahkan ke Dashboard Zakat Saya) dan tidak mengubah skema database, alur transaksi, rekonsiliasi, maupun aturan perhitungan yang sudah ada.

## Koreksi per kategori dan buku sumber dana terpisah — 11 Desember 2026

- Mengganti koreksi agregat-only menjadi target nominal per kategori/media. `categoryTargets` wajib tie-out dengan total efektif transaksi; persetujuan menghitung serta menyimpan `categoryDeltas` tanpa menimpa rincian `transactions.lines`. Media beras hanya dapat dicatat pada Zakat Fitrah.
- Menambahkan buku sumber dana enam kategori (Zakat Fitrah, Zakat Maal, Zakat Profesi, Fidyah, Kafarat, Infak/Sedekah) pada Jurnal dan Laporan Keuangan. Saldo dihitung tenant-wide dari transaksi pada setoran berstatus `terverifikasi`, independen dari visibilitas transaksi role aktif. Maal, Profesi, dan Infak/Sedekah tetap terpisah sebagai arsip-only, bukan saldo alokasi internal.
- Menyelaraskan saldo alokasi Fitrah/Fidyah/Kafarat dengan buku kategori dan komitmen dalam kategori yang sama. Koreksi yang mengurangi sumber dana menahan alokasi aktif yang terdampak; pelepasan memerlukan pemeriksaan Bendahara, persetujuan Pengurus dari akun berbeda, seluruh sumber terpetakan, dan saldo kategori yang cukup. Batch/konfirmasi lanjutan ditahan, sedangkan histori penyaluran yang sudah tercatat tidak ditimpa.
- Menambahkan pemetaan eksplisit bagi koreksi historis yang hanya membawa delta total. Saldo alokasi ditahan sampai Bendahara memetakan komposisi kategori dari bukti dan totalnya cocok. Sistem tidak menebak kategori; pengajuan lama yang masih menunggu harus ditolak dan diajukan ulang per kategori.
- Mempertahankan jurnal dasar dan jurnal delta agregat sebagai pencatatan kas tanpa menggandakan debit/kredit per kategori; rincian kategori berada di subbuku koreksi. Mengoreksi hitungan jumlah koreksi per kategori pada laporan sumber dana.
- Memperbarui README, kebijakan periode/distribusi, panduan per role, skenario UAT, dokumen koreksi/rekonsiliasi, hasil QA, serta tutorial dalam aplikasi. Cache Service Worker dinaikkan ke `sizisnur-shell-20261211-category-correction-v2`.
- Verifikasi: `node --test tests/*.test.cjs` — **43/43 test lulus dari 41 file test**; pemeriksaan sintaks seluruh `js/*.js` dan `service-worker.js` lulus.

## Koreksi Terkendali dan sinkronisasi rekonsiliasi Bendahara — 11 Desember 2026

- Menyelaraskan nominal efektif setelah koreksi disetujui dengan nominal harapan pada seluruh berita acara setoran yang terkait. Tahap 1 membandingkan kas fisik terhadap nominal efektif terbaru, sedangkan Tahap 2 memblokir verifikasi bila fisik belum cocok dengan nilai tersebut.
- Jika koreksi disetujui setelah rekonsiliasi, catatan kas fisik, rekening/logistik, nomor referensi, dan catatan sebelumnya dipertahankan. Status setoran dihitung ulang dan hanya tahap yang terdampak dibuka kembali (`selisih`/Tahap 1 atau `selisih_bank`/Tahap 2); bila nilai fisik dan rekening sudah cocok, status tetap terverifikasi. Riwayat perubahan nominal harapan dan aktor/waktu dicatat.
- Memisahkan jurnal dasar setoran (nilai transaksi asal) dari jurnal delta koreksi agar persetujuan sebelum maupun sesudah Tahap 2 tidak menggandakan nilai. Pencatatan jurnal dasar dibuat idempoten ketika setoran diverifikasi ulang. Data jurnal lama hanya dinormalisasi jika nominal efektif tersimpan pada jurnal dasar dan jurnal delta yang menyertainya terbukti cocok secara matematis.
- Menambah pengendalian pengajuan: satu permintaan Menunggu per transaksi, alasan wajib, nominal negatif/no-op ditolak, peninjauan menggunakan nilai efektif terkini, dan pemohon Amil/Operator dapat menarik permintaan miliknya selama belum diputuskan. Persetujuan/penolakan yang sudah diputuskan tidak dapat dibatalkan; pembalikan harus melalui pengajuan baru yang dapat diaudit.
- Memperjelas halaman Koreksi Terkendali dengan ringkasan status, nominal efektif terkini, tombol pembatalan khusus pemohon, serta penjelasan bahwa transaksi sumber tidak ditimpa. Struk digital/cetak menampilkan delta koreksi sebagai penyesuaian total yang tidak dialokasikan ke kategori, karena form koreksi tidak meminta pemetaan kategori. Penolakan Bendahara mewajibkan catatan alasan.
- Menambahkan `docs/KOREKSI_TERKENDALI_DAN_REKONSILIASI.md`, memperbarui README, cakupan fitur, panduan per role, skenario UAT, serta hasil QA. Menambahkan `tests/correction-reconciliation.test.cjs` untuk koreksi sebelum/sesudah rekonsiliasi, pembukaan ulang tahap, pemisahan/idempotensi jurnal, normalisasi jurnal lama, penolakan, pembatalan, duplikasi, dan pembatasan pemohon.
- Verifikasi: `node --test tests/*.test.cjs` — **43/43 test lulus dari 41 file test**. Pemeriksaan sintaks seluruh `js/*.js` dan `service-worker.js` lulus. Cache Service Worker dinaikkan ke `sizisnur-shell-20261211-correction-v1`.

## Topbar tenant, jam Hijriah aktif, dan logo membership Muzakki — 11 Desember 2026

- Label konteks kecil pada topbar role lembaga dan Muzakki mengikuti ID publik lembaga dan nama Daerah/Kawasan tenant aktif, bukan nama halaman.
- Menambahkan jam perangkat aktif serta kalender Hijriah di area tengah topbar. Waktu mengikuti zona waktu perangkat; tanggal Hijriah memakai `Intl.DateTimeFormat` dengan fallback kalender yang tersedia di browser.
- Pada layar mobile, panel jam dan label konteks disembunyikan; logo/nama lembaga dan judul halaman tetap di sisi kiri, sedangkan tindakan Tema, Portal Publik, dan Keluar dipadatkan ke satu Account Chip dengan dropdown.
- Daftar lembaga terhubung pada Layanan Mandiri menampilkan logo tenant di bawah badge status. URL `logoUrl` menjadi sumber utama; aset Masjid An-Nur yang sudah tersedia dipakai sebagai fallback untuk tenant demo tersebut.
- Menambahkan navigasi drawer pada ukuran layar kecil, pengelolaan dropdown melalui klik di luar/Escape, dokumentasi review, dan tes regresi topbar/membership. Cache Service Worker dinaikkan untuk memuat shell terbaru.
- Tidak mengubah schema database, relasi membership, pemilihan tenant, RBAC, isolasi tenant, transaksi, perhitungan zakat, proses QR, rekonsiliasi, alokasi, ataupun distribusi.


## Klasifikasi periode Ramadhan dan kebijakan distribusi dana ZIS — 10 Desember 2026

- Menambahkan pilihan wajib **Di dalam bulan Ramadhan** atau **Di luar bulan Ramadhan** saat Admin Lembaga membuat draf periode. Klasifikasi disimpan pada atribut `isRamadan` dan ditampilkan sebagai label khusus pada dashboard, daftar periode, riwayat terkait, kanal publik, filter laporan, serta metadata ekspor arsip. Periode lama yang belum memiliki klasifikasi dimigrasikan satu kali menggunakan nama periode sebagai heuristik; periode baru selalu meminta pilihan secara eksplisit.
- Membatasi **Zakat Fitrah** hanya pada periode Ramadhan. Kategori ini disembunyikan dan tetap ditolak oleh validasi bila dikirim pada periode di luar Ramadhan, termasuk melalui jalur input transaksi yang berbeda.
- Menerapkan kelayakan penerima berdasarkan sumber dana: **Zakat Fitrah** dapat disalurkan kepada Mustahik terverifikasi dari seluruh delapan asnaf; **Fidyah** dan **Kafarat** hanya kepada Mustahik terverifikasi kategori Fakir atau Miskin.
- Menetapkan **Zakat Maal**, **Zakat Profesi**, dan **Infak/Sedekah** sebagai penerimaan yang dicatat serta diarsipkan pada periode, tanpa saldo alokasi maupun batch distribusi internal karena penyalurannya dilakukan di luar sistem.
- Memisahkan saldo siap alokasi untuk Fitrah, Fidyah, dan Kafarat berdasarkan kategori sumber dana agar saldo tidak saling menutup. Validasi sumber dana dan asnaf diterapkan kembali pada tahapan alokasi, persetujuan, pembentukan batch, dan konfirmasi penyaluran. Riwayat alokasi lama yang sumber dananya tidak dapat dipetakan ditahan untuk pemeriksaan, bukan diasumsikan sebagai kategori tertentu.
- Menambahkan `docs/KEBIJAKAN_PERIODE_DAN_DISTRIBUSI_ZIS.md`, memperbarui README, cakupan fitur, dokumentasi transaksi, dan hasil QA. Menambahkan `tests/ramadan-fund-policy.test.cjs` serta memperluas pengujian periode, transaksi, formulir publik, distribusi Mustahik, dan ekspor arsip. Seluruh 40 suite pengujian otomatis lulus; pemeriksaan sintaks JavaScript dan Service Worker juga lulus. Cache shell Service Worker dinaikkan agar aset terbaru dimuat.


## Penguatan password progresif dan ikon provider sosial — 9 Desember 2026

- Menyatukan kebijakan password baru pada registrasi Muzakki, pembuatan/edit akun Panitia, pembuatan Admin awal, penggantian password pertama, perubahan password dari Akun & Keamanan, dan pemulihan password: minimal 12 karakter serta wajib mengandung huruf besar, huruf kecil, angka, dan simbol.
- Menambahkan panduan kekuatan password yang reaktif pada form password baru, indikator tiap kriteria, meter progres, validasi kecocokan konfirmasi saat mengetik, serta kontrol tampil/sembunyikan password. Password login dan password saat ini tidak diberi indikator pembuatan password.
- Validasi tetap diperiksa kembali pada handler proses sebelum OTP atau penyimpanan kredensial; atribut HTML `minlength` juga diselaraskan. Hash PBKDF2, alur OTP, role, pemisahan tenant, struktur database, dan workflow bisnis yang ada tidak diubah.
- Tombol login sosial dan daftar akun tertaut memakai ikon brand Iconify untuk Google, Facebook, dan Microsoft. Status provider tetap `local-simulation`; tidak menambahkan OAuth atau mengubah proses OTP.
- Menambahkan `docs/PASSWORD_DAN_LOGIN_SOSIAL.md`, memperbarui dokumentasi login/keamanan, dan menaikkan cache shell Service Worker agar aset UI baru terambil.

## Ekspor arsip periode ke workbook XLSX — 8 Desember 2026

- Menambahkan tombol **Unduh arsip XLSX** pada baris periode berstatus `arsip` di menu Periode Zakat akun Admin Lembaga. Periode aktif dan draf tidak menampilkan aksi ini.
- Workbook terdiri dari lembar Ringkasan, koleksi operasional yang memiliki `periodId` periode tersebut, rincian baris transaksi/item alokasi/relasi setoran, serta data identitas Muzakki, Mustahik, person, keluarga, dan petugas yang dirujuk.
- Pemeriksaan saat unduh membatasi akses pada role Admin dan `tenantId` lembaga aktif serta memastikan periode masih berstatus `arsip`. Ekspor bersifat baca-saja dan tidak mengubah data maupun alur penutupan periode.
- Lembar data memakai header berformat, filter kolom, baris judul yang dibekukan, lebar kolom yang disesuaikan, dan nilai bertipe numerik untuk angka. Catatan turunan tanpa `periodId` dihubungkan melalui relasi `shiftId`, `transactionId`, referensi jurnal, atau ID payload antrean; audit dan notifikasi identitas difilter berdasarkan rentang tanggal periode. Riwayat aturan menyertakan versi terakhir sebelum periode sebagai baseline serta perubahan selama periode jika tersedia; konfigurasi aktif saat ini tidak dianggap snapshot historis. Cache shell Service Worker dinaikkan ke v22 agar perubahan UI dimuat ulang.
- Menambahkan `tests/period-archive-export.test.cjs` untuk cakupan workbook multi-sheet, tenant isolation, status arsip, pembatasan role, referensi identitas, dan jaminan bahwa ekspor tidak memutasi data.

## ID Pendaftaran otomatis dan Kartu Mustahik — 7 Desember 2026

- Menambahkan **ID Pendaftaran** otomatis pada data survei Mustahik dengan format `DDMMYY` + nomor urut minimal empat digit. Nilai ditampilkan pada form sebagai read-only; penyimpanan tidak mempercayai nilai ID dari input pengguna.
- Menetapkan urutan ID dalam lingkup masing-masing lembaga dan tanggal pendaftaran. Sistem melanjutkan nomor urut tertinggi yang sudah ada, mempertahankan ID lama yang valid dan unik, serta menerbitkan ulang ID yang kosong atau duplikat.
- Menjalankan migrasi ID pada data Mustahik yang sudah tersimpan maupun hasil pemulihan/impor database, tanpa mengubah identitas internal record Mustahik.
- Menambahkan **Kartu Mustahik Digital** untuk data yang sudah berstatus `terverifikasi`. Kartu menampilkan identitas lembaga, nama, ID Pendaftaran, asnaf, status verifikasi, dan QR yang memuat identitas tenant serta record Mustahik.
- Menyediakan pratinjau kartu, unduh PNG, dan cetak/simpan PDF. Penerbitan pertama dicatat pada audit log dan hanya dapat dilakukan Admin lembaga.
- Mengintegrasikan QR Kartu Mustahik ke pemeriksaan penerima pada layar Relawan. Pemindaian memvalidasi lembaga aktif, ID Pendaftaran, batch yang ditugaskan, dan status agar bantuan yang sudah tercatat tidak diproses ulang. QR hanya mencocokkan penerima; Relawan tetap harus mengonfirmasi penyerahan secara eksplisit.
- Menambahkan `tests/mustahik-registration-card.test.cjs` untuk penomoran, migrasi, read-only, otorisasi kartu, validasi QR lintas lembaga/batch, serta pencegahan penyaluran ganda. Tidak mengubah formula skor/kelayakan, aturan alokasi, ataupun hak konfirmasi penyaluran yang sudah ada.

## Perapian identitas lembaga, watermark, dan QR berlogo — 7 Desember 2026

- Menyatukan hierarki branding pada Formulir Publik, kartu Muzakki, struk, dan banner: logo lembaga menjadi satu-satunya logo foreground; logo SiZisNur dipindahkan ke watermark latar beropacity rendah.
- Memperbaiki pratinjau/cetak thermal 80 mm dengan mengunci dimensi logo di stylesheet jendela cetak, menjaga rasio gambar, dan mencegah aset logo tampil pada ukuran intrinsik.
- Memperbaiki layout ekspor kartu Muzakki dan struk PNG: judul tidak lagi bersaing dengan logo platform di sisi kanan, logo lembaga menggunakan area yang konsisten, dan watermark digambar di belakang data.
- Menambahkan mark SiZisNur di tengah semua QR melalui generator bersama dan menaikkan tingkat koreksi QR ke level H agar pemindaian lebih toleran terhadap mark di tengah. Ekspor Canvas menggambar ulang mark lokal setelah QR agar aset eksternal pada SVG tidak mengganggu proses render.
- Tidak ada perubahan pada skema database, nilai `logoUrl`, tenant scope, identitas/token QR, transaksi, kalkulasi, status workflow, autentikasi, atau matriks role.
- Menambahkan uji regresi branding dan QR. Logo eksternal tetap memerlukan izin CORS dari host-nya untuk disertakan di Canvas PNG; jika host tidak mengizinkan CORS, tampilan layar tetap dapat memuat logo tetapi ekspor memakai monogram aman sebagai fallback. Hosting logo dengan `Access-Control-Allow-Origin` yang sesuai diperlukan untuk menjamin logo asli dapat disematkan pada PNG.
- Cache Service Worker dinaikkan ke v20 agar CSS, generator QR, dan renderer terbaru dimuat.

## Penyelarasan ikon Iconify dan animasi landing page — 7 Desember 2026

- Ikon antarmuka yang sebelumnya berupa glyph/emoji pada navigasi role, statistik, konsol Admin SiZisNur, autentikasi, Portal Publik, pengaturan, serta halaman error dipetakan ke koleksi ikon Iconify Material Design Icons. SVG yang berfungsi sebagai QR, peta, atau visual data tetap dipertahankan karena bukan ikon kontrol antarmuka.
- Halaman error memakai komponen Iconify alih-alih path SVG ikon yang dibuat manual. Ikon menu responsif dan tombol detail juga memakai Iconify.
- Landing page menggunakan AOS untuk reveal saat scroll, dengan fallback IntersectionObserver lokal bila CDN AOS tidak tersedia. Pemindaian ikon juga mengikuti perubahan DOM/teks yang dirender dinamis.
- Visual dashboard hero mendapat animasi floating yang halus, empat tahap alur yang berganti otomatis, serta kontrol play/pause. Preferensi `prefers-reduced-motion` dihormati.
- Cache shell Service Worker dinaikkan ke v19 dan aset UI baru dimasukkan ke precache. Perubahan hanya menyentuh presentasi (HTML hasil render, CSS, pemetaan ikon, dan animasi). Business logic, struktur database V5, transaksi, role/tenant access, kalkulasi zakat, serta alur QR tidak diubah.

## Penyelarasan Dark Mode Profil Lembaga dan Master Wilayah — 6 Desember 2026

- Mengganti ketergantungan permukaan card RW/RT pada fallback warna terang dengan alias token tema, sehingga card RW, chip RT, dan badge jumlah RT mengikuti Light/Dark Mode.
- Mengelompokkan tombol Ubah RW, Hapus RW, dan Tambah RT agar berdekatan serta dapat membungkus dengan rapi pada lebar layar kecil; handler aksi dan validasi tetap sama.
- Menyediakan alias token tema untuk komponen baru yang memakai `--surface`, `--surface-2`, `--surface-soft`, `--primary`, dan `--ink`. Perbaikan turut mencakup kartu pencocokan identitas, pencarian konter, serta aksen identitas lembaga.
- Menyesuaikan badge status tautan akun dan panel interaktif Formulir Publik/QR agar memiliki latar, teks, serta border yang sesuai pada Dark Mode. Preview dokumen/QR cetak tetap putih.
- Tidak mengubah struktur data, relasi tenant, validasi, hak akses, maupun alur transaksi.
- Menambahkan `tests/dark-territory-theme.test.cjs` dan menaikkan versi cache service worker agar stylesheet dan markup terbaru dimuat pada kunjungan berikutnya.


## Identitas logo lembaga dan penghapusan konfigurasi UPZ/BAZNAS — 6 Desember 2026

- Menambahkan pengaturan URL logo lembaga pada halaman kelola lembaga agar setiap tenant dapat menampilkan identitas visualnya masing-masing.
- Menampilkan logo lembaga secara berdampingan dengan identitas platform SiZisNur pada header antarmuka utama.
- Menerapkan identitas logo lembaga pada berbagai keluaran dan layanan publik, meliputi struk transaksi, kartu Muzakki, banner QR, Portal Publik, serta notifikasi.
- Menghapus pengaturan **Jenis UPZ** dan **Wilayah BAZNAS tujuan** dari formulir konfigurasi lembaga.
- Menghapus bagian ringkasan serta opsi ekspor laporan yang berkaitan dengan UPZ/BAZNAS dari modul pelaporan.
- Menjalankan proses migrasi otomatis untuk membersihkan properti data konfigurasi UPZ/BAZNAS lama yang tersimpan pada penyimpanan lokal.
- Memperbarui dokumentasi terkait dan menambahkan pengujian regresi untuk memastikan tampilan logo serta penghapusan konfigurasi berjalan sesuai spesifikasi.

## Tampilan nama panggilan dan paginasi pencocokan identitas — 5 Desember 2026

- Menampilkan nama person dan akun petugas lembaga sebagai `Nama Lengkap (Nama Panggilan)` pada bagian antarmuka yang menampilkan identitas. Form edit tetap menyimpan nama lengkap resmi secara terpisah; identifier, membership, serta relasi transaksi tidak diubah.
- Menyelaraskan nama pada pilihan identitas transaksi konter, pencarian, direktori, struk publik, laporan/ekspor, notifikasi, tiket bantuan, dan jejak aktivitas. Tampilan root/platform dan nama lembaga/periode tidak diubah karena bukan identitas person tenant.
- Menambahkan paginasi 10 kandidat per halaman pada dialog pencocokan identitas internal dan tahap pencocokan Formulir Publik, termasuk navigasi Sebelumnya/Selanjutnya dan pelestarian input nama panggilan saat berpindah halaman.
- Mempertahankan pencarian tenant-scoped, kunci kandidat, pemilihan berdasarkan ID person, serta aturan tidak melakukan merge otomatis. Paginasi hanya mengubah tampilan daftar.
- Memperluas tes identitas dan Formulir Publik untuk format nama panggilan, jumlah kandidat per halaman, navigasi, dan pemilihan identitas setelah berpindah halaman. Memperbarui dokumentasi validasi identitas dan paginasi.

## Prioritas klasifikasi, sinkronisasi wilayah, dan alur Detail survei Mustahik — 5 Desember 2026

- Menetapkan prioritas hasil skor kolom P: FAKIR tetap FAKIR dan MISKIN tetap MISKIN meskipun kolom Q terisi. Jalur Q (Mualaf, Ibnu Sabil, Fisabilillah, Gharimin, Riqab, Amil) hanya digunakan jika hasil P adalah CUKUP LAYAK. Bobot faktor dan ambang skor workbook tidak diubah.
- Menjadikan kolom H sebagai satu-satunya input wilayah/domisi survei. Status domisili, RW, dan RT ditampilkan read-only serta disinkronkan ke identitas Person. Referensi wilayah tetap tenant-scoped dan wilayah legacy yang ambigu harus dipilih ulang.
- Menghapus Nomor pendaftaran dari form survei, pencarian direktori, data seed baru, dan ekspor karena tidak berfungsi sebagai identifier atau dipakai komponen lain. Properti legacy yang mungkin masih tersimpan pada browser tidak dihapus paksa agar data lama tetap kompatibel.
- Memvalidasi Nominal penghasilan tambahan terhadap rentang kategori L sebelum menyimpan; nominal tetap opsional dan tidak mengubah skor kategori L.
- Mengganti aksi tabel Edit survei menjadi Detail. Detail menampilkan data baca-saja, dengan alur Detail → Edit survei → konfirmasi masuk mode edit → konfirmasi simpan perubahan.
- Memperbarui tutorial, dokumentasi acuan workbook, README dan tes regresi untuk prioritas asnaf, rentang nominal, sinkronisasi kolom H, dan aksi Detail. Cache service worker dinaikkan agar browser memuat UI dan aturan terbaru.

## Penolakan transaksi Pending oleh Operator/Amil — 4 Desember 2026

- Menambahkan tindakan **Tolak transaksi** pada daftar Penerimaan & Verifikasi untuk transaksi `pending` yang belum disahkan dan belum ditautkan ke shift/setoran. Operator hanya dapat menolak transaksi yang diinput oleh akunnya sendiri; Amil dapat menolak transaksi dari kanal lain setelah lookup QR/nomor seri.
- Modal penolakan mewajibkan alasan dan konfirmasi eksplisit. Status berubah menjadi `ditolak`; catatan transaksi tidak dihapus, metadata penolak/waktu/alasan tersimpan, jejak audit ditambah, event sinkronisasi diantrekan, dan notifikasi lokal dibuat untuk pembayar.
- QR transaksi yang ditolak dinonaktifkan pada struk dan Portal Publik. Struk menampilkan catatan/alasan penolakan; rekap penerimaan, metrik, grafik dan laporan mengecualikan transaksi `ditolak`. Status `ditolak` tetap tidak aktif pada pembatasan satu transaksi per identitas/periode sehingga transaksi konter pengganti dapat dibuat.
- Membatasi penolakan agar tidak mengubah transaksi Paid, transaksi yang telah memiliki penanda pengesahan, transaksi dalam shift, atau transaksi yang terkait berita acara setoran. Transaksi yang telah diproses tetap memakai alur Koreksi Terkendali.
- Menambahkan `tests/transaction-rejection.test.cjs` untuk peran Operator/Amil, scope actor/tenant, QR lintas sumber, alasan/konfirmasi, audit/notifikasi/sinkronisasi, guard shift/setoran/Paid/kedaluwarsa, pengeluaran dari total penerimaan, arsip struk dan pembuatan transaksi pengganti.
- Memperbarui spesifikasi transaksi, panduan role, skenario UAT, panduan in-app dan cache service worker.


## Validasi identitas tenant dan penguatan Akun & Keamanan — 4 Desember 2026

- Menambahkan `js/identity-validation.js` sebagai helper terpusat untuk pencocokan nama sama/mirip dalam tenant aktif, penampilan nama/kontak/alamat tersamarkan, dan validasi nama panggilan berdasarkan kombinasi nama lengkap + tenant.
- Mengintegrasikan pemeriksaan pada Data Muzakki/Mustahik, pembuatan akun Panitia, input transaksi konter, join Muzakki ke lembaga, profil person Muzakki, serta Formulir Publik setelah OTP. Pendaftaran akun Muzakki global tetap tidak membuat person dan tidak melakukan pencarian tenant sampai pengguna memilih lembaga.
- Pilihan “orang yang sama” menggunakan person tenant yang ditemukan pada jalur pembuatan identitas baru. Formulir Publik tidak menimpa kontak, alamat, atau data keluarga person terdaftar hanya berdasarkan OTP ke kontak yang diajukan. Tidak ada merge otomatis atas record person yang sudah memiliki relasi transaksi/kartu/membership; perubahan yang berisiko memutus referensi dihentikan.
- Menambahkan pengubahan username, nama lengkap, email/nomor HP, alamat dan password pada Akun & Keamanan. Perubahan dilindungi OTP simulasi ke kontak lama/terdaftar; kontak baru yang diubah ditandai belum terverifikasi sampai kanal baru diverifikasi.
- Mengganti tombol Apple dengan Microsoft pada form login, serta menambahkan UI tautkan/login Google, Facebook dan Microsoft. Provider sosial masih berstatus `local-simulation`, bukan OAuth/OIDC sesungguhnya.
- Menambahkan `tests/identity-validation.test.cjs` serta memperluas tes autentikasi dan Formulir Publik untuk pencocokan nama, kontak/alamat berbeda, batas tenant, nama panggilan dan status verifikasi.
- Menambahkan `docs/VALIDASI_IDENTITAS_DAN_AKUN_KEAMANAN.md`, memperbarui petunjuk login dan README, serta menaikkan versi cache service worker agar helper identitas baru dimuat.
- Batas: localStorage, OTP yang ditampilkan di browser, dan penanda provider lokal hanya untuk simulasi. Backend, OTP provider, MFA/OAuth nyata, isolasi tenant server-side, dan workflow merge person terotorisasi tetap diperlukan sebelum produksi.

## Cakupan transaksi berdasarkan sumber dan actor — 4 Desember 2026

- Menyatukan pembatasan baca transaksi berbasis ID actor pada helper tenant-scoped. Operator hanya melihat transaksi yang diinput akun sendiri; Amil melihat gabungan transaksi yang diinput atau disahkan sendiri. Dashboard, penerimaan, laporan, riwayat kontekstual, struk dan ekspor mengikuti cakupan yang sama.
- Mempertahankan Admin dan Pengurus dapat melihat semua sumber transaksi pada lembaga aktif. Admin mendapat akses halaman Penerimaan & Verifikasi dalam mode baca saja; input tetap milik Operator/Amil dan pengesahan tetap milik Amil.
- Menjaga QR/nomor seri Pending dari sumber lain tetap dapat dicari dan disahkan Amil secara eksplisit. Lookup verifikasi menggunakan data tenant aktif, bukan daftar transaksi yang sudah difilter.
- Mengaitkan rincian transaksi Bendahara dengan berita acara yang dibuat/ditangani Bendahara tersebut, sambil mempertahankan antrean shift tertutup lintas actor agar serah-terima tetap dapat dimulai. Agregat jurnal/saldo lembaga tidak dipotong karena menjadi dasar rekonsiliasi dan alokasi.
- Membatasi batch/distribusi Relawan pada tugasnya dan hanya mengaitkan transaksi jika `transactionId`/`transactionIds` tersedia secara eksplisit. Pencegahan distribusi ganda tetap memeriksa seluruh record lembaga agar filter actor tidak membuka celah duplikasi.
- Menambahkan `tests/transaction-actor-scope.test.cjs` untuk uji isolasi actor, akses Admin/Pengurus, QR Amil, Bendahara, Relawan dan batas tenant; memperbarui matriks implementasi serta README.
- Cache service worker dinaikkan agar browser memuat aturan akses terbaru.

## Kontak opsional pada konter, satu-kontak-minimum untuk mandiri/publik — 4 Desember 2026

- Input identitas Data Muzakki dan Input Transaksi Konter oleh Admin/Operator/Amil mengizinkan email serta nomor HP kosong sekaligus. Kontak yang diisi tetap harus lolos validasi format dan keunikan pada lembaga aktif; karakter alfabet pada field nomor HP dibersihkan saat input/paste serta ditolak pada validasi submit.
- Perubahan identitas Muzakki terdaftar melalui transaksi konter memunculkan konfirmasi tambahan yang merangkum perubahan nama, HP, email, alamat, domisili/wilayah, dan tanggungan. Membatalkan konfirmasi menghentikan penyimpanan identitas dan transaksi. Jalur lain tidak ikut mendapat gerbang ini.
- Registrasi akun Muzakki mandiri dan Formulir Publik kini mewajibkan minimal salah satu kontak aktif yang valid. Email-only dan phone-only didukung; bila kedua kontak diisi, kedua OTP simulasi harus diverifikasi. Jalur pendaftaran langsung lama dialihkan ke form OTP utama agar tidak ada bypass.
- Validator email/nomor HP dipusatkan pada input global dan diperkuat pada proses simpan situs publik. Kartu identitas tetap dapat diterbitkan pada data konter tanpa kontak, tetapi tidak dibuatkan simulasi pengiriman ke kanal yang kosong.
- Menambah regresi email-only/phone-only, nomor non-numerik, walk-in tanpa kontak oleh Operator dan Admin, serta konfirmasi perubahan person terdaftar. Memperbarui panduan transaksi, Portal Publik, login/registrasi, UAT, QA, dan tutorial role.
- Cache service worker dinaikkan ke `sizisnur-shell-v12-20261204-optional-muzakki-contacts-counter-confirmation` agar browser memuat seluruh validasi dan alur terbaru.

## Filter Diterima pada Grafik Penerimaan Dashboard — 4 Desember 2026

- Menambahkan opsi status **Diterima** pada Grafik Penerimaan per Kategori, berdampingan dengan Terverifikasi dan Tersalurkan.
- Diterima mengambil transaksi yang sudah disahkan Amil (`paid`) beserta status lanjutannya (`disetor`, `kas_diterima`, `terverifikasi`) agar penerimaan tetap tercatat ketika proses bergeser ke Bendahara. Pending, batal, dan kedaluwarsa tidak masuk.
- Mempertahankan definisi Terverifikasi berdasarkan relasi transaksi ke berita acara setoran berstatus `terverifikasi`, serta Tersalurkan berdasarkan konfirmasi distribusi. Filter media Uang/Beras tetap berlaku untuk ketiga status.
- Menambahkan regresi grafik untuk nominal kategori uang/beras, transaksi Paid yang berlanjut ke serah terima, dan pemisahan dari grafik Terverifikasi. Seluruh tes otomatis dan pemeriksaan sintaks lulus.
- Cache service worker dinaikkan agar browser memuat modul Dashboard terbaru.

## Revisi stakeholder: tujuh kombinasi rincian unik dan validasi pembayaran — 4 Desember 2026

- Mengganti batas input dari 12 menjadi maksimal tujuh kombinasi unik per pembayar/transaksi: Fitrah uang, Fitrah beras, Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah. Fitrah uang dan beras merupakan dua kombinasi terpisah; media beras tetap hanya untuk Fitrah.
- Membuat pilihan baris adaptif: jenis/media yang sudah dipakai dinonaktifkan, tombol tambah memilih kombinasi tersisa, dan Hapus baris tetap tersedia serta membebaskan kombinasi. Mesin transaksi menolak duplikasi dan payload lebih dari tujuh baris.
- Mempertahankan sinkronisasi jumlah jiwa Fitrah terhadap tanggungan lintas media uang/beras serta menambah pemeriksaan ulang saat submit pada Layanan Mandiri, konter, dan Formulir Publik.
- Menolak pembayaran yang kurang dari kewajiban pada setiap rincian dengan kewajiban positif. Kelebihan Fitrah, Maal, Profesi, Fidyah, dan Kafarat hanya dapat dialihkan ke Infak/Sedekah pada media yang sama; dialog tidak lagi menawarkan penyimpanan kelebihan pada kategori asal. Kewajiban nol tidak dipaksa memiliki minimum.
- Mempertahankan pembatasan konter Mustahik terverifikasi (Fidyah, Kafarat, Infak/Sedekah), penghapusan baris, alur Pending–QR–verifikasi Amil, serta pembentukan rincian turunan Infak/Sedekah yang digabung menurut kategori/media.
- Memperbarui README, panduan transaksi, evaluasi Portal Publik, cakupan fitur, QA, skenario UAT, tutorial Muzakki dan Operator/Amil di dalam aplikasi, serta mencatat keputusan pada `docs/KEPUTUSAN_STAKEHOLDER_RINCIAN_TRANSAKSI.md`.
- Memperbarui regresi kalkulator, adaptivitas baris, dan Formulir Publik. Cache service worker dinaikkan ke `sizisnur-shell-v10-20261204-transaction-lines-7types`.

Catatan: aturan maksimal 12 baris dan perlakuan lama kelebihan Fidyah/Kafarat yang disebut dalam entri historis di bawah telah digantikan oleh revisi ini.

## Pembatasan transaksi konter Mustahik dan pemisahan daftar Muzakki/Mufdi-Munfiq — 4 Desember 2026

- Mengganti label pemilih menjadi **Identitas terdaftar (opsional)** dan mempertahankan pencarian tenant-scoped untuk Muzakki maupun Mustahik. Hanya record Mustahik berstatus `terverifikasi` yang diperlakukan sebagai penerima pada aturan konter; calon/record ditolak tidak otomatis dibatasi.
- Untuk Mustahik terverifikasi, dropdown konter hanya menyediakan Fidyah, Kafarat, dan Infak/Sedekah. Zakat Fitrah, Maal, dan Profesi dihilangkan dari pilihan dan divalidasi ulang pada submit. Field tanggungan keluarga dan sinkronisasi jiwa Fitrah dinonaktifkan untuk identitas tersebut. Saat beralih ke person non-Mustahik/input baru, daftar kategori lengkap dipulihkan.
- Menambahkan klasifikasi `payerType`: transaksi yang memuat jenis zakat dikelompokkan sebagai Muzakki; transaksi non-zakat Fidyah/Kafarat/Infak-Sedekah dikelompokkan sebagai Mufdi/Munfiq. Halaman transaksi kini memisahkan kedua daftar, termasuk empty state, sementara data lama ditafsirkan dari rincian kategori/record Mustahik tanpa migrasi destruktif.
- Menyelaraskan label nama pihak pembayar, panduan Operator/Amil, judul struk layar/thermal/PNG, laporan shift, laporan penghimpunan, dan ekspor. Fidyah menggunakan hari, Kafarat kasus, dan Infak/Sedekah tanpa satuan kuantitas tidak lagi ditampilkan sebagai jiwa; agregat jiwa dashboard/laporan hanya menghitung rincian Zakat Fitrah.
- Mempertahankan kalkulator bersama untuk Layanan Mandiri dan Formulir Publik, rumus kategori, aturan media, dialog kelebihan, batas 12 baris, alur Pending–QR dua jam–verifikasi Amil, shift, setoran, rekonsiliasi, jurnal, dan distribusi. Menambah regresi pada `tests/muzakki-registration.test.cjs` dan memperbarui panduan transaksi, glosarium, README, UAT, serta QA.
- Menaikkan cache service worker ke `sizisnur-shell-v9-20261204-counter-mustahik-non-zakat` agar browser mengambil implementasi terbaru.

## Penyelarasan dokumentasi keputusan dan implementasi tanggungan keluarga — 3 Desember 2026

- Memperbarui dokumentasi induk dan panduan terkait agar keputusan stakeholder tentang tanggungan keluarga opsional tercatat sebagai keputusan final untuk lingkup prototype, bukan lagi sebagai kebutuhan validasi yang belum diputuskan.
- Menyelaraskan README, cakupan fitur, detail input transaksi, transaksi multi-jenis, navigasi Muzakki, login/registrasi, panduan role, glosarium, privasi, legal readiness, evaluasi Portal Publik, skenario UAT, QA, serta catatan review/support. Menambahkan `docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md` sebagai rujukan kanonis.
- Memperbarui panduan penggunaan dalam aplikasi untuk Admin/Operator/Amil/Muzakki, menambahkan checklist uji Formulir Publik, dan memperjelas bahwa kebijakan kontak bersama keluarga/wali masih merupakan isu terpisah dari keputusan mode nama atau jumlah saja.
- Changelog kini mencatat secara berurutan keputusan stakeholder, implementasi tanggungan keluarga dan sinkronisasi Fitrah, serta pembersihan jalur V3 yang tidak terpakai.
- Menaikkan cache service worker ke `sizisnur-shell-v8-20261203-docs-family-dependents` agar panduan dalam aplikasi yang diperbarui dimuat browser.

## Keputusan stakeholder — tanggungan keluarga pada identitas Muzakki — 3 Desember 2026

- Stakeholder menetapkan bahwa setiap pendataan identitas Muzakki per Lembaga menyediakan input tanggungan keluarga yang bersifat opsional, dengan dua metode: nama lengkap + hubungan setiap anggota, atau jumlah saja bagi warga yang tidak ingin membuka nama keluarga.
- Keputusan berlaku pada Data Muzakki/registrasi konter, identitas baru pada Input Transaksi Konter, dan Formulir Publik. Data menjadi bagian dari identitas person/kepala keluarga dalam Lembaga, bersama kontak, domisili, dan alamat.
- Registrasi akun Muzakki global tetap dikecualikan karena pengelolaan keluarga sudah tersedia di Layanan Mandiri → Data keluarga tanggungan. Data mandiri tetap menjadi sumber akun dan dicerminkan ke person seluruh membership terkait.
- Jumlah tanggungan menjadi acuan total jiwa Zakat Fitrah lintas seluruh baris Fitrah (uang dan beras). Keputusan fungsional tidak lagi dicatat sebagai validasi stakeholder yang tertunda; legal/privacy, retensi, akses petugas, dan perlindungan data produksi tetap menjadi pekerjaan pra-rilis.

## Implementasi tanggungan keluarga opsional dan sinkronisasi Zakat Fitrah — 3 Desember 2026

- Menambahkan komponen **Tanggungan keluarga (opsional)** pada form identitas Data Muzakki/registrasi konter, Input Transaksi Konter untuk identitas baru, dan Formulir Publik. Mode bernama mensyaratkan nama lengkap + hubungan pada setiap baris; mode jumlah hanya menyimpan angka dan tidak meminta nama anggota.
- Menyimpan atribut `familyDependents` pada identitas `persons` per Lembaga dengan struktur mode `named` atau `count`. Direktori Data Muzakki menampilkan ringkasan jumlah serta rincian nama/hubungan bila mode bernama; mode privat hanya menampilkan jumlah.
- Memuat kembali tanggungan person terdaftar ketika dipilih pada input konter. Data identitas publik dipertahankan selama tahapan OTP dan dipakai saat kalkulasi; tanggungan yang sudah ada tidak ditimpa oleh form yang tidak mengirim pilihan baru.
- Menyinkronkan total jiwa seluruh baris Zakat Fitrah pada transaksi uang/beras ke jumlah tanggungan. Sistem menolak jumlah rincian Fitrah yang lebih banyak daripada target jiwa; kategori selain Fitrah tidak terpengaruh. Bila tanggungan belum diisi, transaksi memakai default satu jiwa tanpa menyimpan record keluarga.
- Tidak menambahkan form pada registrasi akun Muzakki global. Menu Data keluarga tanggungan pada Layanan Mandiri tetap dipertahankan; perubahan keluarga akun dicerminkan ke identitas person pada seluruh membership akun tersebut dan menjadi nilai awal rencana transaksi mandiri.
- Menambahkan regresi pada `tests/muzakki-registration.test.cjs`, `tests/public-intake.test.cjs`, dan `tests/transaction-calculator.test.cjs` untuk metode bernama/jumlah privat, pengecualian akun global, pemuatan person, sinkronisasi media campuran, serta penolakan komposisi baris yang tidak valid.
- Dokumentasi keputusan stakeholder, struktur data, privasi, cakupan, prosedur UAT, hasil QA, panduan Muzakki, Portal Publik dan input transaksi diselaraskan. Rincian kanonis: `docs/KEPUTUSAN_STAKEHOLDER_TANGGUNGAN_KELUARGA.md`.

## Audit dan pembersihan jalur V3 yang tidak terpakai — 3 Desember 2026

- Menghapus handler dan komponen V3 untuk registrasi/riwayat Muzakki lama, input transaksi lama, setoran, alokasi umum, dan penyaluran yang tidak lagi menjadi entry point operasional. Alur transaksi, identitas Muzakki, setoran, persetujuan, dan distribusi aktif tetap berada pada modul V5 atau modul yang masih digunakan.
- Menghapus helper alokasi generik `flexibleMustahiks()` dan `makeAllocItems()` yang hanya tersisa dari alur lama, serta helper `assertAllocationBudget()` yang tidak terhubung ke dispatcher aktif. Perhitungan alokasi Workbook dua tahap yang digunakan tetap dipertahankan.
- Menghapus kontrol Workbook **Buka detail formula skor** yang tidak lagi memiliki handler. Mempertahankan modal Mustahik yang masih dipanggil V5, modal Workbook, Notifikasi, halaman Periode, Tarif/Rumus, Akun & Peran, serta hook fallback halaman yang digunakan saat bootstrap.
- Membersihkan state/draft transaksi V3 (`lines` dan `legacyLines`), hook bridge `muzakkiModal`/`showReceipt` yang sudah tidak dipakai, serta dispatcher/listener khusus form dan input lama. Struk V5, simpan draft modal umum, dan sinkronisasi data antar-tab tetap dipertahankan.
- Memperbarui tes arsitektur agar memastikan jalur lama tidak muncul kembali dan menguji alur V5 yang aktif. Seluruh 28 test otomatis lulus; kalkulasi transaksi, data tanggungan, OTP simulasi, kartu/QR, setoran, jurnal, Workbook, dan role tidak diubah oleh pembersihan ini.
- Cache service worker dinaikkan ke `sizisnur-shell-v7-20261203-legacy-core-cleanup` agar browser mengambil file yang telah dibersihkan.

## Penyelarasan label Sumber Input transaksi zakat — 3 Desember 2026

- Menyamakan label sumber menjadi `Amil (INISIAL)`, `Konter (INISIAL)`, `Mandiri (INISIAL)`, dan `Publik (INISIAL)` berdasarkan kanal pencatatan dan nama pelaku/pemilik transaksi.
- Menerapkan label pada struk layar/PDF, thermal, PNG, daftar transaksi, layar verifikasi, riwayat Muzakki, ringkasan/dashboard, rincian shift, serta laporan dan ekspor penerimaan.
- Menyimpan `sourceLabel` sebagai metadata tampilan pada transaksi baru dan mempertahankan enum `source` beserta aturan izin, filter, state transaksi, dan pembatalannya. Data lama diatribusikan hanya jika enum, nomor seri, atau referensi akun memberikan bukti memadai; data yang tidak dapat ditelusuri diberi label `Sumber lama (—)`.
- Menambahkan tes format inisial dan atribusi transaksi formulir publik, memperbarui dokumentasi alur transaksi, dan menaikkan cache service worker. Tidak mengubah kalkulasi zakat, status transaksi, QR, verifikasi, setoran, rekonsiliasi, jurnal, alokasi, atau distribusi.

## Halaman error, akses ditolak, dan Offline / No Connection — 3 Desember 2026

- Menambahkan halaman 400 Bad Request, 401 Unauthorized, 403 Forbidden, 404 Not Found, 429 Too Many Requests, 500 Internal Server Error, 503 Service Unavailable, serta Offline / No Connection. Desain memakai identitas hijau SiZisNur, logo brand, layout responsif, dan preferensi light/dark yang sama dengan aplikasi.
- Menambahkan modul presentasi `js/error-pages.js`, preview melalui `?error=...`, dan API `window.__SIZISNUR_ERROR_PAGES.show(status)` untuk integrasi penanganan respons server saat backend tersedia. Status online/offline memperbarui pesan pada halaman Offline. Error runtime yang tidak tertangani menampilkan pesan 500 generik tanpa membocorkan detail exception.
- Penolakan navigasi yang sebelumnya menampilkan toast kini menggunakan halaman 401 ketika sesi tidak ada dan 403 ketika sesi aktif tidak memiliki izin. Pemeriksaan `can()` tetap menjadi otoritas; alur login menggunakan hook logout existing agar penutupan shift Amil tetap konsisten. Draft modal disimpan sebelum error page dibuka.
- Menambahkan tes khusus, dokumentasi pemetaan, dan file modul ke shell service worker; kegagalan offline pada URL Portal Publik yang network-only diarahkan ke halaman Offline bila shell sudah tercache. Cache dinaikkan ke `sizisnur-shell-v6-20261203-error-pages`. Tidak ada perubahan pada schema database, transaksi, kalkulator, setoran, shift, jurnal, alokasi, distribusi, tenant, atau state machine bisnis.
- Catatan production: UI browser tidak dapat menetapkan status HTTP. Server/API/hosting tetap wajib mengembalikan status yang tepat dan menerapkan autentikasi, otorisasi, rate limit, idempotensi, serta logging di sisi server.

## Tarif & Konfigurasi Perhitungan: read-only, konfirmasi, dan riwayat versi — 3 Desember 2026

- Menjadikan seluruh input tarif/parameter read-only saat halaman Admin Lembaga pertama kali dibuka. Tombol **Ubah** menjadi satu-satunya cara mengaktifkan input; tombol simpan hanya ditampilkan pada mode edit.
- Mengalihkan penyimpanan tarif dari mutasi form langsung menjadi alur dua tahap: submit menyiapkan rancangan dan modal perbandingan nilai lama/baru; nilai aktif baru berubah setelah konfirmasi eksplisit. Penerapan memeriksa tenant dan versi dasar agar rancangan dari sesi lama tidak menimpa perubahan yang lebih baru.
- Menambahkan koleksi `db.ruleHistory` per tenant. Snapshot awal dicatat saat fitur riwayat pertama kali dibuka pada database lama; penyimpanan berikutnya membuat versi baru dengan metadata pelaku, waktu, perubahan, dan referensi versi sebelumnya. Riwayat lama tidak ditimpa.
- Menambahkan tombol **Riwayat** di sisi kanan header, daftar versi, rincian seluruh tarif/parameter, serta alur replikasi yang memuat snapshot lama sebagai rancangan saja. Replikasi mensyaratkan Sumber/keputusan aturan dan SK wilayah terbaru sama-sama diperbarui sebelum kebijakan dapat diterapkan sebagai versi baru.
- Mempertahankan cakupan tenant pada pembacaan dan penulisan. Aturan aktif tetap dibaca oleh kalkulator yang sudah ada; transaksi, setoran, persetujuan alokasi, dan laporan historis tidak dihitung ulang. Menambahkan tes untuk read-only, pembatalan, konfirmasi, versi append-only, replikasi, dan isolasi multi-tenant.
- Memperbarui panduan Admin, UAT, README, dan cache service worker. Batas prototype tetap berlaku: `localStorage` dapat diedit oleh pemilik browser dan bukan arsip immutable/server-side.

## Audit arsitektur dan pembersihan kode tidak terpakai — 2 Desember 2026

- Mengganti isi HTML renderer lama yang sudah digantikan V5 pada 11 halaman dengan fallback pemuatan yang ringan. Renderer aktif tetap berada pada modul V5; halaman yang masih dirender oleh core tetap dipertahankan.
- Menghapus helper `periodName()`, `countOf()`, dan alias `allCurrent` yang tidak memiliki pemanggil, fungsi no-op `openDepositBatchModalIfNeeded()`, serta variabel `legacyShowReceipt` yang tidak pernah digunakan.
- Memperbaiki sinkronisasi antar-tab agar menerima database schema V5. Listener sebelumnya memeriksa versi 4 sehingga perubahan data dari tab lain dengan schema aktif dapat terlewat; payload versi lama tetap ditolak. Saat objek database diganti, core kini memberi notifikasi melalui hook `onDatabaseReplace` kepada renderer V5, konsol platform, portal publik, dan modul autentikasi agar tidak ada closure yang terus membaca objek lama.
- Mempertahankan seluruh modul JavaScript, stylesheet, dan aset yang dimuat langsung, digunakan secara dinamis, dirujuk manifest PWA, atau menjadi fallback QR/offline. `js/jsqr.js` tetap diperlukan untuk pembacaan gambar QR pada browser tanpa `BarcodeDetector`; data `schedule` lama tetap dipertahankan untuk kompatibilitas arsip.
- Menambahkan `tests/architecture-cleanup.test.cjs` untuk memeriksa penghapusan kode mati, pengikatan renderer V5, keberadaan dependensi shell/QR, sinkronisasi schema antar-tab, dan hasil render V5 setelah objek database diganti. Tidak ada aturan transaksi, verifikasi, skor/asnaf, alokasi, penyaluran, atau hak akses yang diubah.
- Cache service worker dinaikkan ke `sizisnur-shell-v5-20261202-architecture-cleanup`.

## Pembersihan renderer daftar Muzakki legacy — 2 Desember 2026

- Menghapus `muzakkiPage()` dan `muzakkiTable()` dari `js/app.js`; halaman **Data Muzakki** sekarang hanya dirender oleh `muzakkiPageV5()` pada `js/revision-v5.js`. Fallback core sebelum lapisan V5 dimuat menampilkan pesan pemuatan, bukan daftar legacy.
- Menghapus listener input `search-muzakki`, state pencarian global yang hanya dipakai renderer lama, dan hook bridge khusus renderer tersebut. Pencarian aktif tetap menggunakan `muzakki-list-search` serta filter state per Lembaga pada V5.
- Mempertahankan `muzakkiModal()` dan alur penyimpanan identitas/domisili yang masih dipakai oleh tes serta jalur form terkait; pembersihan ini tidak menghapus business logic atau data Muzakki.
- Menambahkan assertion regresi agar renderer dan ID pencarian legacy tidak muncul kembali. Cache service worker dinaikkan agar browser mengambil JS yang dibersihkan.

## Filter direktori Muzakki dan calon/penerima Mustahik — 2 Desember 2026

- Menambahkan pencarian dan filter tampilan pada **Daftar Muzakki** berdasarkan domisili Warga daerah/Non-daerah serta RW dan RT dari Master Wilayah Lembaga aktif. Pilihan RT mengikuti RW yang dipilih.
- Menambahkan filter domisili, RW, RT, asnaf hasil klasifikasi, dan status verifikasi pada **Daftar calon / penerima Mustahik**. Opsi asnaf mencakup kategori yang tersedia pada model penilaian, Cukup Layak, serta data yang belum diklasifikasikan; status verifikasi mengikuti status record yang tersedia.
- Filter dan pencarian diterapkan sebelum helper paginasi bersama, menyediakan aksi reset, dan menyimpan state terpisah per Lembaga. Data baris tetap dibatasi pada tenant aktif.
- Filter bersifat presentation-only: tidak mengubah identitas/membership Muzakki, skor atau hasil asnaf Mustahik, status verifikasi, data survei, transaksi, role, alokasi, maupun penyaluran. Pencarian V5 memakai ID khusus yang terpisah dari ID legacy; handler lama kemudian dibersihkan pada entri changelog berikutnya.
- Menambahkan tes regresi direktori yang mencakup domisili, RW/RT, asnaf, verifikasi, pencarian, reset, paginasi, dan isolasi dua tenant. Cache service worker dinaikkan.
- Batas prototype tetap berlaku: data demo berada di `localStorage`; filter antarmuka bukan kontrol akses server dan belum menggantikan otorisasi/backend produksi.

## Opsi unggah gambar untuk seluruh alur scan QR — 1 Desember 2026

- Menambahkan pembaca gambar QR bersama di `js/qr-image.js`; PNG/JPG/WebP/AVIF diproses lokal dengan batas 10 MB, 8192 px per sisi, 24 megapiksel, satu QR per gambar, dan panjang payload maksimal 2048 karakter.
- Menambahkan opsi **Unggah gambar QR** pada Portal Publik/verifikasi struk, Formulir Publik/kartu Muzakki, Input Konter/kartu Muzakki, Scan QR transaksi Amil, dan scan penerima Relawan.
- Nilai hasil decode selalu diteruskan ke fungsi validasi domain yang sudah ada. Pemeriksaan tenant, transaksi, status Pending/kedaluwarsa, pemilik kartu, OTP publik, batch penugasan, dan pencegahan distribusi ganda tetap menjadi otoritas alur prototype.
- File gambar tidak dikirim ke backend atau disimpan. `service-worker.js` memasukkan helper ke shell cache dan menaikkan versi cache agar modul baru tersedia saat offline.
- Tidak mengubah state machine, kalkulator, transaksi, shift, setoran, jurnal, alokasi, distribusi, role, maupun skema data. Keterbatasan: pembacaan gambar membutuhkan dukungan `BarcodeDetector`; input manual tetap disediakan untuk browser yang belum mendukungnya.

## Penguatan visual halaman Informasi SiZisNur — 1 Desember 2026

- Menambahkan banner SiZisNur pada hero halaman **Tentang platform & hubungi kami** menggunakan asset `assets/sizisnur-banner.avif`.
- Menambahkan box-logo Yayasan An-Nur dan Masjid An-Nur pada kartu kontak kelembagaan, logo SroftStudio pada kartu dukungan teknologi, serta brand SiZisNur pada kartu kanal resmi.
- Menambahkan tautan Instagram dan X SroftStudio melalui komponen `lp-social-links`. Kartu SiZisNur ditempatkan di bawah dua kartu kontak pertama dan dipusatkan agar komposisi seimbang.
- Memasukkan seluruh asset visual halaman informasi ke shell cache PWA dan menaikkan versi cache; tidak ada perubahan pada alur navigasi halaman, validasi formulir kontak, tiket `supportTickets`, autentikasi, transaksi, atau aturan bisnis ZIS.
- Memperluas tes `site-contact.test.cjs` untuk memeriksa asset, tautan sosial, dan struktur kartu informasi.

## Kartu Muzakki QR per Lembaga, pencarian konter, dan simulasi delivery — 1 Desember 2026

- Menambahkan pencarian Muzakki terdaftar pada Input Transaksi Konter berdasarkan nama, nomor HP, email, ID Muzakki/person, dan kode kartu, tetap dibatasi pada Lembaga aktif; pilihan lama antara memilih data terdaftar atau input data baru dipertahankan.
- Menambahkan pemindaian QR kartu melalui kamera dan input token manual pada konter serta Formulir Publik. Token kartu diverifikasi terhadap Lembaga penerbit; kartu dari Lembaga lain ditolak. Pemindaian di formulir publik tetap mengharuskan OTP.
- Menerbitkan kartu digital khusus tenant saat identitas baru benar-benar menjadi anggota melalui input konter, OTP Formulir Publik, atau proses gabung Lembaga dari akun mandiri. Pendaftaran akun global tidak membuat person/kartu/membership lebih awal.
- Menyediakan kartu QR untuk Admin Lembaga dan Muzakki mandiri, dengan unduhan PNG dan cetak/simpan PDF. Pendaftaran baru mencatat simulasi pesan WhatsApp dan email yang memuat pratinjau kartu/QR; tidak ada pengiriman eksternal.
- Menambahkan validasi unik nomor HP/email person per Lembaga, pencarian identitas/kode, notifikasi simulasi dan tampilan kartu pada alur role terkait. Kontak sama pada Lembaga berbeda tetap dimungkinkan dan menghasilkan kartu tenant terpisah.
- Memperbarui panduan in-app Admin, Muzakki, Operator, dan Amil, dokumentasi arsitektur, privasi, QA/UAT, keputusan stakeholder, dan tes regresi publik/registrasi.
- Tidak mengubah state machine transaksi Pending/Amil, kalkulasi, setoran, jurnal, alokasi, penyaluran, serta pemisahan akun global dan membership tenant. Fitur tetap evaluasi front-end `localStorage`; provider WhatsApp/email dan validasi keamanan server belum tersedia.


## Pengosongan workspace pada preset dataset — 30 November 2026

- Mengosongkan seed workspace pada **Dataset Masjid An-Nur/Default** dan **Dataset Multi-Lembaga**: tidak ada periode aktif/draf, transaksi, setoran, alokasi, penyaluran, jadwal, shift, batch, koreksi, jurnal, tautan publik, notifikasi, audit tenant, antrean sinkronisasi, laporan periode, tiket bantuan, maupun tantangan OTP contoh.
- Mempertahankan profil kedua lembaga sesuai preset, akun lembaga, akun Muzakki yang tersedia, data Muzakki, 129 record Mustahik sintetis, aturan/tarif, serta master wilayah RW/RT. Identitas `persons` yang terhubung dengan Muzakki/Mustahik tetap dipertahankan. Pengajuan Masjid Al-Falah contoh tidak lagi dimuat.
- Tidak mengubah alur maupun aturan bisnis pembentukan periode, transaksi, setoran, alokasi, penyaluran, verifikasi, persetujuan, atau hak akses. Pengguna membuat dan mengaktifkan periode melalui menu **Periode Zakat** sebelum memulai operasi.
- Menyesuaikan fixture tes agar modul operasional tetap diuji menggunakan periode dan record minimal yang dibuat khusus untuk tiap tes. Memperbarui dokumentasi pengaturan, UAT, README, dan cache service worker.

## Pemisahan halaman informasi, Kebijakan Privasi, dan navbar responsif — 29 November 2026

- Mempertahankan komposisi utama landing page dan CTA hijau yang sudah ada, lalu memindahkan bagian Tentang SiZisNur/Kolaborasi dan Contact & About Us ke halaman khusus **Tentang & Hubungi Kami**. Landing page tidak lagi menampilkan blok About/Contact yang panjang.
- Menempatkan akses ke halaman Tentang & Hubungi Kami serta halaman **Kebijakan Privasi** di footer; keduanya tidak dimasukkan ke navbar atas. Halaman Kebijakan Privasi menjelaskan penyimpanan `localStorage`, keterbatasan backend/sinkronisasi, pengiriman formulir kontak, serta status pengendali/prosesor yang belum ditetapkan untuk produksi.
- Memperbarui navbar landing mengikuti arah visual referensi: brand di kiri, empat navigasi utama di tengah, Portal Publik dan Masuk/Coba Demo di kanan, active nav state yang jelas, serta menu dropdown untuk layar mobile.
- Mempertahankan `js/site-contact.js` dan jalur tiket `supportTickets` yang sudah ada. Pemindahan halaman tidak mengubah validasi form, penyimpanan tiket, inbox root, maupun koleksi transaksi.
- Menambahkan `js/site-pages.js`, styling terisolasi, cache shell service worker baru, dokumentasi penempatan halaman, dan perluasan tes regresi halaman publik. Seluruh suite otomatis dijalankan setelah perubahan.

## Halaman Tentang/Kolaborasi, Kontak, dan tiket publik ke Admin SiZisNur — 29 November 2026

- Menambahkan bagian **Tentang/Kolaborasi** yang menjelaskan SiZisNur sebagai platform/prototype dalam pengembangan, SroftStudio sebagai Technology Partner, dan Yayasan Masjid An-Nur Villa Pesona Asri & Marbella 2 Batam sebagai stakeholder/mitra domain. Narasi tidak menyatakan badan hukum baru, kepemilikan hak cipta bersama, atau status Founder/Co-Founder yang belum disepakati.
- Menambahkan bagian **Contact & About Us** dengan jalur kontak terpisah untuk Yayasan Masjid An-Nur (operasional/kelembagaan), SroftStudio (pengembangan/teknis), dan kanal resmi SiZisNur. Nomor telepon yayasan dan kanal sosial SiZisNur yang belum diberikan/ditetapkan ditampilkan sebagai belum tersedia, bukan dibuatkan tautan atau akun rekaan.
- Menambahkan formulir kontak publik dengan validasi, persetujuan penggunaan data kontak, honeypot sederhana, dan peringatan agar pengunjung tidak mengirim OTP, password, NIK, data Muzakki/Mustahik, atau rekening. Pesan dibuat sebagai tiket `source: public_site` pada koleksi `supportTickets` yang sudah digunakan oleh konsol root.
- Memperbarui **Konsol Platform → Tiket Bantuan** agar root dapat membedakan tiket situs publik dari tiket tenant, melihat kontak pengirim, membuka tautan email, membalas dan mengatur status tiket publik tanpa mengubah alur tiket tenant.
- Menambahkan tes regresi formulir publik → inbox root → balasan root dan pemeriksaan bahwa transaksi keuangan tidak berubah. Cache service worker dinaikkan dan modul form ditambahkan ke shell PWA.
- **Batas prototype:** data form dan percakapan hanya tersimpan di `localStorage` browser yang sama. Form belum mengirim email/notifikasi, belum mengirim tiket lintas perangkat, serta belum memiliki API, proteksi spam/rate limit server, retensi terkelola, dan otorisasi root server-side. Backend dan integrasi email wajib disiapkan sebelum form dipakai sebagai kanal operasional publik.

## OTP akun, lupa password, dan halaman Akun & Keamanan — 28 November 2026

- Menambahkan satu alur simulasi OTP untuk registrasi Muzakki, pengajuan lembaga, login normal saat kontak belum diverifikasi, verifikasi/perubahan kontak, ubah password, dan pemulihan password. OTP harus berhasil pada kanal yang diwajibkan sebelum aksi dilanjutkan.
- Menerapkan kode enam digit melalui Web Crypto, masa berlaku 5 menit, maksimal 5 percobaan, maksimal 3 kirim ulang, dan cooldown 30 detik. Challenge mencatat tujuan, kanal, status, percobaan, serta waktu; kode dihapus setelah verifikasi, lockout, atau kedaluwarsa.
- Menambahkan **Akun & Keamanan** untuk Muzakki dan role lembaga, serta mengintegrasikannya ke Profil Akun Root. Menu ini menyediakan status verifikasi kontak, ubah email/HP setelah OTP, ubah password dengan password saat ini + OTP, dan akses lupa password.
- Menambahkan lupa password pada form Login Muzakki dan Login Panitia. Pemulihan Panitia mensyaratkan pemilihan role; root tetap dipisahkan dari Login Panitia. Reset password hanya dapat diselesaikan setelah OTP semua kanal terdaftar yang tersedia.
- Memastikan akun Panitia baru hasil menu Akun & Peran wajib melewati verifikasi kontak pada login normal pertama. Status verifikasi pengajuan lembaga diteruskan ke akun Admin awal setelah root menyetujuinya. Akses Demo Langsung tetap merupakan jalur UAT yang terpisah.
- Menyesuaikan profil Muzakki agar perubahan kontak hanya melalui Akun & Keamanan dan tetap menyinkronkan identitas login, akun, serta person membership yang sudah terkait; aturan pemilihan lembaga dan pembuatan membership tidak diubah.
- Memperbarui tes otomatis, skenario UAT, panduan login, QA, deployment dan matriks implementasi. Seluruh 22 suite test serta seluruh pemeriksaan sintaks JavaScript lulus pada 28 November 2026. Cache service worker dinaikkan.
- **Batas produksi:** kode OTP ditampilkan di browser dan data tersimpan di `localStorage`; tidak ada pengiriman provider, backend, rate limit server, anti-enumeration, atau batas sesi tepercaya. Ini simulasi alur, bukan mekanisme autentikasi produksi.

## Perubahan stakeholder — hapus insentif Amil dan lacak shift otomatis — 27 November 2026

- Menghapus menu/route, konfigurasi, aturan, dan panduan operasional insentif Amil dari aplikasi aktif. Properti aturan lama `monthlyIncentive` dan `method` juga dibersihkan dari penyimpanan V5 saat bootstrap dan dari cadangan saat impor. Data `schedule` lama dipertahankan hanya untuk kompatibilitas arsip; pembuatan jadwal manual tidak disediakan.
- Menggunakan kembali `shiftSessions` dan `shiftId` yang sudah terhubung pada pengesahan transaksi Amil serta serah-terima Bendahara. Tombol **Mulai Shift** tetap menjadi satu-satunya cara membuka shift.
- Menambahkan halaman pelacakan shift untuk Amil (data pribadi) dan Admin/Pengurus (semua shift tenant aktif), termasuk filter, sortir, detail transaksi, ringkasan tiap shift, dan ekspor CSV/XLSX.
- Menutup semua shift Amil yang terbuka pada logout, pergantian akun, navigasi keluar area akun, serta mencoba penutupan pada `pagehide`. Penutupan tab tetap best-effort karena project menggunakan `localStorage` tanpa backend.
- Menambahkan `tests/amil-shifts.test.cjs`; pengujian ekspor memeriksa struktur arsip XLSX/Office Open XML dan filter tanggal lokal lintas tengah malam WIB. Seluruh 22 suite dan seluruh pemeriksaan sintaks JavaScript aktif lulus. Cache service worker dinaikkan ke `sizisnur-shell-v5-20261127-amil-shift-tracking-no-incentive`.
- Catatan produksi: otorisasi server-side, transaksi lintas perangkat, serta penutupan shift yang dijamin tetap memerlukan backend.

## Penghapusan aman periode draf dan penyelarasan konfirmasi transaksi — 26 November 2026

- Menambahkan aksi **Hapus draf** pada halaman Periode Zakat hanya untuk periode berstatus `draf`; periode `aktif` dan `arsip` tidak menampilkan aksi tersebut dan tetap ditolak bila aksi dipanggil langsung.
- Penghapusan tersedia pada draf tanpa record terkait; draf yang masih terhubung ditandai **Terhubung data** dan aksi hapus tidak ditampilkan. Penghapusan memakai modal konfirmasi, pemeriksaan ulang status, dan pemeriksaan relasi `periodId` pada koleksi data agar transaksi, setoran, alokasi, distribusi, jadwal, shift, tautan publik, atau catatan lain tidak menjadi orphan. Penghapusan dicatat pada audit Lembaga.
- Menyatukan tombol pada form input Operator/Amil, Layanan Mandiri Muzakki, dan Formulir Publik menjadi **Konfirmasi Zakat**. Keterangan kecil di bawah tombol menjelaskan pemrosesan transaksi dan penerbitan QR, sekaligus menegaskan bahwa pembayaran baru lunas setelah disahkan Amil.
- Rumus kalkulasi, status awal `pending`, batas QR dua jam, proses verifikasi Amil, setoran Bendahara, dan renderer struk tidak diubah. Cache service worker diperbarui dan tes regresi ditambahkan.


## Tiket Bantuan lintas Lembaga dan percakapan dengan Admin SiZisNur — 25 November 2026

- Menghubungkan formulir Bantuan, Support & Feedback pada seluruh role Lembaga ke inbox **Tiket Bantuan** pada konsol Admin SiZisNur.
- Setiap tiket membawa ID Lembaga, pelapor, role, jenis laporan, prioritas, judul, uraian, kontak opsional, dan pesan awal. Root dapat mengidentifikasi Lembaga asal serta membalas langsung dalam percakapan.
- Menambahkan riwayat pesan dua arah, prioritas, dan status `baru`, `diproses`, `menunggu_tenant`, `menunggu_admin`, serta `selesai`. Balasan pengguna Lembaga membuka kembali tiket ke status `menunggu_admin`.
- Admin Lembaga dapat melihat dan membalas tiket dalam tenant-nya; role lain hanya melihat tiket yang mereka buat sendiri. Admin SiZisNur dapat melihat semua tiket lintas tenant.
- Tiket legacy yang belum memiliki `messages` tetap dibaca dari field `description`, sehingga struktur data lama tidak dibuang.
- Mencatat balasan root pada `platformAudit`, balasan tenant pada audit Lembaga dan antrean sinkronisasi lokal. Menambah tes alur tiket dan memperbarui dokumentasi serta cache service worker.
- Batasan: percakapan tetap tersimpan di `localStorage` browser. API backend, notifikasi, lampiran, SLA, penugasan, eskalasi keamanan, dan otorisasi server-side belum tersedia.


## Penyesuaian survei mustahik, wilayah tenant, dan draft modal — 24 November 2026

- Mengganti label dan field kolom Q dari **Jalur Mualaf** menjadi **Jalur Asnaf lain** dengan opsi Mualaf, Ibnu Sabil, Fisabilillah, Gharimin, Riqab, dan Amil. Percabangan kolom R mempertahankan posisi logika Q/P dari formula Mualaf yang terdokumentasi; pilihan Q tidak selalu menjadi status akhir karena kondisi P tetap menentukan hasil. Field Awal Mualaf hanya muncul untuk pilihan Mualaf.
- Menyelaraskan pilihan kolom H dengan Master Daerah/RW/RT tenant aktif: kosong bernilai 0, Non-[Daerah] tenant bernilai 50, dan [Daerah] dengan RT tenant bernilai 100. Referensi disimpan sebagai ID wilayah tenant, divalidasi lintas relasi, dan dimigrasikan dari nilai lama bila dapat dipetakan secara unik. Data domisili administratif tetap terpisah.
- Mengubah seluruh modal agar klik backdrop tidak menutup modal. Modal hanya ditutup melalui tombol X atau aksi batal/close yang eksplisit. Draft form disimpan otomatis pada setiap perubahan dan dipulihkan saat modal dibuka kembali; draft dihapus hanya setelah submit berhasil. Field password/file tidak disimpan ke draft.
- Memperbarui dokumentasi, matriks skor dan versi cache service worker. Baseline nominal/bobot alokasi tetap tidak diubah: project tidak menyediakan dasar alokasi untuk Ibnu Sabil, Fisabilillah, Gharimin, Riqab, dan Amil.
- Catatan sumber: berkas workbook `.xlsx` asli tidak disertakan di arsip project; pemeriksaan aturan mengikuti dokumentasi dan kode yang tersedia, bukan rekonsiliasi langsung terhadap workbook sumber.

## Kebijakan verifikasi transaksi 2 jam dan penghapusan build standalone — 23 November 2026

- Menetapkan satu masa berlaku untuk semua transaksi zakat `Pending`: maksimal 2 jam sejak waktu pembuatan atau sampai periode ditutup, mana yang lebih dahulu.
- Menyamakan pembuatan tenggat pada Layanan Mandiri Muzakki, input konter Operator/Amil, dan Formulir Publik; keterangan tenggat serta instruksi menunjukkan QR ke meja Amil ditampilkan pada form, notifikasi, ringkasan dan struk.
- Memastikan QR kedaluwarsa ditolak pada pemindaian dan pengesahan Amil, serta mengubah transaksi Pending kedaluwarsa menjadi `expired` ketika diperiksa.
- Memigrasikan tenggat Pending lama pada data lokal, reset/preset dan backup impor dari waktu pembuatan asli menjadi 2 jam. Status dan audit transaksi yang sudah diproses tidak diubah.
- Menghapus file HTML standalone dan skrip pembangunnya serta membersihkan dokumentasi distribusinya. Aplikasi web dan PWA tetap berjalan dari source project; mode `display: standalone` pada manifest tetap dipertahankan sebagai mode PWA.
- Memperbarui cache service worker, dokumentasi, UAT, dan tes otomatis.

## Pembaruan Evaluasi Prototype dan Manajemen Akun — 22 November 2026

- Sebelas keputusan pada **Evaluasi Prototype** ditampilkan sebagai kartu terpisah yang responsif, dengan nomor, judul, status, dan uraian yang mudah dipindai; isi dan urutan keputusan tidak diubah.
- Form **Akun & Peran** mewajibkan nama, email, nomor HP, role, dan password awal. Email dinormalisasi, nomor HP Indonesia dinormalisasi agar format `08...` dan `+62...` dianggap sama.
- Email atau nomor HP yang sama ditolak bila akan digunakan lagi pada role yang sama dalam Lembaga yang sama. Kontak yang sama diperbolehkan pada role berbeda; Login Panitia meminta pilihan role supaya akun tidak tertukar.
- Nama lengkap bukan kunci unik. Jika nama yang sama dipakai orang berbeda (kontak berbeda), form meminta Nama panggilan / penanda yang unik; penanda ditampilkan pada daftar akun, akses demo, dan penugasan petugas.
- Akun Admin awal yang dibuat melalui pendaftaran/pembuatan lembaga juga memerlukan nomor HP. Registrasi dan pembaruan profil Muzakki turut menyimpan nomor HP pada identitas login, sehingga email maupun HP dapat dipakai sebagai pengenal. Status verifikasi email dan HP disimpan secara terpisah; perubahan kontak mengembalikan statusnya menjadi belum diverifikasi. Data HP pada akun demo adalah nomor sintetis.
- Catatan pada tanggal revisi tersebut: OTP email/HP belum tersedia saat itu. Sejak 28 November 2026, flow OTP simulasi sudah ditambahkan; kode tetap hanya tampil di browser dan verifikasi provider sungguhan tetap memerlukan backend/email/WhatsApp/SMS. Jangan anggap field wajib atau OTP lokal sebagai bukti kepemilikan kontak produksi.
- Pengujian otomatis diperluas untuk duplikasi email/HP, normalisasi nomor, nama sama, role berbeda dengan kontak sama, login role terpilih, dan jumlah 11 kartu evaluasi.

## 20 November 2026 — Input rincian pembayaran adaptif per jenis zakat

- Memperbaiki visibilitas atribut `hidden` pada pembungkus field rincian transaksi. Sebelumnya gaya `.field { display:flex }` membuat browser tetap menampilkan kolom yang sudah ditandai tersembunyi; akibatnya seluruh kolom Maal, Profesi, Haul, dan Kafarat ikut tampak pada baris Fitrah.
- Menyelaraskan input per kategori pada modul transaksi bersama yang dipakai Operator/Amil, Layanan Mandiri Muzakki, dan Formulir Publik: Fitrah menampilkan media dan jumlah jiwa; Maal menampilkan harta bersih dan haul; Profesi menampilkan penghasilan serta periodenya; Fidyah menampilkan hari; Kafarat menampilkan kasus, jenis, dan tahapan relevan; Infak/Sedekah hanya menampilkan nominal.
- Menyembunyikan pilihan media pada kategori selain Fitrah karena kategori tersebut memakai Uang dalam aturan prototype. Field yang tidak relevan dinonaktifkan dan tidak ikut validasi/kirim FormData; field harta/penghasilan diwajibkan hanya untuk Maal/Profesi.
- Mengubah label dasar nilai menjadi spesifik: harta bersih untuk Maal dan penghasilan pada periode terpilih untuk Profesi. Pilihan pemisahan kelebihan direset ketika jenis pada baris diganti.
- Menormalkan data rincian agar nilai harta/periode/haul/parameter Kafarat yang tidak relevan tidak terbawa ke detail transaksi. Rumus estimasi, pemisahan uang/beras, konfirmasi kelebihan, status Pending, QR, dan renderer struk tetap memakai modul bersama yang sama.
- Memperbarui tes adaptivitas, panduan transaksi, build standalone, dan cache service worker.

## 17 November 2026 — Penyelarasan status transaksi

- Menghapus value **Tercatat** dari filter status grafik dashboard. Filter yang tetap tersedia adalah **Terverifikasi** dan **Tersalurkan**.
- Menyelaraskan alur status transaksi dengan workflow V5: `Pending` → `Paid` (disahkan Amil) → `Disetor` → `Terverifikasi` setelah rekonsiliasi Bendahara. Status terminal seperti `batal`, `expired`, dan `ditolak` tetap dipertahankan.
- Data lama yang masih menyimpan status transaksi `tercatat` dimigrasikan ke `pending`, lalu mengikuti masa berlaku QR 24 jam yang sudah digunakan workflow V5; record tetap disimpan dan QR lama tidak diaktifkan kembali.
- Backup lama juga dinormalisasi ketika diimpor agar value status yang sudah tidak digunakan tidak masuk kembali ke sistem.
- Memperbarui dokumentasi, pengujian migrasi/status grafik, dan build HTML standalone. Cache service worker dinaikkan agar browser mengambil kode terbaru.

## 15 November 2026 — Perbaikan ukuran halaman dan pratinjau thermal 80 mm di Edge

- Memindahkan stylesheet thermal dan aturan `@page` ke dalam `<head>` jendela cetak khusus; sebelumnya aturan ukuran halaman disisipkan dari fragmen body dan berpotensi diabaikan browser.
- Mengganti deklarasi ukuran halaman yang sebelumnya tidak valid (`80mm auto`) menjadi `size: auto` di `@page`; media roll 80 mm dipilih dari driver printer. Nilai tunggal `80mm` tidak digunakan karena CSS mendefinisikannya sebagai halaman persegi.
- Membuat jendela pratinjau thermal selebar 460 px, memusatkan konten roll 74 mm, dan menambahkan tombol Cetak struk yang tidak ikut tercetak.
- Menyesuaikan ukuran huruf metadata/rincian/total agar lebih terbaca serta mengatur QR menjadi 28 mm.
- Cetak thermal tidak lagi melewati stylesheet umum `printWindow` yang menetapkan halaman otomatis/A4; jalur PDF biasa tetap menggunakan renderer dan layout dokumen normal.
- Memperbarui tes struk untuk memeriksa aturan halaman di `<head>`, pratinjau roll, toolbar layar yang tersembunyi saat cetak, QR, rincian multi-jenis, dan kompatibilitas PDF.
- Catatan penggunaan: di Microsoft Edge pilih printer thermal dan paper size 80 mm/80 mm roll, skala 100% atau Actual size, serta matikan header/footer. Dukungan ukuran media tetap bergantung pada driver printer.

## 15 November 2026 — Perapian Struk Thermal 80 mm Bergaya POS

- Mengganti tampilan cetak thermal yang sebelumnya memakai kartu struk digital dengan layout satu kolom bergaya POS: tipografi monospace, header rata tengah, metadata label/nilai sejajar, rincian kategori/media ringkas, dan total uang/beras rata kanan.
- Menambahkan pemisah ASCII, jarak vertikal yang lebih rapat, QR Code 30 mm, token QR yang dapat dibaca manual, serta footer simulasi yang lebih ringkas.
- Mempertahankan seluruh data transaksi dan aturan status yang sama dengan struk digital: nomor/ID, tanggal, Muzakki, sumber, status, batas QR, rincian multi-jenis/multi-media, dasar harta, total uang/beras, dan penonaktifan QR untuk transaksi batal/kedaluwarsa/ditolak.
- Format Cetak / Simpan PDF dan pratinjau digital tidak diubah. Thermal tetap menggunakan dialog cetak browser dengan CSS 80 mm; ini bergaya POS/ESC-POS, bukan pengiriman perintah ESC/POS mentah ke printer.
- Memperbarui `tests/receipt-printing.test.cjs` untuk menguji layout monospace, alignment metadata, separator ASCII, ukuran QR, rincian transaksi campuran, total, token dan disclaimer.

## 15 November 2026 — Penyatuan Modul Input Transaksi (Operator/Amil, Muzakki, dan Formulir Publik)

- Menyatukan pembangun form, parser rincian, kalkulasi, validasi, dialog konfirmasi kelebihan, model `lines`, dan renderer struk untuk ketiga kanal input: konter Operator/Amil, Layanan Mandiri Muzakki, dan Formulir Publik.
- Mendukung maksimal 12 rincian dalam satu transaksi/nomor/QR. Setiap baris memilih kategori dan media sendiri; Fitrah mendukung uang atau beras, sedangkan Maal, Profesi, Fidyah, Kafarat, dan Infak/Sedekah menggunakan uang pada aturan prototype saat ini. Kombinasi Fitrah uang + Fitrah beras + kategori lain dapat dibuat dalam satu transaksi.
- Menyamakan pemilihan domisili pada input Operator/Amil dan Formulir Publik: Warga daerah harus memilih RW lalu RT dari Master Wilayah Lembaga; Non-daerah tidak menyimpan RW/RT Lembaga.
- Menyamakan konfirmasi kelebihan pembayaran pada semua kanal. Jika pemisahan kelebihan belum dicentang dan baris Fitrah/Maal/Profesi melebihi estimasi, dialog yang sama meminta keputusan sebelum transaksi disimpan.
- Memformat input Rupiah dengan titik ribuan (contoh `1.250.000`) dan beras memakai koma desimal (contoh `2,5 kg`). Nilai harta Maal/Profesi juga menggunakan formatter Rupiah.
- Menyamakan pratinjau dan struk cetak/PDF, PNG, serta thermal agar mencantumkan semua rincian jenis/media, kuantitas/satuan, dasar harta bila relevan, dan total uang/beras.
- Memperbarui panduan `docs/INPUT_TRANSAKSI_TERPADU.md`, README, dokumentasi Portal Publik, dan versi cache service worker.
- Memperluas pengujian untuk transaksi campuran Fitrah uang/beras, Maal dan Fidyah dalam satu nomor, pemisah ribuan Rupiah, domisili Master Wilayah, konfirmasi kelebihan, serta penggunaan renderer struk bersama.
- Batas: fitur tetap simulasi browser/localStorage; backend, validasi server, idempotensi atomik, OTP provider, serta sinkronisasi lintas perangkat diperlukan sebelum produksi.

## 15 November 2026 — Modul Input Transaksi Terpadu Multi-Jenis dan Multi-Media

- Menyatukan form input konter Operator/Amil, rencana transaksi akun Muzakki, dan formulir publik melalui satu kalkulator transaksi bersama.
- Satu transaksi kini dapat memuat beberapa baris jenis zakat/donasi dan media pembayaran secara bersamaan, termasuk Fitrah uang + Fitrah beras + Fidyah/Maal/Profesi/Infak dalam satu nomor transaksi, satu QR, dan satu struk; dibatasi maksimal 12 baris.
- Menghitung kewajiban dan pembayaran uang/beras secara terpisah, menjumlahkan jiwa Fitrah lintas media, menampilkan kuantitas/satuan pada rincian, serta menyegarkan nominal otomatis saat kategori atau media berubah.
- Menyamakan konfirmasi kelebihan pembayaran pada tiga kanal. Pengguna dapat mempertahankan kategori, memisahkan kelebihan menjadi Infak/Sedekah bila memenuhi aturan split, atau kembali mengedit.
- Menyamakan struk digital/cetak/PNG untuk semua kanal; satu QR mengacu pada seluruh rincian transaksi.
- Menegakkan domisili Warga daerah dengan pilihan RW dan RT dari Master Wilayah Lembaga; pilihan RT difilter oleh RW aktif. Non-daerah tidak diwajibkan mengisi RW/RT.
- Menampilkan nominal uang dengan titik pemisah ribuan sejak nilai awal maupun saat diketik; input kilogram tetap menggunakan koma desimal. Istilah teknis internal `tenant` tetap dipertahankan pada struktur data, tetapi label antarmuka menggunakan **Lembaga**.
- Menambahkan pengujian multi-baris, media campuran, modal Operator bersama, format Rupiah, filter RW/RT, Non-daerah, konfirmasi kelebihan, dan struk publik bersama.
- Batas: data tetap lokal pada prototype; backend, sinkronisasi lintas perangkat, dan otorisasi produksi belum tersedia.
- Dokumentasi: `docs/TRANSAKSI_TERPADU_MULTI_JENIS.md`.

## 15 November 2026 — Bukti transaksi periode aktif dan pembatalan rencana oleh Muzakki

- Mengaktifkan tombol **Lihat bukti / QR** pada kolom Bukti di tabel transaksi periode berjalan pada Dashboard Zakat Saya. Tombol membuka kembali struk transaksi yang sama dengan layar setelah pembuatan rencana, termasuk QR serta opsi unduh PNG, cetak/simpan PDF, dan cetak thermal.
- Akses bukti tetap dibatasi pada transaksi pribadi yang terkait akun atau membership Muzakki.
- Menambahkan opsi **Batalkan** untuk transaksi mandiri berstatus `pending` selama belum diverifikasi/dikonfirmasi Amil, belum berstatus `paid`, belum ditugaskan ke petugas, belum memiliki shift, dan belum tertaut berita acara setoran.
- Pembatalan meminta alasan dan konfirmasi eksplisit. Sistem mengubah status menjadi `batal` tanpa menghapus record, menyimpan waktu/pelaku/alasan, mencatat audit, serta menambahkan event sinkronisasi lokal.
- Transaksi batal/kedaluwarsa tetap terlihat pada bagian **Transaksi tidak aktif periode ini**, tidak dihitung sebagai penerimaan, dan QR ditandai tidak aktif. Struk transaksi batal/kedaluwarsa menampilkan catatan status tanpa memperlihatkan token QR yang sudah tidak berlaku.
- Transaksi `paid`, `disetor`, `kas_diterima`, `terverifikasi`, transaksi konter, dan transaksi yang sudah masuk shift/berita acara tidak dapat dibatalkan oleh Muzakki.
- Memperluas `tests/muzakki-dashboard.test.cjs` untuk memeriksa akses bukti saat ini, pemulihan QR, pembatalan dengan alasan dan jejak audit, penyimpanan record batal, serta penolakan pembatalan bagi transaksi yang sudah diproses.
- Seluruh suite tes otomatis dan pemeriksaan sintaks JavaScript lulus; HTML standalone dibangun ulang.

## 15 November 2026 — Pemisahan Registrasi Akun dan Keanggotaan Lembaga Muzakki

- Form pendaftaran mandiri Muzakki kini hanya meminta nama lengkap, nomor HP, email, dan alamat lengkap; tidak ada pilihan lembaga atau isian domisili RW/RT pada tahap ini.
- Registrasi membuat akun pribadi tanpa `tenantId`, data person, kartu Muzakki, atau membership lembaga.
- Setelah login, Muzakki memilih lembaga aktif melalui menu Layanan Mandiri. Status domisili, RW/RT, alamat untuk lembaga, dan persetujuan penggunaan data diminta pada tahap penghubungan.
- Data person, kartu Muzakki, dan `muzakkiMemberships` baru dibuat setelah lembaga dipilih. Pencocokan nomor HP/email tidak otomatis mengklaim data walk-in yang belum diverifikasi.
- Menambahkan `tests/muzakki-registration.test.cjs` untuk menguji pemisahan tahap registrasi dan penghubungan lembaga.

## Navigasi akun Muzakki: pemisahan halaman mandiri dan rencana bayar (15 November 2026)

- Menu **Dashboard Zakat Saya** dipertahankan sebagai halaman ringkasan pribadi, termasuk status zakat periode aktif, rincian zakat, transaksi periode berjalan, dan riwayat sebelumnya. Panel dropdown layanan mandiri dihapus dari halaman dashboard.
- Konten **Profil, Keluarga, dan Kalkulator Zakat** dipindahkan ke halaman/menu **Layanan Mandiri** tersendiri. Pada halaman ini Muzakki mengelola daftar lembaga yang terhubung, profil dan wilayah alamat pada lembaga aktif, data keluarga tanggungan, serta kalkulator zakat.
- Ditambahkan halaman/menu **Rencana Bayar Zakat**. Halaman ini menunjukkan lembaga dan periode aktif, status rencana/transaksi, langkah pembayaran, serta tombol untuk membuka formulir perencanaan transaksi yang sudah ada. Pembuatan QR, status Pending, validasi akun/keanggotaan/periode, dan pemeriksaan Amil tetap memakai alur transaksi lama.
- Untuk akun yang belum terhubung ke lembaga, halaman Layanan Mandiri mengarahkan Muzakki memilih lembaga; halaman Rencana Bayar menjelaskan bahwa keanggotaan dan periode aktif diperlukan sebelum membuat rencana.
- Navigasi sidebar untuk role Muzakki menggunakan kelompok **Menu Akun Muzakki** dan hanya menampilkan halaman yang sesuai; kedua halaman baru dibatasi pada role Muzakki.
- Uji regresi khusus memastikan menu baru muncul untuk Muzakki, dropdown tidak lagi ada di Dashboard, formulir layanan tersedia di halaman terpisah, rencana bayar membuka alur QR yang sama, dan role selain Muzakki tidak memperoleh akses.

## Perbaikan cetak thermal 80 mm (15 November 2026)

- Memulihkan helper `makeReceiptPrint` yang tertinggal setelah penyatuan renderer bukti transaksi. Tombol Cetak thermal 80 mm sebelumnya masih memanggil nama fungsi lama yang sudah tidak didefinisikan sehingga memunculkan `makeReceiptPrint is not defined`.
- Cetak thermal sekarang menggunakan HTML struk bersama yang juga dipakai oleh Cetak / Simpan PDF, dengan layout kertas 80 mm, area konten 74 mm, QR, seluruh rincian multi-jenis/multi-media, total uang dan beras, serta label simulasi.
- Layout PDF biasa tidak berubah dan tetap menggunakan ukuran halaman normal browser.
- Menambahkan pengujian regresi untuk aksi thermal dan PDF menggunakan transaksi gabungan Fitrah uang, Fitrah beras, dan Fidyah.
- Menaikkan versi cache service worker agar browser mengambil modul revisi terbaru setelah pembaruan.

## 14 November 2026 — Penyelarasan Istilah Antarmuka

- Mengganti istilah antarmuka dan dokumentasi dari “tenant” menjadi “Lembaga” agar lebih akrab bagi pengurus masjid, UPZ, dan komunitas.
- Menyelaraskan label pada konsol Admin SiZisNur, workspace lembaga, pendaftaran, Portal Publik, verifikasi QR, petunjuk penggunaan, dan pesan validasi.
- Mempertahankan nama teknis internal seperti `tenantId`, `db.tenants`, dan identitas QR agar kompatibel dengan struktur data dan integrasi prototype yang sudah ada.

## 14 November 2026 — Portal Publik Multi-Lembaga dan Scan QR Publik

- Mengganti portal khusus Masjid An-Nur menjadi direktori seluruh lembaga aktif yang diizinkan tampil pada portal publik.
- Menambahkan ringkasan transparansi agregat global dan per lembaga: penghimpunan uang/beras, transaksi yang disahkan, rincian kategori agregat, serta realisasi penyaluran.
- Membatasi portal agar tidak menampilkan nama Muzakki, Mustahik, kontak, alamat rumah, akun, petugas, atau nominal transaksi perorangan.
- Menambahkan kontrol `publicPortalEnabled` pada detail lembaga di konsol Admin SiZisNur; lembaga aktif baru tampil secara default, sedangkan lembaga ditangguhkan atau disembunyikan tidak ditampilkan.
- Menambahkan verifikasi QR lintas lembaga berdasarkan kecocokan `tenantId + transactionId + serial`, dukungan input manual, dan penanganan serial ambigu.
- Menambahkan status publik: valid setelah disahkan Amil, belum tervalidasi bila masih Pending/tercatat, dan tidak valid bila dibatalkan/ditolak/kedaluwarsa.
- Menambahkan scan QR kamera menggunakan `getUserMedia` dan `BarcodeDetector`; input manual tetap tersedia sebagai fallback untuk browser/perangkat yang belum mendukung API pemindai.
- Menambahkan dokumentasi `PORTAL_PUBLIK_TRANSPARANSI_DAN_QR.md`, checklist QA, dan `tests/public-portal.test.cjs`.
- Seluruh suite test otomatis lulus; pemeriksaan visual Chromium headless tidak dapat diselesaikan di lingkungan build ini.
- Batas: data tetap lokal browser; portal belum menjadi API publik cloud dan pemindaian kamera memerlukan HTTPS/localhost serta dukungan browser.

## 14 November 2026 — Admin SiZisNur (root/platform)

- Menambahkan aktor **Admin SiZisNur** dengan akun demo `root@sizisnur.demo`, terpisah dari koleksi akun pengguna lembaga.
- Menambahkan konsol root untuk ringkasan platform, lembaga terdaftar, pengajuan lembaga, akun lembaga, pengaturan sistem, audit platform, dan profil root.
- Menambahkan tindakan buat lembaga + Admin awal, ubah metadata, aktifkan/tangguhkan lembaga, tinjau pengajuan, dan aktifkan/nonaktifkan akun lembaga.
- Menambahkan pengaturan nama platform, email dukungan, buka/tutup pendaftaran lembaga, status default lembaga, pengumuman, dan mode pemeliharaan.
- Menutup jalur verifikasi lembaga publik lama; pengajuan baru masuk ke daftar tinjauan root.
- Memblokir workspace lembaga yang ditangguhkan atau saat mode pemeliharaan aktif.
- Menambahkan test integrasi untuk pemisahan akun root, pembuatan lembaga, audit, dan pembatasan akses.
- Batas: autentikasi root, RBAC, audit immutable, dan isolasi lembaga masih perlu ditegakkan pada backend sebelum produksi.

## 14 November 2026 — Pengaturan Prototype dan perapian dataset bawaan

- Menambahkan tab **Pengaturan Prototype** khusus Admin SiZisNur pada konsol root.
- Menyediakan ekspor cadangan JSON lengkap, impor dengan validasi schema V5 dan konfirmasi, reset ke seed terbaru, hapus semua data simulasi, pemeriksaan integritas relasi dasar, pengaturan tema, dan keluar dari sesi root.
- Reset/hapus data memerlukan frasa konfirmasi; penghapusan total mempertahankan satu akun Admin SiZisNur dan pengaturan platform default agar konsol dapat digunakan kembali.
- Import menormalkan koleksi opsional, memastikan akun root aktif dan tetap berada pada `platformAdmins`, serta tidak mengizinkan root masuk ke koleksi `users` lembaga.
- Kegagalan penyimpanan lokal memicu rollback objek database sebelumnya, bukan membiarkannya dalam kondisi setengah terganti.
- Merapikan label akun pendataan dan dataset akun contoh non-Mustahik. Array `mustahiks` tidak diubah; mutasi startup yang menghapus kolom RT Mustahik juga sudah dihilangkan.
- Reset mengembalikan seed Mustahik yang ada pada project; hapus semua data mengosongkan Mustahik dan impor mengikuti file cadangan.
- Menambahkan `docs/PENGATURAN_PROTOTYPE.md` serta `tests/prototype-settings.test.cjs` untuk menguji ekspor/impor, reset, hapus data, akses root, dan baseline dataset Mustahik.
- Menambahkan styling responsif halaman pengaturan dan memperbarui cache service worker.

## 14 November 2026 — Perbaikan freeze pada Pengaturan Prototype

- Menghapus `MutationObserver` yang mengawasi seluruh subtree `#app` dan mengganti `innerHTML` dari callback-nya; pola ini dapat memicu siklus mutasi/render berulang pada browser.
- Mendaftarkan **Pengaturan Prototype** sebagai tab native pada konsol Admin SiZisNur dan merender konten langsung melalui `rootContent()`.
- Menghilangkan dekorasi DOM dan observer tambahan dari modul pengaturan agar navigasi masuk/keluar tab tidak menginisiasi render ulang tak berujung.
- Mengoptimalkan informasi ukuran data dengan membaca panjang JSON yang sudah tersimpan, bukan menserialisasi ulang seluruh database pada setiap render halaman.
- Memperbarui nama cache service worker agar deployment menggunakan berkas aplikasi terbaru.
- Menambahkan pengujian navigasi tab root langsung serta pemeriksaan statis agar observer rekursif tidak kembali.
- Seluruh 13 suite pengujian otomatis lulus. Chromium headless dicoba, tetapi proses browser pada lingkungan build tidak menyelesaikan `--dump-dom`; karena itu pengujian visual browser tidak diklaim berhasil.

## 13 November 2026 — Dashboard pribadi Muzakki dan pemisahan dashboard panitia

- Menghapus akses role Muzakki ke dashboard agregat panitia. Dashboard ringkasan penerimaan, grafik kategori, Status Distribusi, transaksi terbaru, dan angka agregat hanya tersedia bagi anggota panitia zakat.
- Mengganti halaman awal Muzakki menjadi **Dashboard Zakat Saya** yang menampilkan status zakat periode aktif, total uang dan beras pribadi yang tercatat, jiwa/unit pada transaksi, rincian jenis zakat, dan status verifikasi Bendahara.
- Menambahkan riwayat transaksi pribadi lintas periode dan lembaga yang memang terhubung dengan membership akun tersebut. Transaksi dicocokkan lewat `accountId` atau pasangan `tenantId + personId`, bukan dengan seluruh transaksi lembaga.
- Menegaskan status personal: `Paid` berarti disahkan Amil; status Terverifikasi hanya ditampilkan bila transaksi tercantum pada berita acara setoran yang sudah berstatus `terverifikasi` setelah rekonsiliasi Bendahara.
- Memindahkan pengelolaan lembaga, profil, keluarga tanggungan, dan kalkulator ke bagian Layanan Mandiri yang dapat dibuka saat diperlukan agar fokus utama halaman adalah status zakat pribadi.
- Memperketat pembukaan/unduhan struk untuk role Muzakki agar hanya transaksi yang terhubung dengan akun atau membership pribadinya yang dapat diakses, termasuk riwayat lembaga lain yang terhubung.
- Mengarahkan sesi Muzakki yang masih menunjuk ke halaman dashboard lama ke Dashboard Zakat Saya.
- Menambahkan `tests/muzakki-dashboard.test.cjs` untuk pemeriksaan isolasi data, status berdasarkan berita acara, riwayat lintas periode, dan pemisahan akses role.

## 13 November 2026 — Dashboard penghimpunan, rekonsiliasi, dan penyaluran

- Mengembalikan ringkasan dashboard: total uang dan beras tercatat, total Muzakki aktif terdaftar, serta total jiwa dari Muzakki beserta tanggungan dalam transaksi.
- Mengganti metrik verifikasi Amil pada kartu dashboard dengan zakat tersalurkan yang menampilkan uang dan beras secara terpisah.
- Memulihkan panel Status Distribusi dan mempertahankan Transaksi Terbaru.
- Mengubah grafik kategori agar enam kategori ZIS selalu ditampilkan, dengan filter media Uang/Beras dan filter status Terverifikasi/Tersalurkan.
- Menegaskan perbedaan status: Paid adalah pembayaran yang disahkan Amil; Terverifikasi hanya berasal dari berita acara setoran yang statusnya Terverifikasi setelah pencocokan kas fisik dan rekening/logistik oleh Bendahara.
- Grafik Tersalurkan hanya memetakan kategori bila rincian kategori lengkap dan cocok dengan total uang/beras distribusi. Distribusi lama atau rincian tidak lengkap masuk ke label Belum dipetakan; tidak ada pembagian berdasarkan asumsi.
- Mengganti alur dashboard generik menjadi langkah kerja sesuai role aktif: Admin, Muzakki, Operator, Amil, Bendahara, Relawan, atau Pengurus.
- Menambahkan `tests/dashboard-analytics.test.cjs` untuk memeriksa sumber grafik, ringkasan, distribusi belum dipetakan, dan alur per role.

## 13 November 2026 — Perapian status Dashboard

- Mengelompokkan status role, koneksi, mode penyimpanan/sinkronisasi, dan jumlah antrean lokal pada panel khusus di sisi kanan kartu hero Dashboard.
- Memisahkan label Online/Offline dari keterangan mode lokal/server agar informasi tidak saling menempel atau bertumpuk.
- Menampilkan indikator koneksi visual dengan pembaruan status real-time saat browser menerima event online/offline.
- Menghitung antrean untuk lembaga yang sedang aktif dan memperbarui angka setelah event sinkronisasi ditambahkan atau diakui server.
- Menambahkan tata letak responsif untuk desktop, tablet, dan ponsel serta status aksesibel melalui `aria-live`.
- Menambahkan `tests/dashboard-status.test.cjs`; seluruh suite pengujian lulus dan HTML standalone dibangun ulang.

## 13 November 2026 — Paginasi data 10 baris per halaman

- Menambahkan paginasi terpusat pada seluruh tabel yang memakai helper `table()` / `A.table()`.
- Daftar dengan lebih dari 10 data ditampilkan 10 baris per halaman, lengkap dengan rentang data, jumlah total, nomor halaman, serta tombol Sebelumnya dan Selanjutnya.
- Tabel dengan 10 data atau kurang tetap ditampilkan utuh tanpa kontrol paginasi.
- Kontrol halaman memperbarui tabel yang dipilih saja dan mengikuti Light/Dark Mode serta tampilan mobile.
- Paginasi berlaku juga untuk tabel dalam modal, hasil pencarian dan filter, termasuk daftar lembaga yang terhubung pada akun Muzakki. Data sumber dan ekspor CSV/XLSX tetap menggunakan seluruh record.
- Riwayat audit tidak lagi dibatasi 100 atau 150 record sebelum ditampilkan.
- Cetak/PDF laporan dibangun dari seluruh hasil filter aktif, bukan hanya baris yang sedang terlihat di halaman tabel.
- Menambahkan `docs/PAGINASI_DATA.md` dan `tests/pagination.test.cjs`, serta memperbarui cache service worker.

## 13 November 2026 — Penyelarasan UI global Light/Dark Mode

- Memperluas perbaikan dari alert ke komponen UI lain yang sebelumnya masih memakai warna tetap Light Mode.
- Menyesuaikan badge status, label dan kontrol formulir, placeholder, tombol berbahaya, indikator progres, serta panel pemindaian QR Amil dan Relawan.
- Memisahkan token warna aksen untuk teks dari warna tombol/latar sehingga tautan, tab aktif, dan aksen panduan tetap terbaca pada latar gelap.
- Memperbaiki ilustrasi contoh menu dan panel hasil yang diharapkan pada seluruh panduan role.
- Mempertahankan preview struk sebagai dokumen putih untuk cetak dan mempertahankan landing page sesuai desain yang telah disetujui.
- Menambahkan `docs/TEMA_DARK_MODE.md` dan `tests/dark-ui-theme.test.cjs`.
- Memperbarui cache service worker agar stylesheet baru dimuat sesudah deployment.

## 13 November 2026 — Penyesuaian alert untuk dark mode seluruh halaman

- Menyatukan palet alert semantik untuk pesan umum, peringatan, kesalahan, keberhasilan, informasi, dan catatan netral melalui token warna global.
- Menetapkan warna teks eksplisit pada setiap alert agar tidak mewarisi teks putih dari `body.dark` saat latarnya tetap berwarna terang.
- Menyediakan pasangan latar, teks, dan border yang sesuai untuk light mode maupun dark mode. Perubahan berlaku pada halaman dashboard, form, modal, panduan role, laporan, halaman prototype, dan komponen alert lain yang memakai class `.alert`.
- Menyamakan toast/notifikasi sementara agar varian success, info, warning, dan error tetap memiliki kontras yang jelas pada kedua tema.
- Memperbarui nama cache service worker supaya browser mengambil stylesheet terbaru setelah deployment.
- Menambahkan pemeriksaan otomatis kontras warna minimum WCAG AA untuk pasangan warna teks/latar alert dan toast.

## 13 November 2026 — Panduan penggunaan rinci untuk tujuh role

- Memperluas panduan Admin, Muzakki, Operator, Amil, Bendahara, Relawan, dan Pengurus mengikuti pola tutorial langkah demi langkah dari referensi SILAM.
- Mempertahankan diagram alur dan formulir bantuan/feedback yang sudah ada.
- Menambahkan checklist persiapan, 61 tutorial menu, 311 langkah bernomor, 61 ilustrasi pengenal tampilan, hasil yang diharapkan, peringatan, FAQ, serta navigasi cepat ke setiap menu.
- Menyelaraskan panduan dengan menu dan kewenangan yang benar-benar tersedia pada prototype, termasuk penjelasan batas role dan fitur simulasi.
- Menambahkan `docs/PANDUAN_PENGGUNAAN_DETAIL_ROLE.md` dan tes otomatis `tests/role-guides.test.cjs`.
- Tidak mengubah visual landing page yang sudah disetujui.

## 13 November 2026 — Penyesuaian copywriting landing page

- Mengembalikan komposisi visual landing page yang digunakan pada V3: navigasi, hero dengan ilustrasi dashboard, floating labels, strip ringkasan, tiga kartu manfaat, enam kartu fitur, diagram alur, visual tujuh aktor, ilustrasi multi-lembaga, CTA dan footer.
- Memperbarui copywriting agar berfokus pada layanan mandiri Muzakki, QR transaksi dan verifikasi Amil, rekonsiliasi Bendahara, distribusi per batch, laporan, dan pemisahan tugas tujuh aktor.
- Tidak mengubah stylesheet atau sistem desain visual landing page.
- Memperbarui title dan meta description halaman.

## 13 November 2026 — Revisi Actor 7 Peran (lapisan V5)

Pembaruan dilakukan dengan mempertahankan acuan workbook 1447H/2026M dan data mustahik sintetis.

### Actor dan transaksi

- Mengganti matriks role menjadi Admin, Muzakki, Operator, Amil, Bendahara, Relawan dan Pengurus.
- Menambahkan self-service Muzakki dengan keanggotaan multi-lembaga, data keluarga, kalkulator, riwayat dan satu transaksi aktif per lembaga/periode. Pemeriksaan juga mempertimbangkan identitas orang pada transaksi Walk-in yang belum tertaut akun.
- Menambahkan transaksi Pending untuk jalur mandiri dan Walk-in, QR lembaga-bound dan masa berlaku 24 jam atau sampai periode ditutup.
- Memisahkan fungsi Operator dari penerimaan uang dan verifikasi. Amil dapat memakai fungsi input konter, tetapi Operator tidak dapat memakai fungsi Amil.
- Menambahkan shift Amil, pemindaian QR, ringkasan akad, validasi pembayaran dan bukti penerimaan zakat.

### Kas, koreksi dan distribusi

- Menambahkan berita acara serah terima setelah shift ditutup dan rekonsiliasi dua tahap untuk uang/beras fisik serta rekening/logistik.
- Menambahkan koreksi terkendali yang tidak menimpa transaksi asal, keputusan Bendahara dan jurnal penyesuaian uang/beras.
- Menambahkan jurnal IDR/kg, neraca ringkas, perubahan dana, alokasi fleksibel sebagai draf, persetujuan Pengurus dan distribusi per batch.
- Menambahkan tampilan Relawan mobile-first dengan QR/kode, pembatasan batch tugas dan pencegahan distribusi ganda.
- Memperluas akses baca Pengurus ke transaksi, serah terima, jurnal, koreksi dan audit. Pengurus tetap tidak mengubah data operasional.

### Pengalaman, laporan dan kesiapan rilis

- Memperbarui landing page agar berfokus pada fitur, alur fast-track dan tujuh peran.
- Menambahkan label Daerah dan RT bersyarat, notifikasi lokal, panduan role dengan diagram, panduan akad Amil serta support/feedback.
- Menambahkan grafik dan filter dashboard, ekspor CSV/XLSX, cetak PDF, paket laporan UPZ dan pemformatan Rupiah/kg.
- Menambahkan cache shell PWA dan antrean sinkronisasi lokal dengan adapter API opsional. Event hanya dihapus dari antrean setelah server mengirim acknowledgement untuk ID event yang benar-benar diterima. Backend belum disertakan.
- Menambahkan rantai audit SHA-256 untuk pemeriksaan perubahan data lokal.
- Menambahkan halaman evaluasi keputusan stakeholder, matriks keterlacakan revisi dan checklist hukum, privasi serta keamanan.

### Batas yang diketahui

Pada baseline prototype 4 November 2026, login, peran, database, notifikasi, audit dan antrean sync masih simulasi browser; backend, OTP/MFA, isolasi lembaga server, integrasi email/WhatsApp, bank feed, sinkronisasi cloud aktif dan integrasi resmi BAZNAS belum tersedia. Pembaruan 28 November menambahkan simulasi OTP akun dan lupa password, tetapi batasan backend/provider produksi tetap berlaku. Alokasi fleksibel memakai asumsi pembagian rata dan harus disahkan stakeholder. Lihat `docs/CAKUPAN_FITUR.md` serta `docs/LEGAL_READINESS.md`.

## 4 November 2026 — Workbook 1447H/2026M

- Menghubungkan prototype dengan workbook resmi tervalidasi Ramadan 1447H/2026M.
- Menambahkan menu **Acuan Workbook 1447H** berisi angka agregat, rekonsiliasi, alokasi, insentif, shift, divisi panitia, dan temuan audit.
- Mengganti penilaian mustahik menjadi formula lima faktor workbook, jalur F/M, jalur Mualaf, dan final status R; menandai konflik cache/formula pada row 16.
- Menambahkan pilihan input yang mengikuti nilai sumber, termasuk `NON RW 10`, pilihan RT, kategori penghasilan, serta teks `4 ATAU LEBIH`.
- Menambahkan preview skor langsung pada form survei mustahik.
- Menambahkan alokasi Tahap 1 dan Tahap 2 dengan nominal uang dan paket beras per asnaf sesuai workbook.
- Menyimpan saldo tahap 2 Rp37.500 dan 13,04 paket sebagai saldo agregat; belum dibagikan per penerima. Ledger rencana workbook dipisahkan dari saldo transaksi demo, dan penerima yang sudah direncanakan dicadangkan dari alokasi fleksibel.
- Mengganti halaman insentif menjadi dua perhitungan workbook Q/R dengan label amil anonim; hubungan kedua metode belum diputuskan.
- Mengatur periode aktif demo menjadi 1447H/2026M; periode 1448H tetap draf contoh.
- Mengisolasi database V3 pada `sizisnur_demo_database_v4`; data V2 tidak dimigrasikan.

### Perlindungan data dan validasi workbook

Tidak ada nama, NIK, nomor HP, alamat, atau catatan survei warga dari workbook yang disalin. Dataset 129 mustahik dibuat sintetis untuk menguji komposisi agregat 21 Fakir, 103 Miskin, dan 5 Mualaf. Nama amil diganti kode anonim. Pengujian formula, hak akses, alokasi dan integritas audit dijelaskan pada `docs/QA_HASIL_PENGUJIAN.md`.
