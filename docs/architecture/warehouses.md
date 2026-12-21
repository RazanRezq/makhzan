# Warehouses management — Sprint 02 Group F

**Implemented baseline:** [`7589b50`](https://github.com/RazanRezq/makhzan/commit/7589b5072019f5c4ed2cc26d12feb44800a5ee77).
The warehouse catalog identifies storage locations, not their stock quantities.
Group F reused the existing PostgreSQL schema without a migration, dependency
addition or automatic seeding.

## Architecture and business rules

The localized dashboard routes `/en/warehouses` and `/ar/warehouses` render
the catalog through a Server Component calling the
[warehouse service](../../apps/web/src/server/warehouses/warehouse.service.ts)
directly. [Feature Server Actions](../../apps/web/src/features/warehouses/actions.ts)
delegate writes to the same service and refresh the view on success. No separate
warehouse HTTP API is implemented.

- A new company starts with no warehouses. Create and edit accept a code and name.
  The code is NFKC-normalized, trimmed and uppercased; the result is 1–32
  characters matching `[A-Z0-9][A-Z0-9._/-]*`. Names are trimmed, 1–160
  characters, and reject control characters.
- Codes are unique within a tenant, including archived records. Different
  tenants may reuse a code. PostgreSQL enforces uniqueness during concurrent
  creation; duplicate violations of the specific constraint map to
  `DUPLICATE_CODE`.
- New warehouses are ACTIVE. Archival sets INACTIVE; reactivation sets ACTIVE.
  Inactive records remain readable and editable. No hard-delete operation is
  exposed. UUIDs, ownership and timestamp integrity follow the
  [existing database design](database.md#warehouses).
- Stock-dependent archival restrictions are not enforced yet because stock
  does not exist. [Sprint 03 BR-06](../journal/sprint-03.md#a2--proposed-business-policies)
  is proposed, not shipped behavior.

## Authorization

| Operation | OWNER / MANAGER | STAFF / VIEWER |
| --- | --- | --- |
| List or retrieve a warehouse | Allowed | Allowed |
| Create, edit, archive, reactivate | Allowed | Denied |

The service derives the tenant from the authenticated session and checks
current membership, tenant status and permissions under the shared
[authorization locks](../../apps/web/src/server/tenants/security.ts).
All writes require a trusted origin and matching displayed context version.
The page also passes its render version to the listing service. A company
switch causes stale intent to fail rather than target another tenant.
Queries by ID always filter both tenant and UUID; missing and foreign IDs
return the same NOT_FOUND error. Strict
[input schemas](../../apps/web/src/lib/warehouses/validation.ts) reject
injected ownership and unexpected fields. Lifecycle actions choose status
on the server. UI controls reflect permissions but do not enforce them.

## Server-side queries and presentation

| Parameter | Contract |
| --- | --- |
| Search | Trimmed code/name substring, case-insensitive; up to 160 characters; wildcard characters treated literally. |
| Status | ALL (default), ACTIVE or INACTIVE. |
| Sort | name (default), code or createdAt; ascending by default, descending supported. UUID ascending breaks ties. |
| Page | Positive integer up to 1,000,000; default 1, clamped to the last matching page. |
| Page size | 10, 25 (default), 50 or 100. |

Count and bounded rows share a REPEATABLE READ snapshot. An empty result
is page 1 of 1. Query input is validated before listing; there is no shared
tenant catalog cache. The
[table and card component](../../apps/web/src/features/warehouses/components/warehouses-table.tsx)
provides filtering, paging, translated feedback and lifecycle confirmation.
The [editor](../../apps/web/src/features/warehouses/components/warehouse-dialog.tsx)
validates forms and handles stale-context recovery. Same-company competing
edits are not protected by a record version; deep offsets, exact counts and
substring search retain the common catalog scaling limitations.

## Verification and limitations

The [Group F hosted CI](https://github.com/RazanRezq/makhzan/actions/runs/47692464376)
passed 370 tests overall, including these 44 additional warehouse cases relative
to the 326-test dependency-remediation baseline.

| Layer | Cases | Evidence |
| --- | ---: | --- |
| [Component](../../apps/web/src/features/warehouses/components/warehouses-table.test.tsx) | 7 | English/Arabic markup, read-only controls, query interaction, form validation, stale context and lifecycle confirmation. |
| [Real PostgreSQL](../../apps/web/tests/db/warehouses.integration.test.ts) | 32 | Empty catalog, normalized persistence, unique codes and races, foreign IDs, role permissions, query validation and pagination, context changes, revocation and mutation origin. |
| [Real HTTP](../../apps/web/tests/http/products.http.test.ts) | 5 | Localized route/navigation and direction, tenant-only private/no-store response, anonymous denial, repeated-filter feedback, compiled lifecycle actions and persistence. |

No fresh tests were run for this documentation update. Actual browser layout,
focus, keyboard interaction, RTL/LTR and lifecycle flows remain **NOT VERIFIED**.
The Products performance benchmark is not warehouse performance evidence.
See the [overall quality record](../verification/README.md).
