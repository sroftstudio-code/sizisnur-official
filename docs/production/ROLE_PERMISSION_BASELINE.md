# SiZisNur V5 — Role, Tenant, dan Actor Permission Baseline

## 1. Daftar role

| Role | Lingkup | Keterangan |
|---|---|---|
| Admin | Tenant | Administrasi lembaga dan akses baca tenant-wide sesuai V5. |
| Pengurus | Tenant | Pengawasan/baca tenant-wide dan keputusan tertentu yang diberikan eksplisit. |
| Operator | Tenant | Input dan pengelolaan transaksi yang menjadi tanggung jawab actor tersebut. |
| Amil | Tenant | Verifikasi penerimaan, shift, dan workflow yang terkait actor. |
| Bendahara | Tenant | Serah terima, rekonsiliasi, keuangan, dan keputusan koreksi. |
| Relawan | Tenant | Batch/distribusi lapangan yang ditugaskan. |
| Muzakki | Akun global + membership tenant | Layanan mandiri dan histori pribadi melalui membership yang valid. |
| Admin SiZisNur | Platform (`scope: platform`) | Akun platform di `platformAdmins`; tidak termasuk enum tujuh role tenant. |

## 2. Page access aktif V5

Sumber utama page access operasional adalah `pageAccess` di `pb_public/js/revision-v5.js`, yang diekspos sebagai `window.__SIZISNUR_ROLE_PAGE_ACCESS`. `app.js` memiliki deklarasi PAGES lebih awal; V5 kemudian mengubahnya dan mengganti helper `can`. Backend kelak tidak boleh mengonversi metadata `PAGES` lama secara langsung tanpa memakai matriks aktif ini dan aturan actor di bawah.

| Halaman/kapabilitas | Role tenant yang diizinkan pada page gate V5 |
|---|---|
| dashboard | Semua role kecuali Muzakki |
| account | Semua tujuh role |
| tenant | Admin, Pengurus |
| users | Admin |
| periods | Admin |
| settings | Admin |
| schedule | Admin, Amil, Pengurus |
| muzakki | Admin, Operator, Amil |
| transactions | Admin, Operator, Amil, Pengurus |
| deposits | Bendahara, Pengurus |
| ledger | Bendahara, Pengurus |
| corrections | Bendahara, Amil, Operator, Pengurus |
| mustahik | Admin |
| allocation | Bendahara, Pengurus |
| distribution | Bendahara, Relawan |
| reports | Bendahara, Pengurus |
| workbook | Admin, Bendahara, Pengurus; dibatasi khusus ke tenant `TN-ANNUR` |
| notifications | Admin |
| public-intake-manager | Admin, Amil, Operator |
| audit | Admin, Bendahara, Pengurus |
| help | Semua tujuh role |
| my-zis, muzakki-services, pay-plan | Muzakki |
| amil-guide | Amil |
| prototype | Semua tujuh role |

`pageAccess` adalah menu/route gate di browser, bukan security policy. Seluruh permission harus ditegakkan lagi di API untuk setiap operasi dan resource.

## 3. Cakupan actor pada transaksi dan setoran

| Aktor | Pembacaan transaksi pada prototype | Pembatasan penting |
|---|---|---|
| Admin | Seluruh transaksi tenant aktif | Read-only untuk alur transaksi operasional. |
| Pengurus | Seluruh transaksi tenant aktif | Read-only, dengan keputusan tertentu di modul lain. |
| Operator | Transaksi yang dicatat/input oleh dirinya | Tidak mengesahkan pembayaran; penolakan hanya Pending miliknya. |
| Amil | Transaksi yang diinput atau disahkannya | Dapat lookup Pending tenant aktif melalui QR/nomor seri untuk verifikasi eksplisit. |
| Bendahara | Transaksi yang dicatat/disahkan olehnya atau tertaut ke setoran yang ditangani | Agregat jurnal dan saldo lembaga tetap tenant-wide. |
| Relawan | Transaksi yang mempunyai relasi eksplisit dengan batch/distribusi tugasnya | Batch dan distribusi difilter berdasarkan volunteer/actor assignment. |
| Muzakki | Histori transaksi milik sendiri | Menggunakan membership/person/account guard, bukan query daftar transaksi umum. |

Actor field yang dipakai V5 antara lain:

- input attribution: `recordedBy`, `operatorId`, `createdBy`, `inputBy`, `sourceUserId`;
- verification/approval attribution: `handledBy`, `verifiedBy`, `assignedAmilId`, `approvedBy`, `receivedBy`, `authorizedBy`, `rejectedBy`;
- deposit attribution: `createdBy`, `recordedBy`, `verifiedBy`, `stage1By`, `bankCheckedBy`, `reconciledBy`, `receivedBy`, `reviewedBy`, `approvedBy`;
- correction attribution: `requestedBy`, `reviewedBy`, `decidedBy`, `approvedBy`.

## 4. Workflow privilege penting

- Operator/Amil mengajukan koreksi; Bendahara memutuskan.
- Pemohon hanya membatalkan koreksinya sendiri yang masih menunggu.
- Pelepasan `correctionHold` perlu verifikasi Bendahara dan peninjauan Pengurus dari akun berbeda.
- Pengurus mempunyai akses baca laporan/keuangan dan approval alokasi; tidak boleh diberi hak ubah transaksi hanya karena memiliki akses tenant-wide.
- Relawan hanya mengonfirmasi penyaluran untuk batch/tugas yang menjadi tanggung jawabnya.
- Admin platform harus dipisahkan dari tenant membership dan tidak boleh dianggap sebagai Admin tenant.

## 5. Isu desain untuk Sprint 1

1. Model membership/claims server harus menyatakan `userId`, `tenantId`, role, status membership, dan scope secara tepercaya.
2. Tentukan apakah satu user tenant mempunyai satu role per tenant (perilaku seed saat ini) atau role membership majemuk. Jangan mengasumsikan tanpa keputusan.
3. Konsol Admin SiZisNur membutuhkan scope platform yang terpisah; cross-tenant action harus eksplisit, tercatat, dan dibatasi.
4. Setiap endpoint harus memeriksa tenant dari token/membership server, bukan mempercayai `tenantId` payload.
5. Actor ID untuk audit/approval diturunkan dari authenticated session, bukan body request.
6. Approval dua pihak harus memeriksa dua user ID berbeda pada server/database dengan kondisi yang tahan race.
7. Page access tidak cukup sebagai permission matrix. Sprint 1 perlu membuat operation-level matrix (resource, action, allowed role, tenant scope, actor ownership, approval conditions) untuk setiap API command.

## 6. Sumber

- `pb_public/js/revision-v5.js` — role enum, pageAccess, `canV5`, transaction/deposit actor visibility.
- `pb_public/js/app.js` — legacy PAGES, storage/session, tenant helpers, bridge.
- `pb_public/docs/IMPLEMENTASI_REVISI_ACTOR.md` — keputusan dan cakupan aktor.
- `pb_public/docs/KOREKSI_TERKENDALI_DAN_REKONSILIASI.md` — alur koreksi dan dual review.
- `pb_public/tests/transaction-actor-scope.test.cjs` — regression actor visibility.
