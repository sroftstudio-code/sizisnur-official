# SiZisNur — PocketBase Integration Gap Register

Status: inventory berdasarkan artefak yang ada dalam repository pada 21 Desember 2026. File hook/migration yang tersedia belum berarti backend telah aktif atau aman digunakan.

## 1. Artefak PocketBase yang ditemukan

| Artefak | Kondisi repository | Kesimpulan |
|---|---|---|
| `pb_hooks/main.pb.js` | Route public summary, request/confirm WA, hooks transaksi dan GOWA | Belum merupakan API domain V5 yang lengkap. |
| `pb_hooks/wa_engine.pb.js` | Webhook/worker/scheduler dengan beberapa implementasi TODO berbentuk komentar | Belum siap operasi. |
| `pb_migrations/1735000000_init_wa_auth.js` | Membuat `wa_tokens`, `wa_outbox`, `mustahik_verifications`, `ramadhan_campaigns`; menambah beberapa field `users` | Belum memigrasikan data domain transaksi/keuangan. Mengasumsikan auth collection `users` sudah ada. |
| `pb_public/js/vendor/pocketbase.umd.js` | SDK PocketBase UMD vendored | Belum membuktikan SDK dipakai halaman utama. |
| `pb_public/js/pb-client.js` | Adapter membuat `new PocketBase(window.location.origin)` | Tidak dimuat oleh `index.html`; mengasumsikan global `PocketBase` tersedia. |
| `setup-vps.sh` | Mengunduh PocketBase dengan versi pin `0.40.6` | Belum menjadi deployment yang hardened/reproducible. |
| `Caddyfile` | Reverse proxy, beberapa rate limit dan Basic Auth dashboard | Perlu validasi modul, route order, dan policy deployment. |

## 2. Kontrak yang tidak cocok

### 2.1 Magic Link

| Elemen | Frontend `whatsapp-magic-link.js` | Backend `main.pb.js` |
|---|---|---|
| Request route | `POST /api/auth/whatsapp/magic-link` | `POST /api/wa-auth/request` |
| Confirm route | `POST /api/auth/whatsapp/magic-link/confirm` | `POST /api/wa-auth/confirm` |
| Request body | `challenge_id`, `destination`, `purpose`, `tenant_id` | `phone` |
| Confirm body | `token` | `token`, `name` |
| Confirm response | UI mengharapkan `data.verified === true` | Hook mengembalikan `token` dan `record` |
| Auth session | adapter prototype hanya memproses flag `verified` | Hook mengeluarkan PB auth token tetapi adapter tidak melakukan pertukaran/penyimpanan sesi tersebut |

Kontrak ini tidak dapat dianggap kompatibel. Jangan menghubungkan keduanya hanya dengan mengganti path. Perlu keputusan mengenai purpose, flow binding, tenant, akun sasaran, session issuance, dan format respons.

### 2.2 Role dan status

- Role tenant di V5: `Muzakki` (case-sensitive string dalam JavaScript).
- Hook `main.pb.js` membandingkan/membuat `muzakki` lowercase.
- Status transaksi frontend: `pending`, `paid`, `ditolak`, dan status lanjutan sesuai setoran.
- Hook notifikasi dan public summary menggunakan `verified`.
- Hook create membiarkan status client-authenticated selain kondisi tertentu; ini tidak cukup sebagai server-owned state machine.

Sprint 1 harus membuat mapping dan state transition table eksplisit. Jangan mengubah enum bisnis untuk menyesuaikan hook contoh.

## 3. Temuan keamanan dan integritas

1. `wa_tokens.token` disimpan sebagai nilai token langsung pada collection. Target produksi sebaiknya menyimpan hash/token verifier, membatasi read access, dan mengikat token pada flow/account/tenant/purpose.
2. Confirm memeriksa `used = false`, lalu menyimpan `used = true` secara terpisah. Permintaan concurrent dapat bersaing; konsumsi token perlu operasi atomik.
3. Field migration `purpose`, `flowId`, `attempts`, `verified_at` belum dipakai sepenuhnya route saat ini.
4. Hook membuat user baru dengan role lowercase `muzakki`, tidak membangun tenant membership V5, dan mengembalikan token tanpa integrasi session yang sesuai frontend.
5. `/api/public/summary` query menghitung semua row `transactions` berstatus `verified` tanpa tenant filter. Jangan dipasang pada portal publik multi-tenant.
6. `main.pb.js` mengirim GOWA langsung dari after-update hook. Pengiriman eksternal tidak semestinya menjadi bagian dari jalur transaksi utama; gunakan outbox worker setelah commit.
7. Hook memakai collection/field `transactions`, `receipt_no`, `verified_by`, `wa_notified` yang tidak dibuat oleh migration domain inti yang disertakan.
8. `wa_engine.pb.js` memiliki beberapa TODO implementasi untuk webhook response, trigger kartu, PIN Mustahik, worker outbox, dan scheduler Ramadhan.
9. Frontend `enqueueSync()` memasukkan full record `users` ke `records.users` dan menyimpan payload event lengkap dalam `syncQueue`. `trySync()` mengirim antrean mentah. Record user V5 dapat berisi `passwordAuth`. Endpoint `/sync` tidak ditemukan didefinisikan pada `pb_hooks` yang disertakan.

## 4. Skema domain yang belum tersedia

Pemeriksaan sintaks `scripts/check-js.cjs` saat ini hanya memeriksa runtime browser (32 file) dan tidak mencakup JavaScript hook/migration pada `pb_hooks/` atau `pb_migrations/`. Kode server tersebut harus diuji di lingkungan PocketBase yang versinya dipin sebelum dijadikan artefak operasional.

Migration yang ada belum mendefinisikan koleksi inti berikut: tenants/memberships, periods/rules, persons/Muzakki, household data, transactions/lines, shift sessions, deposits/reconciliation evidence, corrections/category targets/deltas, ledger/journal, Mustahik, allocations, batches, distributions, audit, sync idempotency/outbox, dan public QR tokens.

Daftar ini adalah kebutuhan pemodelan awal, bukan keputusan nama collection final. Relasi, delete policy, unique constraint, index, API rule, dan strategi histori harus diturunkan dari kontrak V5 pada Sprint 1.

## 5. Keputusan dan pekerjaan Sprint 1

- Tetapkan satu PB client bootstrap yang dimuat eksplisit atau buat adapter transport tanpa mengikat domain ke SDK.
- Tetapkan endpoint versioning dan error response contract.
- Buat auth strategy (password/email/WhatsApp/MFA) dan session lifecycle sebelum mengaktifkan registrasi publik.
- Buat server-side membership resolver dan operation-level RBAC.
- Buat schema domain inti + API Rules + index + unique constraints.
- Buat test bahwa tenant A tidak dapat read/write record tenant B menggunakan setiap endpoint.
- Buat migration test dari database kosong dan dari snapshot fixture.
- Buat transaction boundary untuk command finansial dan concurrency tests.
- Buat DTO whitelist untuk sync; jangan kirim `passwordAuth`, credential, secret, atau record user mentah.
- Rancang outbox generic atau transactional outbox untuk integrasi eksternal.
- Buat backup/restore test sebelum menyimpan data riil.

## 6. Source paths

- `pb_hooks/main.pb.js`
- `pb_hooks/wa_engine.pb.js`
- `pb_migrations/1735000000_init_wa_auth.js`
- `pb_public/js/pb-client.js`
- `pb_public/js/whatsapp-magic-link.js`
- `pb_public/js/revision-v5.js` (`enqueueSync`, `trySync`)
- `pb_public/index.html`
- `setup-vps.sh`
- `Caddyfile`

## Sprint 1 status update — 2026-12-21

Implemented as an isolated foundation slice:

- `1734999999_initial_users_auth_collection.js` bootstraps the expected `users` Auth collection on fresh installs and preserves existing users collections.
- `1797849000_sizisnur_security_foundation.js` adds locked `tenants`, `tenant_memberships`, and `security_audit_events` collections.
- `sizisnur_security.pb.js` adds authenticated, allowlisted tenant-context routes.
- `pb_public/js/pb-client.js` is a lazy adapter, intentionally not loaded by `index.html`.
- New mocked migration/API contract tests and `check:pb` syntax gate are included.

Still blocked from production activation:

- The exact pinned PocketBase binary (`0.40.6`) is not present in the source archive, so migrations and hooks have not been executed against the actual runtime.
- The existing migration set now has a fresh-install users bootstrap, but the schema has not been applied to a real staging database.
- Membership provisioning is superuser-only; no tenant admin invitation/role management route exists.
- Token storage/revocation policy and platform-admin separation are not yet implemented.
- Existing `/api/public/summary`, legacy WhatsApp hooks, and any future `/sync` route remain outside this foundation and must not be considered production-safe.
