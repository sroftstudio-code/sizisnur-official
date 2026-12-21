# Sprint 1 — Runtime Migration Fix

## Status

- Windows environment report received: Node.js `v26.14.0`, npm `12.2.3`.
- Original automated verification: `128/128` tests passed.
- PocketBase command was executable, but its version was not included in the report (`pocketbase.exe -v` is still required).
- Fresh database migration stopped at `1735000000_init_wa_auth.js` while creating indexes for `wa_tokens`:
  - `idx_wa_tokens_token`: `no such column: token`
  - `idx_wa_tokens_phone_created`: `no such column: phone`

Sprint 1 runtime validation remains **blocked** until the patched migration is applied successfully to a real PocketBase runtime.

## Change made

New base collections in these migrations now use plain PocketBase field-schema objects (`{ type, name, ... }`) when passed to `new Collection(...)`:

- `1735000000_init_wa_auth.js`
- `1797849000_sizisnur_security_foundation.js`

Collection fields are saved first and reloaded. The migration then verifies every required field exists before adding SQL indexes in a second save. If an existing collection is missing required fields, the migration throws a descriptive schema-review error instead of silently skipping it or reaching an opaque SQLite index error.

Typed field constructors remain in place for adding fields to the existing `users` Auth collection through `users.fields.add(...)`.

No V5 business logic, frontend runtime, role names, or transaction workflows were changed.

## Automated verification after fix

Run from `pb_public`:

```powershell
npm run verify
```

Expected result for this revision:

- JavaScript syntax check: 32 runtime files passed.
- PocketBase hooks/migrations syntax check: 6 files passed.
- Architecture check: passed.
- Automated tests: 129 passed, 0 failed.

These tests validate repository behavior and migration contracts using local test doubles. They do not replace applying the migrations using the actual PocketBase executable.

## Safe Windows runtime retest

Use a new extracted project directory so that the previous failed attempt and any existing data remain untouched.

1. Copy the PocketBase executable into the new project root.
2. Run `./pocketbase.exe -v` and record the exact version. The intended compatibility target is PocketBase `0.40.6`.
3. Use a separate data directory, for example `pb_data_sprint1_fix_test`.
4. Run:

```powershell
.\pocketbase.exe migrate up --dir=".\pb_data_sprint1_fix_test"
```

5. Start the server with that same directory:

```powershell
.\pocketbase.exe serve --http=127.0.0.1:8090 --dir=".\pb_data_sprint1_fix_test" --automigrate=false
```

6. Inspect Dashboard > Collections and verify all eight collections expected by Sprint 1:
   - `users` (Auth)
   - `wa_tokens`
   - `wa_outbox`
   - `mustahik_verifications`
   - `ramadhan_campaigns`
   - `tenants`
   - `tenant_memberships`
   - `security_audit_events`
7. In `wa_tokens`, verify `token`, `phone`, and `created` exist and the indexes `idx_wa_tokens_token` and `idx_wa_tokens_phone_created` exist.
8. Verify `tenant_memberships` has `user`, `tenant`, `role`, and `status`, with its three indexes.
9. Only after migration success, continue with the authenticated endpoint and tenant-isolation tests.

Do not delete or overwrite a previous `pb_data` directory to make a migration pass. The separate data directory above keeps this test isolated.
