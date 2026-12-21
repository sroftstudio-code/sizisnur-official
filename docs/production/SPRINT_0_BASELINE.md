# SiZisNur — Sprint 0 Baseline dan Architecture Discovery

- **Tanggal baseline:** 21 Desember 2026
- **Versi domain aplikasi:** V5 (`localStorage` schema `version: 5`)
- **Metode:** incremental, characterization-first, tanpa rewrite framework
- **Status Sprint 0:** baseline repository dan regression gate selesai; belum ada perubahan runtime

## 1. Batas Sprint 0

Sprint ini hanya melakukan discovery, dokumentasi kontrak, dan penambahan regression guard untuk kontrak yang sudah ada. Sprint ini **tidak** mengaktifkan PocketBase, mengubah storage, mengubah autentikasi, mengubah status, mengubah role, atau mengubah workflow transaksi.

Tujuannya adalah membuat titik pembanding yang dapat diulang sebelum perubahan production dimulai.

## 2. Lingkungan verifikasi

Verifikasi dilakukan dari `pb_public/` menggunakan toolchain yang tersedia pada sesi pemeriksaan:

| Item | Nilai |
|---|---|
| Node.js | `v22.16.0` |
| npm | `10.9.2` |
| Paket eksternal npm | Tidak dideklarasikan pada `pb_public/package.json` |
| Test runner | Built-in `node:test` |
| Syntax check | `scripts/check-js.cjs` |
| Architecture check | `tests/architecture-cleanup.test.cjs` |

Perintah baseline:

```bash
cd pb_public
npm run verify
```

Hasil sebelum perubahan Sprint 0:

- Pemeriksaan sintaks: lulus pada 32 file runtime.
- Architecture check: 1 test file lulus.
- Regression suite: 52 file test, 114 test/subtest, 0 gagal.

Hasil setelah penambahan `production-contract-baseline.test.cjs`: 53 file test, 118 test/subtest, 0 gagal. Angka tersebut menjadi baseline regression gate baru.

## 3. Peta sistem aktual dari repository

### 3.1 Runtime frontend

`pb_public/index.html` memuat script klasik dengan urutan eksplisit. Urutan penting saat ini:

1. `app.js` — bootstrap, seed/database browser, state sesi, persistensi, dan `window.__SiZisNurBridge`.
2. Domain dan adapter: tenant territories, transaction calculator, territory forms, reconciliation policy, deposit repository V5, dan application service koreksi-setoran.
3. `revision-v5.js` — host kompatibilitas operasional, migrasi V5, page access, workflow, renderer, dan sinkronisasi lokal.
4. Feature modules — notifikasi, platform admin, public portal, settings, autentikasi, identity, public intake, dan lainnya.
5. `router.js` — router History API dimuat terakhir.

`revision-v5.js` masih menjadi modul operasional terbesar dan mengakses kontrak bridge dari `app.js`. Ekstraksi lanjutan harus tetap menggunakan karakterisasi dan dependency injection; jangan memindahkan fungsi secara massal.

### 3.2 Persistensi dan identitas

- Database prototype: `localStorage['sizisnur_demo_database_v5']`.
- Sesi: `sessionStorage` atau `localStorage` dengan key `sizisnur_demo_session_v5`, sesuai pilihan remember-me.
- Tema: `localStorage['sizisnur_theme']`.
- Database dimuat sebagai schema V5; `app.js` membuat seed bila data tidak tersedia atau `version !== 5`.
- `app.js` sendiri menampilkan caveat bahwa sistem simulasi tidak terhubung server, rekening, email, maupun database produksi dan melarang penggunaan data pribadi asli.
- `authentication.js` menyimpan credential hash `passwordAuth` pada record user dalam database browser. Kode tersebut secara eksplisit menyatakan belum memiliki trusted server/session boundary.
- Hash audit SHA-256 dibuat dan disimpan di browser; integritas hash chain lokal bukan append-only server storage.

### 3.3 Actor dan tenant

Tujuh role lembaga yang digunakan oleh V5 adalah:

`Admin`, `Pengurus`, `Operator`, `Amil`, `Bendahara`, `Relawan`, `Muzakki`.

`Admin SiZisNur` merupakan akun platform terpisah (`platformAdmins`, `scope: 'platform'`), bukan role tenant kedelapan.

Seed memuat dua tenant contoh. Seed workspace mengosongkan data operasional untuk simulasi sambil mempertahankan master identity yang dipilih. Dataset adalah sintetis/demo dan tidak boleh dianggap sebagai data transaksi nyata.

### 3.4 Data domain utama

Koleksi/array yang tampak pada bootstrap V5 dan workflow mencakup:

- identitas dan tenant: `tenants`, `users`, `platformAdmins`, `persons`, `accounts`, `households`, `muzakki`, `muzakkiMemberships`;
- konfigurasi/periode: `periods`, `rules`, `ruleHistory`, `applications`;
- penerimaan: `transactions`, `shiftSessions`, `schedule`;
- keuangan: `deposits`, `corrections`, `journalEntries`;
- penyaluran: `mustahiks`, `allocations`, `batches`, `distributions`;
- pendukung/operasional: `notifications`, `notificationCampaigns`, `audit`, `platformAudit`, `supportTickets`, `publicIntakeLinks`, `authOtpChallenges`, `syncQueue`, `periodReports`.

Struktur ini adalah inventaris awal dari implementasi browser, bukan skema PocketBase final. Nama field, relasi, constraint, index, dan aturan retensi harus dipastikan pada Sprint 1 sebelum migrasi database.

## 4. Hasil verifikasi baseline

| Gate | Hasil awal |
|---|---|
| `npm run check:js` | PASS — 32 runtime files |
| `npm run check:architecture` | PASS — architecture cleanup test |
| `npm test` | PASS — 114 tests/subtests, 0 failure |
| `npm run verify` | PASS |

Daftar regression test bernilai tinggi untuk perubahan backend:

- `tests/transaction-calculator.test.cjs`
- `tests/transaction-line-adaptivity.test.cjs`
- `tests/public-intake.test.cjs`
- `tests/transaction-actor-scope.test.cjs`
- `tests/amil-shifts.test.cjs`
- `tests/deposit-reconciliation-modules.test.cjs`
- `tests/correction-reconciliation.test.cjs`
- `tests/ramadan-fund-policy.test.cjs`
- `tests/workbook-rules.test.cjs`
- `tests/period-archive-export.test.cjs`
- `tests/period-draft-delete.test.cjs`
- `tests/authentication.test.cjs`
- `tests/whatsapp-magic-link.test.cjs`
- `tests/public-portal.test.cjs`
- `tests/mustahik-registration-card.test.cjs`

Semua test tersebut saat ini menguji implementasi prototype/UI/domain lokal. Mereka belum membuktikan API server, database concurrency, security isolation, deployment, atau pemulihan backup.

## 5. Risiko dan blocker yang telah dibuktikan dari source

| ID | Severity | Temuan | Bukti repository | Tindakan berikutnya |
|---|---|---|---|---|
| S0-01 | Critical | Sumber data aktif ada di browser | `app.js`: DBKEY, `localStorage`, `persist`, schema V5 | Sprint 1: backend menjadi source of truth secara bertahap |
| S0-02 | Critical | Auth/credential ada di browser | `authentication.js`: PBKDF2, `passwordAuth`, local session; komentar trusted server boundary belum ada | Sprint 1: server auth dan session lifecycle |
| S0-03 | Critical | RBAC/tenant filter masih client-side | `revision-v5.js`: `pageAccess`, `canV5`, `A.scoped`, actor visibility | Sprint 1: policy backend per request/query/command |
| S0-04 | Critical | Payload sync dapat mencakup record user utuh | `revision-v5.js`: `enqueueSync` mengisi `records.users` dari `db.users`, lalu event dengan `records` dikirim oleh `trySync` | Jangan konfigurasi `SIZISNUR_API_BASE` ke endpoint nyata sebelum event DTO whitelist menghapus credential/PII tak perlu |
| S0-05 | Critical | Belum ada handler `/sync` pada `pb_hooks` yang disertakan | `trySync` memanggil `/sync`; hook yang ada tidak mendaftarkan route tersebut | Rancang event contract dan endpoint server secara terpisah; jangan menganggap sync aktif |
| S0-06 | Critical | PocketBase core business collections belum dimigrasikan | Satu file migration yang ada terutama membuat `wa_tokens`, `wa_outbox`, `mustahik_verifications`, `ramadhan_campaigns`, dan menambah field `users` | Sprint 1: skema domain inti + rules + indexes + migration tests |
| S0-07 | High | SDK PocketBase belum menjadi runtime utama | SDK UMD vendored dan `pb-client.js` ada, tetapi keduanya tidak dimuat/direferensikan oleh `index.html` | Rancang satu PB client bootstrap pada saat integrasi dimulai |
| S0-08 | Critical | Kontrak route Magic Link berbeda | Frontend adapter memakai `/api/auth/whatsapp/magic-link` dan `/confirm`; `main.pb.js` mendefinisikan `/api/wa-auth/request` dan `/confirm` | Tetapkan kontrak API tunggal dan integration test |
| S0-09 | Critical | Kontrak request/response Magic Link berbeda | Frontend mengirim `challenge_id`, `destination`, `purpose`, `tenant_id`, lalu mengharapkan `data.verified === true`; hook menerima `phone`, lalu mengembalikan `{token, record}` | Jangan menyambungkan UI ke hook ini sebelum kontrak dan session exchange dirancang ulang |
| S0-10 | Critical | Token Magic Link belum terikat penuh dan single-use belum atomik | Hook membuat token plaintext; confirm memeriksa `used=false`, kemudian menyimpan `used=true` dalam langkah terpisah. `purpose`, `flowId`, `attempts` sudah ada pada migration tetapi tidak dipakai penuh oleh route | Purpose/tenant/account binding, token hash, atomic consume, expiry, attempt limit, replay/concurrency tests |
| S0-11 | High | Vocabulary role berbeda | V5 menggunakan `Muzakki`; hook membandingkan dan membuat `muzakki` lowercase | Gunakan enum mapping yang eksplisit dan test kontrak; jangan mengandalkan case-insensitive asumsi |
| S0-12 | Critical | Endpoint ringkasan publik tidak tenant-scoped | `/api/public/summary` query hanya `status='verified'` dan tidak menerima/filter tenant | Jangan dipublikasikan; desain endpoint public summary dengan tenant selector aman dan allowlisted fields |
| S0-13 | High | Vocabulary status backend contoh tidak sama dengan V5 | Hook menggunakan `verified`; V5 menggunakan `pending`, `paid`, status setoran (`menunggu`, `selisih`, `kas_diterima`, `selisih_bank`, `terverifikasi`), dan status koreksi/penyaluran tersendiri | Buat state transition table dan mapping/API DTO; jangan rename status V5 tanpa keputusan |
| S0-14 | High | GOWA dipanggil langsung dari hook transaksi | `main.pb.js` mengirim WhatsApp dari after-update hook; kegagalan hanya dicatat log | Pindahkan ke transactional outbox/worker setelah transaksi commit |
| S0-15 | High | Hook transaksi mengandalkan schema yang belum disediakan migration | Hook menyebut collection `transactions` dan field `status`, `verified_by`, `receipt_no`, `wa_notified`; migration saat ini tidak membuat collection tersebut | Jangan mengaktifkan hook di database kosong tanpa migration domain inti |
| S0-16 | High | `wa_engine.pb.js` belum merupakan worker/webhook siap operasi | Beberapa handler dan cron masih berupa komentar TODO; contoh `trigger-card`, confirm PIN, worker queue, scheduler | Implementasi terpisah dengan acceptance tests; jangan menganggap file tersebut production-ready |
| S0-17 | High | Deployment service berjalan sebagai root | `setup-vps.sh` membuat service PocketBase dan GOWA dengan `User=root` | Sprint deployment: dedicated system users, file permissions, least privilege |
| S0-18 | High | Artefak unduhan belum diverifikasi | `setup-vps.sh` tidak memvalidasi checksum/signature binary dan mengabaikan kegagalan pencarian modul Caddy dengan `|| true` | Pin artefak dengan checksum, fail-closed validation, validate Caddy config |

**Catatan keselamatan:** backend hooks dan endpoint yang ada adalah artefak awal, bukan konfigurasi yang boleh langsung diekspos ke internet. Jangan mengaktifkan route, GOWA, atau sync endpoint berdasarkan asumsi bahwa semuanya sudah terintegrasi.

## 6. Evaluasi awal keputusan PocketBase

PocketBase tetap dipilih sebagai kandidat backend utama untuk implementasi bertahap karena sudah tersedia di repository dan cocok dengan batasan untuk mempertahankan frontend Vanilla JS. Keputusan ini belum berarti seluruh risiko sudah diterima.

Sebelum menjadikannya source of truth untuk transaksi uang dan buku sumber dana, Sprint 1/2 harus membuktikan:

1. atomicity transaksi pada operasi transaksi–shift–setoran–jurnal;
2. constraint/idempotency untuk double submit dan retry;
3. isolasi tenant pada seluruh endpoint dan relational query;
4. concurrency ketika dua aktor mengubah entitas yang sama;
5. backup/restore database dan file upload;
6. operasi upgrade PocketBase dan migrasi database yang dapat diulang;
7. performa dan kapasitas pada skenario puncak yang realistis.

Jangan menggunakan perkiraan penggunaan RAM/CPU di `docs/readme.md` sebagai hasil benchmark. Itu adalah estimasi dokumen desain, bukan hasil uji beban repository ini.

Script deployment saat ini mem-pin `PB_VERSION="0.40.6"`. Versi tersebut dicatat sebagai kondisi repository, bukan rekomendasi versi final. Versi rilis, kompatibilitas migrasi, dan security advisory harus diverifikasi ulang pada saat Sprint 1 dimulai.

## 7. Exit criteria Sprint 0

- [x] Repository diekstrak dan struktur aktual diperiksa.
- [x] Entry point, runtime order, storage, role, tenant dan data domain dipetakan.
- [x] Regression baseline dijalankan.
- [x] Business invariants V5 didokumentasikan.
- [x] Role/page-access baseline didokumentasikan.
- [x] Kesenjangan integrasi PocketBase didokumentasikan.
- [x] Regression guard untuk kontrak V5 kritis ditambahkan.
- [x] Gate penuh diulang setelah penambahan test: 118/118 lulus.
- [ ] Keputusan final schema dan authorization policy PocketBase — Sprint 1.
- [ ] API server untuk transaksi dan keuangan — Sprint 2/3.

## 8. Aturan perubahan setelah Sprint 0

Setiap perubahan backend yang menggantikan perilaku V5 harus mempunyai:

- referensi invariant pada `BUSINESS_INVARIANTS_V5.md`;
- state transition dan precondition yang eksplisit;
- otorisasi tenant/actor yang divalidasi server;
- operasi atomik/idempotent bila menyentuh state finansial;
- regression test karakterisasi V5 dan integration test backend;
- audit event dengan actor ID dan timestamp server;
- rencana kompatibilitas/rollback yang tidak menimpa data historis.
