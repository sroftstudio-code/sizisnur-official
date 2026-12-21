# SiZisNur PocketBase API Contract — Foundation v1

This contract covers identity and tenant context only. It is not a business transaction API.

## Authentication

- Authorization uses PocketBase record auth tokens from `users`.
- Custom endpoints use PocketBase `requireAuth("users")` middleware.
- Client-supplied `userId`, `role`, `scope`, and membership status are never authoritative.
- Platform superusers and `Admin SiZisNur` are not implicitly converted into tenant members.

## Routes

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | `/api/sizisnur/v1/context` | Return the authenticated user's active tenant memberships | 200 |
| GET | `/api/sizisnur/v1/tenants/{tenantId}/membership` | Resolve the caller's active membership in one selected tenant | 200 |

## V5 tenant roles

`Admin`, `Pengurus`, `Operator`, `Amil`, `Bendahara`, `Relawan`, `Muzakki`.

Case is significant. `Mustahik` is not a tenant staff role. `Admin SiZisNur` remains platform scope and is not part of this role enum.

## Statuses

- Tenant: `active`, `suspended`, `archived`.
- Membership: `active`, `invited`, `suspended`, `revoked`.

Only active membership + active tenant is returned by context routes.

## Response and privacy

Responses contain only user ID, membership ID, tenant ID/slug/name, role, and active status. They exclude contact details and authentication fields. Responses use `Cache-Control: no-store, private` and `Vary: Authorization`.

## Mutation policy

No browser/API mutation route exists yet for tenants or memberships. Direct collection create/update/delete rules are locked. Provisioning is superuser-only pending a separate operation-level policy and audit implementation.
