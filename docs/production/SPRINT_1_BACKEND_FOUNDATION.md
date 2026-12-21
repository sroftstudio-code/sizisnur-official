# SiZisNur — Sprint 1 Backend Foundation

**Status:** Foundation slice implemented; PocketBase runtime verification remains pending.  
**Scope:** Tenant identity and authorization boundary only. No transaction, deposit, ledger, correction, allocation, distribution, or existing SPA workflow was migrated in this sprint slice.

## 1. Design decisions

1. PocketBase remains the selected backend candidate, subject to runtime/upgrade risk review.
2. The V5 seven-role vocabulary remains exact: `Admin`, `Pengurus`, `Operator`, `Amil`, `Bendahara`, `Relawan`, `Muzakki`.
3. A user's tenant role is held in `tenant_memberships`, not inferred from the legacy browser-side `users.role` or `users.tenantId` fields.
4. `Admin SiZisNur` remains a separate platform actor. This sprint does not add platform-admin authentication or cross-tenant capabilities.
5. Tenant and membership writes are superuser/server-only. There is no client-side self-registration or role mutation endpoint.
6. Browser adapter code is prepared but deliberately not loaded by `index.html`; current V5 login, state, and localStorage behavior are unchanged.

## 2. Schema added

### `tenants`

- `slug` — unique tenant key.
- `name` — display name.
- `status` — `active`, `suspended`, `archived`.
- `timezone` — optional IANA timezone label.
- PocketBase `created` and `updated` fields.
- All direct CRUD API rules locked (`null`).

### `tenant_memberships`

- `user` — relation to the PocketBase `users` Auth collection.
- `tenant` — relation to `tenants`.
- `role` — exact seven-role V5 tenant vocabulary.
- `status` — `active`, `invited`, `suspended`, `revoked`.
- `invitedBy`, `activatedAt`, `revokedAt` — membership lifecycle attribution.
- Unique index on `(user, tenant)` plus user/status and tenant/status lookup indexes.
- List/view rules allow only the authenticated user's own active memberships.
- Create/update/delete rules are locked (`null`).

### `security_audit_events`

Server-only collection for security and authorization events. It supports actor, tenant, event name, outcome, resource reference, request identifier, and structured metadata. All direct API rules are locked. The application does not yet write business or security audit events through this collection; that is a later implementation task with explicit redaction rules.

## 3. Fresh-install bootstrap

The repository's original `1735000000_init_wa_auth.js` expects a `users` collection to exist, but the provided migration set did not create it. A fresh PocketBase installation would therefore fail before reaching the new Sprint 1 schema.

`1734999999_initial_users_auth_collection.js` is intentionally ordered before that legacy migration. It creates a `users` Auth collection only when absent, disables password and OAuth login pending a proper identity design, locks client-side create/update/delete, and allows users to view only their own Auth record. If a non-Auth collection named `users` already exists, migration fails closed and asks for manual review rather than silently converting it.

Its down migration intentionally retains `users`: deleting the Auth collection could destroy real identities created after migration. This is a deliberate data-preservation exception, not a fully reversible schema migration.

## 4. Custom API contract

All routes require a valid PocketBase auth token from the `users` collection. The current `index.html` does not load the PocketBase SDK and these routes are not yet consumed by the SPA.

### `GET /api/sizisnur/v1/context`

Returns the authenticated user's ID and up to 100 active memberships whose referenced tenant is active. The query uses the authenticated record ID; role and tenant ownership are never accepted from request body. The response is `Cache-Control: no-store, private` and varies by `Authorization`.

Example response:

```json
{
  "user": { "id": "AUTH_USER_ID" },
  "memberships": [
    {
      "membershipId": "MEMBERSHIP_ID",
      "tenant": {
        "id": "TENANT_ID",
        "slug": "annur",
        "name": "Masjid An-Nur"
      },
      "role": "Amil",
      "status": "active"
    }
  ],
  "truncated": false
}
```

### `GET /api/sizisnur/v1/tenants/{tenantId}/membership`

Resolves the requested tenant selector against an active membership belonging to the authenticated user. Unknown, inactive, or unowned membership returns `404 membership_not_found` to avoid disclosing tenant existence.

### Error contract

- `401 authentication_required` — no valid `users` auth record.
- `404 membership_not_found` — no active membership or tenant is inactive/unavailable.
- The API does not return email, phone, address, role from the users record, password fields, or credential material.

## 5. Browser adapter

`pb_public/js/pb-client.js` now exposes lazy methods for:

- obtaining a PocketBase client;
- requesting the authenticated access context;
- resolving a tenant membership;
- invoking an allowlisted OAuth provider.

It is deliberately not referenced in `pb_public/index.html`. PocketBase SDK `AuthStore` token persistence policy, CSP, XSS risk, and logout/revocation requirements must be decided before wiring this adapter into the live SPA.

## 6. Validation added

- `scripts/check-pb.cjs` performs Node syntax checks for all root `pb_hooks/*.js` and `pb_migrations/*.js`.
- `tests/pocketbase-security-foundation.test.cjs` exercises migration declarations, locked API rules, auth middleware registration, membership ownership, role allowlisting, inactive tenant handling, safe response shape, and browser adapter behavior using Node VM mocks.
- `npm run verify` runs frontend syntax, PocketBase syntax, architecture checks, and all regression tests.

Latest local verification for this slice:

- frontend syntax check: PASS (32 runtime files)
- PocketBase hook/migration syntax check: PASS (6 files)
- architecture check: PASS
- Node test suite: PASS (126 tests, 0 failures)

These are code-level and mocked contract tests. They are **not** proof that migrations/hooks execute successfully in the actual PocketBase binary.

## 7. Required operational bootstrap

Until a dedicated, audited provisioning API exists, tenant and membership records must be provisioned by an authorized PocketBase superuser through a controlled administrative process:

1. Create a tenant with a unique slug, name, and `active` status.
2. Create a membership referencing an existing `users` Auth record and tenant.
3. Assign one of the exact V5 roles and `active` status only after identity verification and approval.
4. Record who approved/provisioned the membership outside this manual procedure until the server audit writer is implemented.

Do not allow ordinary clients to create or update `tenant_memberships` directly.

## 8. Explicitly not done

- No migration of localStorage V5 users, tenants, or business records.
- No production login or token exchange flow; password/OAuth login remains disabled for newly bootstrapped `users` collections.
- No platform-admin (`Admin SiZisNur`) auth collection or cross-tenant operations.
- No endpoint that creates, invites, suspends, changes role, or revokes memberships.
- No operation-level permission matrix for financial commands yet.
- No transaction/deposit/reconciliation/correction/ledger/distribution collections or APIs.
- No transactional outbox, worker, GOWA activation, public summary, or sync endpoint changes.
- No PocketBase binary invocation, real migration apply/rollback, database concurrency test, or backup/restore test because the source ZIP did not include the PocketBase executable or initialized `pb_data` database.

## 9. PocketBase runtime decision gate

The repository's `setup-vps.sh` pins PocketBase `0.40.6`. The current official docs available during implementation display `0.43.3`. The runtime pin has not been changed in this slice because this repository does not include the binary, checksum, existing `pb_data`, or evidence of deployed production data.

Before deploying the migration:

1. Obtain the exact PocketBase binary intended for staging and record its SHA-256 checksum.
2. Run migrations against an empty disposable database.
3. Run the migration against a copy of any existing staging database.
4. Verify API rules and custom routes with real auth tokens for at least two users across two tenants.
5. Verify migration rollback behavior and confirm no Auth records are deleted.
6. Decide and document the supported PocketBase version and upgrade/rollback procedure.

PocketBase itself documents API Rules as record filters and documents its JavaScript migrations as transactional, but those framework guarantees do not replace SiZisNur-specific runtime and concurrency testing.

## Runtime migration follow-up (Windows test report)

A Windows test report recorded 128/128 automated tests passing but a PocketBase fresh-database migration failure in `1735000000_init_wa_auth.js`: SQLite could not find `token` and `phone` while creating `wa_tokens` indexes. The collection creation migrations were subsequently hardened to use plain field schema objects, save and verify fields first, and apply indexes in a second save. See `SPRINT_1_RUNTIME_MIGRATION_FIX.md` for the retest procedure. Actual PocketBase runtime validation is still pending; Node-based migration contract tests are not equivalent to a live PocketBase migration.
