# Database architecture

**Scope:** Sprint 02 through Group F: database foundation, Better Auth identity tables,
tenant memberships, active company context, Products and Warehouses. RLS,
stock, orders and category/unit lookup tables remain deferred.

## Entity relationships

```mermaid
erDiagram
    USER ||--o{ ACCOUNT : has
    USER ||--o{ SESSION : authenticates
    USER ||--o{ TENANT_MEMBERSHIPS : joins
    TENANTS ||--o{ TENANT_MEMBERSHIPS : grants
    SESSION ||--o| SESSION_TENANT_CONTEXT : selects
    TENANTS ||--o{ SESSION_TENANT_CONTEXT : selected
    USER ||--o{ ONBOARDING_REQUESTS : requests
    TENANTS ||--o{ ONBOARDING_REQUESTS : result
    USER ||--o{ TENANT_CREATION_RATE_LIMITS : attempts
    TENANTS ||--o{ PRODUCTS : owns
    TENANTS ||--o{ WAREHOUSES : owns
```

The diagram shows foreign keys. Better Auth's standalone `verification` and
`rate_limit` tables have no foreign keys and are omitted. There are 12
application tables, excluding migration bookkeeping. See the
[Drizzle definitions](../../apps/web/src/server/db/schema).

Tenant, product and warehouse IDs are PostgreSQL-generated UUIDs. Better Auth
uses text IDs. Onboarding operation IDs are caller-provided UUIDs scoped to
the authenticated user. Product and warehouse rows contain a
non-null `tenant_id`; product and warehouse tables also expose unique
`(tenant_id, id)` pairs for future composite tenant-safe foreign keys.

## Tables

Group C adds `tenant_memberships`, `session_tenant_context`, `onboarding_requests`,
and `tenant_creation_rate_limits`. Their constraints, bootstrap-query exceptions,
onboarding transactions, rate/retry semantics, and authorization boundaries are
documented in [tenant architecture](tenancy.md). Migrations `0003_regular_thunderbolts`
and `0004_tenant-context-triggers` are additive and preserve existing records.

Better Auth owns `user`, `session`, `account`, `verification`, and `rate_limit`.
They intentionally have no `tenant_id`: they store identity and authentication
state, not tenant-owned business data. Their generated identifiers and lifecycle
are controlled by Better Auth. All auth date columns were reviewed to use the
project-standard UTC `timestamptz` storage supported by the official Drizzle
adapter.

### `tenants`

- Required trimmed `name`, uppercase three-letter `base_currency`, and non-empty
  `timezone` (default `Asia/Dubai`).
- Status is `ACTIVE` or `INACTIVE` and defaults to `ACTIVE`.
- `created_at` and `updated_at` are millisecond-precision `timestamptz` values.
- Index: `(status, created_at DESC, id)` for administrative lifecycle listings.

### `products`

- Required tenant, canonical SKU, trimmed name, extensible `category_code` and
  `unit_code`, status, and timestamps.
- Unique constraints: `(tenant_id, sku)` and `(tenant_id, id)`.
- Tenant FK uses `ON DELETE RESTRICT` and `ON UPDATE RESTRICT`.
- Index: `(tenant_id, created_at DESC, id)` for tenant-scoped pagination.

Category and unit codes are uppercase identifiers matching
`[A-Z0-9][A-Z0-9._/-]*`; they are not restricted to synthetic demo values.
Tenant-owned lookup tables, localized category metadata, category referential
integrity, unit dimensions, and unit conversion rules are deferred until those
features have approved behavior.

SKU input is normalized in this order: Unicode NFKC, surrounding-whitespace
trim, uppercase conversion, then whitespace-run collapse to one ASCII space.
See the [shared normalizer](../../apps/web/src/lib/database/catalog-validation.ts)
and [SKU rules](../../apps/web/src/lib/products/product-codes.ts).
Validation runs after normalization. The stored value is 1-64 characters and
contains only printable ASCII, optionally separated by single spaces. The
database independently rejects lowercase, surrounding or repeated spaces,
control characters, and non-ASCII values. Original formatting is not retained
in V1; external supplier identifiers may require a separate original-value field
in a future integration design.

### `warehouses`

- Required tenant, uppercase code, trimmed name, status, and timestamps.
- Unique constraints: `(tenant_id, code)` and `(tenant_id, id)`.
- Tenant FK uses `ON DELETE RESTRICT` and `ON UPDATE RESTRICT`.
- Index: `(tenant_id, name, id)` for tenant-scoped lists.
- Group F uses the existing table for tenant-scoped management without schema
  changes or automatic seeding. Codes are normalized with NFKC, trimmed and
  uppercased before validating the database's 32-character ASCII code format.
  Names are trimmed. Archived codes stay reserved to the same tenant.
- Warehouses are read directly by the Server Component through the domain
  service. The list takes its total and bounded rows from the same PostgreSQL
  snapshot, with a UUID tie-breaker. Only owners and managers can mutate via
  Server Actions; every write checks the session, origin, locked membership,
  and active context version.

Products and warehouses are archived by changing status to `INACTIVE`. Warehouse
records are not hard-deleted; stock-dependent archival restrictions are deferred
until the Inventory domain exists.

## Timestamp enforcement

The version-controlled `set_updated_at` PostgreSQL trigger function runs before
every update on tenants, products, warehouses, memberships and session tenant
contexts. It restores `created_at` from the old row and
sets `updated_at` to `GREATEST(clock_timestamp(), OLD.updated_at)`. This records
wall-clock update time while preventing clock changes or supplied values from
moving the timestamp backwards. Database enforcement also covers scripts and
future writers that bypass application helpers.

## Migrations

| SQL in [journal order](../../apps/web/drizzle/meta/_journal.json) | Scope |
| --- | --- |
| [0000](../../apps/web/drizzle/0000_initial-schema.sql) | Group A: tenant and catalog tables, keys, constraints and indexes. |
| [0001](../../apps/web/drizzle/0001_updated-at-triggers.sql) | Group A: timestamp function and triggers for the three business tables. |
| [0002](../../apps/web/drizzle/0002_cooing_hellcat.sql) | Group B: five Better Auth tables and identity relationships. |
| [0003](../../apps/web/drizzle/0003_regular_thunderbolts.sql) | Group C: memberships, active context, onboarding receipts and attempts. |
| [0004](../../apps/web/drizzle/0004_tenant-context-triggers.sql) | Group C: timestamp reuse and context version increment. |

Groups D and F consumed existing tables. The [upgrade test](../../apps/web/tests/tenancy/tenancy.integration.test.ts)
checks that introducing Group C keeps existing business rows and does not assign
legacy tenants. See [reversal limits](tenancy.md#migration-reversal-considerations).

Drizzle schema files are the structural source of truth. Drizzle Kit generates
version-controlled SQL and snapshots under `apps/web/drizzle`; custom migration
`0001_updated-at-triggers.sql` owns the trigger function and triggers. Apply
migrations with `db:migrate`. Never use `drizzle-kit push` for shared or
production databases, and never edit an already-applied migration.

## Docker databases

- `postgres` uses the preserved `postgres_data` named volume and publishes only
  to host loopback for development tools.
- The web container connects to `postgres:5432` through Compose networking.
- `postgres-test` has no published port and stores data on an ephemeral `tmpfs`.
  Tests refuse to reset any URL whose host is not local/`postgres-test` or whose
  database name is not exactly `makhzan_test`.
- GitHub Actions uses a separate ephemeral PostgreSQL 16 service and synthetic
  credentials; it never connects to development or production databases.

## Integration coverage

The real PostgreSQL suite resets only the guarded test database, applies every
migration, and verifies table creation, constraints, indexes, triggers, UUID
defaults, required fields, tenant-scoped SKU and warehouse uniqueness,
cross-tenant SKU reuse, foreign keys, deletion restriction, tenant-filtered
queries, extensible codes, SKU normalization/collisions, and repeated/concurrent
timestamp updates.

Group F adds warehouse service tests to the database suite and localized route
and Server Action tests to the HTTP suite. Browser checks for desktop/mobile
layout, RTL/LTR rendering, keyboard/focus behavior, and interactive lifecycle
flows are **NOT VERIFIED** in a real browser. HTTP and component checks do not
replace those checks.

## Known limitations and deferred decisions

- Tenant filters and service authorization are required in business queries.
  Identity, memberships, and RBAC are implemented; PostgreSQL RLS is deferred.
- Future stock tables must reference products and warehouses with composite
  `(tenant_id, resource_id)` foreign keys.
- Group D uses the existing product table for authorized CRUD and server-side
  queries, without a new migration or automatic seeds. Category/unit lookup CRUD
  is deferred. See [Products architecture](products.md).
- B-tree indexes cover known tenant access patterns. Full-text/trigram search,
  partitioning, replicas, and advanced pooling require measured demand.
- Memberships reference Better Auth's text user identifier without duplicating or
  modifying the authentication schema. Company IDs remain PostgreSQL UUIDs.
