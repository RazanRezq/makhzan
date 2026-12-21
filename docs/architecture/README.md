# Application architecture

Makhzan is a **modular monolith**. One [Next.js workspace](../../apps/web/README.md)
contains browser components and the server application. Modules share PostgreSQL
and a release boundary; they are not separate network services.
[ADR 001](../decisions/001-nextjs-fullstack.md) records why.

```mermaid
flowchart LR
    Browser --> Page[Localized Server Component]
    Browser --> Action[Server Action]
    Client[HTTP client] --> API[GET /api/products]
    Browser --> Auth[Better Auth routes]
    Page --> Domain[Products or Warehouses service]
    Action --> Domain
    API --> Domain
    Domain --> Guard[Session, tenant and permission checks]
    Guard --> Identity[Better Auth]
    Auth --> Identity
    Identity --> DB[(PostgreSQL 16)]
    Guard --> DB
    Domain --> SQL[Drizzle queries in authorized transaction]
    SQL --> DB
```

The diagram shows catalog paths. Company entry is a separate [bootstrap flow](../requirements/README.md#company-entry-workflow):
users must discover their memberships before they can have an active tenant.
Only Products has an explicit catalog HTTP endpoint. Neither page fetches its
own application over HTTP.

## Module boundaries

| Location within the web workspace | Responsibility | Boundary |
| --- | --- | --- |
| [app](../../apps/web/src/app) · [i18n](../../apps/web/src/i18n) | Localized routes, layouts, loading/error states and API handlers. | The [proxy](../../apps/web/src/proxy.ts) routes locales, not permissions. Each protected entry needs its own checks. |
| [components](../../apps/web/src/components) · [features](../../apps/web/src/features) | Dashboard shell, forms, table/card interactions and feature-specific Server Actions. | Local UI state and permission-aware controls are not authorization. Actions call services and refresh after success. |
| [lib](../../apps/web/src/lib) | Zod input contracts, code normalization, types and policy definitions. | Client validation is advisory; the server validates again. |
| [server/auth](../../apps/web/src/server/auth) | Better Auth configuration and session retrieval. | Identity is independent of company access. |
| [server/tenants](../../apps/web/src/server/tenants) | Onboarding, selected company, role changes, origin and transaction guards. | Membership status and the selected tenant are checked in PostgreSQL. |
| [server/products](../../apps/web/src/server/products) · [server/warehouses](../../apps/web/src/server/warehouses) | Authorized business queries and catalog mutations. | Each module constrains ownership and returns selected fields. Demo fixtures are not runtime storage. |
| [server/db](../../apps/web/src/server/db) · [drizzle](../../apps/web/drizzle) | Node PostgreSQL pool, typed schemas, constraints, migrations and trigger SQL. | Shared storage, not an alternative public API. |

## One edit, two tabs

1. Tab A renders the Products page for one company. The layout and page share
   [request-local render intent](../../apps/web/src/server/tenants/page-access.ts).
   The service checks the displayed context version before reading rows.
2. Tab B switches companies in the same session. PostgreSQL increments the
   [context version](../../apps/web/drizzle/0004_tenant-context-triggers.sql).
3. Tab A submits its old form. The [action](../../apps/web/src/features/products/actions.ts)
   calls the [service](../../apps/web/src/server/products/product.service.ts),
   which verifies the session, origin, permission and version in the write path.
   The old intent fails with `STALE_CONTEXT`. It is not retried in the new company.
4. Even a matching version cannot authorize a revoked member or a foreign UUID.
   The service rechecks membership and scopes the update by tenant **and** ID.

This protects company intent, not simultaneous edits of one product in the same
company. See [Products concurrency limits](products.md#verification-and-limitations)
and [compiled action tests](../../apps/web/tests/http/products.http.test.ts).

## Warehouse path

See [Warehouses management](warehouses.md) for the full module contract,
authorization, lifecycle rules and verification evidence.

The localized Warehouses page calls [listWarehouses](../../apps/web/src/server/warehouses/warehouse.service.ts).
The [query schema](../../apps/web/src/lib/warehouses/validation.ts) defaults to
name ascending, page 1, 25 rows. A count and ordered page use one repeatable-read
snapshot. Search treats wildcard characters literally. Sorting is restricted to
name, code or creation time, then UUID. [Actions](../../apps/web/src/features/warehouses/actions.ts)
choose archive or reactivate server-side; callers cannot inject a status or
tenant. [Storage and deferred stock checks](database.md#warehouses) explain
why archive does not mean deletion.

For the common read strategy see [ADR 006](../decisions/006-catalog-queries.md)
and the [Products UI notes](../../apps/web/src/features/products/README.md).
For identity and authorization see [authentication](authentication.md) and
[tenant architecture](tenancy.md).
