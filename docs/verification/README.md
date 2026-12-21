# Testing, security and CI evidence

**Baseline:** [`7589b50` hosted job](https://github.com/RazanRezq/makhzan/actions/runs/47692464376/job/146217830490),
6 December 2026. The table records the completed Sprint 02 run. It is not a
fresh execution for this documentation revision.

| Suite | Passed | Main evidence |
| --- | ---: | --- |
| Unit and component | 117 | [Vitest configuration](../../apps/web/vitest.unit.config.mts), [locale parity](../../apps/web/src/i18n/messages.test.ts), [warehouse controls](../../apps/web/src/features/warehouses/components/warehouses-table.test.tsx), validation and UI states |
| PostgreSQL integration | 45 | [13 schema cases](../../apps/web/tests/db/schema.integration.test.ts) and [32 warehouse cases](../../apps/web/tests/db/warehouses.integration.test.ts), including concurrent creation and foreign IDs |
| Authentication | 16 | [Registration, cookies, expiry, logout, origins and rate limiting](../../apps/web/tests/auth/auth.integration.test.ts) |
| Tenancy and RBAC | 50 | [Upgrade preservation, retries, revocation, switches and final OWNER races](../../apps/web/tests/tenancy/tenancy.integration.test.ts) |
| Products | 79 | [Normalization, concurrency, isolation, lifecycle and query semantics](../../apps/web/tests/products/products.integration.test.ts) |
| HTTP | 63 | [Production server harness](../../apps/web/tests/http/products.http.test.ts): localized routes, API, compiled Server Actions, session and catalog boundaries |
| **Total** | **370** | All six suites passed. Counts describe executed cases, not coverage percentages. |

## Pipeline and test design

The [CI workflow](../../.github/workflows/ci.yml) runs on push and pull request.
It uses read-only repository permissions, Node from [.nvmrc](../../.nvmrc), npm
download caching keyed by the [root lockfile](../../package-lock.json) and a
PostgreSQL 16 service. It does not deploy.

1. Install with `npm ci`, run the full audit at the High threshold and check
   Drizzle migration consistency. All three passed at the baseline.
2. Run TypeScript, ESLint and the first five suites. Guarded integration tests
   use a disposable local test database. The [tenancy suite](../../apps/web/tests/tenancy/tenancy.integration.test.ts)
   also verifies upgrade from Group B. A migration consistency check alone
   would not exercise the SQL or prove that existing rows survive.
3. Build for production, then run HTTP integration tests. The harness creates
   an isolated build, starts real servers on loopback ports and removes its
   generated artifacts on teardown. The named build and HTTP steps both passed.

Run database suites sequentially because they reset test schemas. See the
[Docker commands](../development/local.md#verification). The hosted job provides
a test database URL. The separate local no-URL production build was reported
passing during Group F verification; it is not a dedicated CI step.

## Dependency security

The [failed job](https://github.com/RazanRezq/makhzan/actions/runs/47659141186/job/146112406557)
stopped at the audit, before migration, type, lint, tests or build. The
[remediation](https://github.com/RazanRezq/makhzan/commit/ddfd746e0385c639f6d6e50f3e473a0f1855c092)
updated the dev-only ESLint dependency `cross-spawn` from 7.0.6 to 7.1.2
and included compatible Next.js and lint-chain updates. The [326-test run](https://github.com/RazanRezq/makhzan/actions/runs/47692146385)
passed before Warehouses was integrated. The gate stayed at
`npm audit --audit-level=high`.

The December integration review recorded **zero High/Critical and four Moderate
entries**, not zero vulnerabilities. Audit results are time-dependent.

The 25 October 2026 review found four moderate audit entries in one dependency
chain: `drizzle-kit` → `@esbuild-kit/esm-loader` → `@esbuild-kit/core-utils` →
`esbuild@0.18.20`. Both the full audit and `npm audit --omit=dev` reported them at review time:
Better Auth declares Drizzle Kit as an optional peer, keeping the tool in npm's
production dependency graph.

[GHSA-67mh-4wv8-2f99](https://github.com/evanw/esbuild/security/advisories/GHSA-67mh-4wv8-2f99)
affects esbuild's development HTTP server. The installed legacy loader uses
esbuild's transform API; Makhzan serves requests through Next.js and does not
invoke that esbuild server. No affected runtime request path was identified in
this configuration. The vulnerable package remains installed, including in the
development Docker image; this is not a clean audit or a claim that every future
use is safe. Do not start an affected esbuild development server.

No advisory is suppressed and no optional dependency is omitted to obtain a
clean report. npm's offered fix is a breaking Drizzle Kit downgrade to 0.18.1,
so it has not been applied. Reassess when a compatible upstream fix is available.

## Verification limits

| Area | Status and missing evidence |
| --- | --- |
| [Company selection](group-c-company-selection.md) | Browser automation blocked by execution policy. No scenario-level manual results recorded. Multiple companies and revocation were not manually exercised. **NOT VERIFIED** in browser. |
| [Products](group-d-products.md) and [Warehouses](../architecture/warehouses.md#verification-and-limitations) | **NOT VERIFIED** in real browsers for desktop/mobile layout, focus, Arabic RTL, English LTR and interactive lifecycle flows. HTTP and jsdom do not establish these outcomes. |
| Performance | [PostgreSQL samples](../performance/products-postgres.md) are single-client query timings, not production capacity or end-to-end response times. |
| Deployment | [Staging acceptance](../deployment/README.md) is independent of the production build. No verified public release or recovery drill. |

A later manual result should identify the commit, scenario, locale, browser,
viewport, observed behavior and PASS/FAIL. Do not convert absent evidence into
a pass or bypass an execution policy to fill the gap.
