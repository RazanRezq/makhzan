# Requirements and business rules

**Retrospective traceability map at `7589b50`.** IDs below are reading aids, not
historical ticket numbers. A company is a tenant. A membership assigns a role
inside one tenant. An active context identifies which membership a session is
using; it is never itself a grant of access.

## Functional requirements

| ID | Implemented acceptance condition | Enforcement | Evidence |
| --- | --- | --- | --- |
| F1 Identity | A valid email/password session can enter the access flow. Expired, forged and logged-out sessions cannot read protected data. Public production registration is closed. | [Auth options](../../apps/web/src/server/auth/options.ts) · [environment policy](../../apps/web/src/server/auth/environment.ts) | [Auth tests](../../apps/web/tests/auth/auth.integration.test.ts) |
| F2 First company | A new user supplies a name, supported currency and timezone. A successful request creates exactly one tenant, OWNER membership, context and receipt. Changed input with a reused operation ID fails. | [Onboarding](../../apps/web/src/server/tenants/onboarding.service.ts) | [Retry and rollback tests](../../apps/web/tests/tenancy/tenancy.integration.test.ts) |
| F3 Workspace entry | Preserve a valid choice. With no prior choice, select the sole eligible company by authenticated POST or ask when several qualify. Never silently replace a revoked choice. | [Context service](../../apps/web/src/server/tenants/context.service.ts) | [HTTP entry tests](../../apps/web/tests/http/products.http.test.ts) · [switcher tests](../../apps/web/src/features/tenancy/components/company-selection.test.tsx) |
| F4 Membership | Only an authorized OWNER can change an existing membership through the internal service. Concurrent demotions cannot leave a tenant without an active OWNER. | [Membership service](../../apps/web/src/server/tenants/membership.service.ts) | [OWNER race tests](../../apps/web/tests/tenancy/tenancy.integration.test.ts) |
| F5 Products | Browse, create, edit, archive and reactivate tenant products. Reject duplicate canonical SKUs in one tenant; allow reuse across tenants. Search SKU/name and filter category/status. | [Products service](../../apps/web/src/server/products/product.service.ts) | [Products tests](../../apps/web/tests/products/products.integration.test.ts) |
| F6 Warehouses | Maintain code and name, search both, filter by status and archive/reactivate without deletion. Archived codes stay reserved within their tenant. | [Warehouse service](../../apps/web/src/server/warehouses/warehouse.service.ts) | [Database tests](../../apps/web/tests/db/warehouses.integration.test.ts) · [component tests](../../apps/web/src/features/warehouses/components/warehouses-table.test.tsx) |

## Role boundaries

| Capability within the active company | OWNER | MANAGER | STAFF | VIEWER |
| --- | :---: | :---: | :---: | :---: |
| Read Dashboard, Products and Warehouses | Yes | Yes | Yes | Yes |
| Maintain either catalog, including lifecycle changes | Yes | Yes | No | No |
| Change member role/status through the internal service | Yes | No | No | No |

The [permission matrix](../../apps/web/src/lib/tenancy/permissions.ts) also names
future resources. There is no public member-management interface, invitation flow,
billing or stock operation. [Permission tests](../../apps/web/src/lib/tenancy/permissions.test.ts)
check policy separately from route and database behavior.

## Company entry workflow

```mermaid
flowchart TD
    A[Protected workspace] --> B{Valid session?}
    B -- No --> C[Localized sign-in]
    B -- Yes --> D{Valid current selection?}
    D -- Yes --> E[Dashboard]
    D -- No --> F{Eligible memberships}
    F -- None --> G{Any membership or creation receipt?}
    G -- No --> H[Offer first-company form]
    G -- Yes --> I[No access: contact owner]
    F -- Several --> J[Require explicit selection]
    F -- One --> K{Previous context exists?}
    K -- Yes --> J
    K -- No --> L[Authenticated entry POST]
    J --> M[Validate choice and version on POST]
    M -- Authorized --> E
    L -- Still eligible --> E
```

Eligibility requires **both** active membership and active tenant. The chart
shows successful entry paths; invalid mutations fail closed. Discovery during a
GET never creates context. The server rechecks eligibility under locks before
writing. A user with an inactive membership cannot use onboarding to create a
replacement company. See [tenancy](../architecture/tenancy.md).

## Non-functional requirements

| ID | Required property | How it is assessed |
| --- | --- | --- |
| N1 Isolation | No client-supplied ownership, stale-tab writes or shared authorization cache. Foreign catalog IDs must not reveal existence. | [Lock and authorization boundary](../../apps/web/src/server/tenants/security.ts), F3–F6 integration tests and private [API responses](../../apps/web/src/app/api/products/route.ts). |
| N2 Integrity | Keep tenant keys unique after normalization, preserve creation time and prevent backwards update timestamps. | [Constraints and triggers](../architecture/database.md) and [concurrent database tests](../../apps/web/tests/db/schema.integration.test.ts). |
| N3 Query correctness | Filter and sort the full tenant result before paging. Return at most 100 rows with deterministic ties and a matching count. | F5–F6 tests and [query measurements](../performance/products-postgres.md). No end-to-end latency target is established. |
| N4 Localization and access | English LTR, Arabic RTL, Western digits, keyboard access, visible focus, touch targets and responsive layouts. | [Message parity](../../apps/web/src/i18n/messages.test.ts), component and HTTP checks. [Real-browser evidence is incomplete](../verification/README.md#verification-limits). |
| N5 Reproducibility | One lockfile, isolated test database, reviewed migrations and a production build in CI. | [Workflow](../../.github/workflows/ci.yml) and [verification evidence](../verification/README.md). |

Future stock invariants and undecided workflow semantics are tracked in
[Sprint 03](../journal/sprint-03.md), not counted as accepted functionality.
