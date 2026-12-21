# Makhzan (مخزن)

Makhzan is a bilingual inventory management project for small and medium businesses
in the MENA region. A person can work for several companies. Each company needs
its own product catalog, warehouse codes and permissions, even when two companies
use the same SKU.

**Current scope:** a signed-in user can enter a company workspace, search Products
and Warehouses, and maintain those records if their role allows it. The application
does **not** yet track quantities, receive purchases or fulfill sales. Sprint 03
(Inventory Core) is in analysis and design. There is no verified public release.

[Engineering documentation](docs/README.md) · [Architecture](docs/architecture/README.md) · [Sprint journal](docs/journal/sprint-02.md) · [Run locally](docs/development/local.md)

## What works today

| Workflow | Behavior |
| --- | --- |
| Account and company entry | Email/password sessions, first-company onboarding, explicit selection for multiple companies, and recovery after access loss. Production sign-up is disabled. |
| Company permissions | OWNER and MANAGER can maintain both catalogs. STAFF and VIEWER can browse them. The server checks current membership and role for each operation. |
| Products and Warehouses | Create, edit, archive and reactivate. PostgreSQL handles search, filters, sorting and pagination. New companies start empty. |
| Localization | English and Arabic routes, direction-aware layouts, desktop tables and mobile cards. [Browser sign-off remains incomplete](docs/verification/README.md#verification-limits). |

## Engineering highlights

One **Next.js App Router** application serves React pages, Server Actions and HTTP
routes. TypeScript domain services use Zod, Better Auth, Drizzle and PostgreSQL 16.
The UI uses next-intl, Tailwind, Radix and TanStack Table for Products. Docker
Compose and the npm workspace lockfile keep development and verification aligned.

- **A switch in another tab must not redirect a write.** A form carries the version
  it displayed. The service checks it against the locked session context before
  writing. [Follow the request](docs/architecture/README.md#one-edit-two-tabs).
- **A lost response must not create a second company.** Onboarding serializes
  requests per user and saves a receipt alongside the company and OWNER
  membership. [Transaction and retry rules](docs/architecture/tenancy.md#onboarding-and-retry-semantics).
- **A demo table is not a database strategy.** The first catalog loaded 42 fixtures.
  The current service returns one ordered page. [Measured query plans](docs/performance/products-postgres.md)
  show why matching index order mattered and where substring search still costs time.

## Evidence and development process

At [`7589b50`](https://github.com/RazanRezq/makhzan/commit/7589b5072019f5c4ed2cc26d12feb44800a5ee77),
[GitHub Actions passed](https://github.com/RazanRezq/makhzan/actions/runs/47692464376)
**370 tests** across six suites, plus the audit gate, migration check,
TypeScript, ESLint and production build. Four Moderate audit findings remained.
[Quality evidence and limitations](docs/verification/README.md) distinguish these
results from browser testing and cloud deployment.

The [Sprint 01](docs/journal/sprint-01.md) prototype became a
[tenant-scoped application in Sprint 02](docs/journal/sprint-02.md).
[Inventory Core questions](docs/journal/sprint-03.md) remain open.
Development is AI-assisted: human requirements and approvals, assisted design
and implementation, and observed test outcomes are [documented separately](docs/development/methodology.md).

## Run locally

Use Git and Docker with Compose v2. From a fresh checkout:

```sh
git clone https://github.com/RazanRezq/makhzan.git
cd makhzan
docker compose build web
docker compose up -d --wait postgres
docker compose run --rm --no-deps web npm run db:migrate
docker compose up -d --wait web
```

Register a disposable development account at [English sign-up](http://localhost:3000/en/sign-up)
or [Arabic sign-up](http://localhost:3000/ar/sign-up), then create the first company.
Stop with `docker compose stop web postgres`. See the [developer guide](docs/development/local.md)
for configuration, migrations, test commands and troubleshooting. Read
[AGENTS.md](AGENTS.md) before changing code.
