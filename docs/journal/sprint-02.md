# Sprint 02 — Tenant-scoped catalog management

**Retrospective.** Git evidence spans 23 October–6 December 2026. The implementation
reached Warehouses. Group E remains a deployment study; browser acceptance is
tracked separately.

## 1. Sprint Goal

Turn a bilingual catalog prototype into an authenticated workspace where a
person can manage records for one authorized company at a time.

## 2. Scope

| Group | Outcome |
| --- | --- |
| A · Database Foundation | PostgreSQL, Drizzle, catalog constraints and real database tests. |
| B · Authentication and Session Management | Better Auth identity, persisted sessions, logout and security review. |
| C · Multi-tenancy, Company Onboarding and RBAC | Memberships, first-company creation, context switching and subsequent entry UX. |
| D · Database-backed Products Management | Tenant-owned catalog, protected writes, read-only API and measured queries. |
| E · First Cloud Deployment | Phase E1 Heroku staging proposal, followed by Railway staging evaluation and reported preview. [No verified cloud acceptance](../deployment/README.md). |
| F · Database-backed Warehouses Management | [Location catalog and lifecycle actions](../architecture/warehouses.md); no stock changes. |

## 3. Requirements Analysis

The [vision draft](../../Makhzan_Product_Vision.docx) identified three initial
business tables. The access model required separate answers to who signed in,
which companies they belong to and which one the current session is operating
on. An authenticated account alone could not authorize any catalog row.

## 4. Business Rules

[Requirements F1–F6](../requirements/README.md) capture the implemented scope.
Notable edge cases: an inactive membership blocks first-company creation;
a stale edit cannot follow a company switch; an archived warehouse still owns
its code. Catalog writes are limited to OWNER and MANAGER.

## 5. Engineering Design

[Five migrations](../architecture/database.md#migrations) established the
business, identity and access models before the two management screens used
them. Both catalogs authorize under database locks, return one ordered page
and change lifecycle status instead of hard-deleting records.

## 6. Technical Decisions

The [decision records](../decisions/README.md) distinguish approved data and
membership choices from retrospective descriptions of company entry and query
design. Hosting was reviewed separately so that a successful build would not
be interpreted as approval to expose an application.

## 7. Implementation Summary

Group A settled canonical identifiers, extensible category/unit codes and
database timestamps. Group B added sessions and production registration
restrictions. Group C introduced the access boundary, then refined currency
and timezone input and removed unnecessary selection for sole memberships.
Group D replaced demo runtime data. After the E1 study and a build configuration
fix, the audit repair and Group F were integrated separately.

## 8. Challenges and Solutions

| Observed problem | Response and residual limit |
| --- | --- |
| Two onboarding requests can race, or a success response can be lost. | [Serialize per user and persist a receipt](../architecture/tenancy.md#onboarding-and-retry-semantics). A savepoint separates company writes from attempt accounting. Retention policy is still open. |
| A second tab changes company mid-edit. | [Reject stale context](../architecture/README.md#one-edit-two-tabs). This does not detect concurrent edits within the same company. |
| A default page query did not use the expected index order. | Matching `DESC NULLS LAST` reduced the sampled 10k-row median from 2.849 to 0.016 ms. [Query measurements](../performance/products-postgres.md) are not HTTP latency. |
| Next.js evaluated database configuration while collecting pages. | [Build-only handling](../../apps/web/src/server/db/environment.ts) allows a missing URL during compilation; runtime validation is retained. |
| The hosted audit stopped the pipeline. | A [separate dependency change](../verification/README.md#dependency-security) restored the gate before the warehouse push. The failed run remains in the evidence. |

## 9. Testing and Validation

The [Group C record](../verification/group-c-company-selection.md) documents
170 local tests after the UX refinement. The [Group D record](../verification/group-d-products.md)
documents 323. Three [build configuration tests](../../apps/web/src/server/db/environment.test.ts)
bring the next passing baseline to 326. Group F added 7 component, 32 warehouse
database and 5 HTTP cases, reaching [370](../verification/README.md).
These are successive snapshots, not totals to add together.

## 10. Git and CI Evidence

Dates below are Git dates in 2026. Links refer to the corresponding GitHub-hosted
push workflow, not local checks.

| Date | Commit and change | Hosted result |
| --- | --- | --- |
| 23 Oct | `7e2080b` vision draft added | [PASS](https://github.com/RazanRezq/makhzan/actions/runs/39939938573) |
| 23 Oct | `fd2ccb9` Group A | [PASS](https://github.com/RazanRezq/makhzan/actions/runs/39999951133) |
| 25 Oct | `daf142c` Group B | [PASS](https://github.com/RazanRezq/makhzan/actions/runs/40176480549) |
| 25 Oct | `8b3bec0` auth hardening and tooling | [PASS](https://github.com/RazanRezq/makhzan/actions/runs/40193621717) |
| 29 Oct | `3aa12bd` Group C | [PASS](https://github.com/RazanRezq/makhzan/actions/runs/40874375798) |
| 29 Oct | `b7c69cd` onboarding input refinement | [PASS](https://github.com/RazanRezq/makhzan/actions/runs/40876396480) |
| 29 Oct | `605ec20` company selection UX | [PASS](https://github.com/RazanRezq/makhzan/actions/runs/40887886674) |
| 30 Oct | `4ed0707` Group D | [PASS](https://github.com/RazanRezq/makhzan/actions/runs/41053612922) |
| 31 Oct | `c9acbc7` Group E, Phase E1 documentation | [PASS](https://github.com/RazanRezq/makhzan/actions/runs/41181839430) |
| 6 Dec | `ea9ee5e` production build configuration | [FAIL — audit; later checks skipped](https://github.com/RazanRezq/makhzan/actions/runs/47659141186) |
| 6 Dec | `ddfd746` dependency remediation | [PASS · 326 tests](https://github.com/RazanRezq/makhzan/actions/runs/47692146385) |
| 6 Dec | `7589b50` Group F | [PASS · 370 tests](https://github.com/RazanRezq/makhzan/actions/runs/47692464376) |

## 11. Outcomes

A tenant can manage product identities and warehouse locations. The earlier
fixture catalog is no longer a data source for the application. Group F needed
no additional migration.

## 12. Lessons Learned

The same security boundary serves multiple features, but each feature still
needs tests proving that a foreign ID cannot be used. Separating the dependency
repair from the feature made it possible to identify the passing baseline and
the exact test increase attributable to Warehouses.

## 13. Remaining Work

Real-browser and [staging checks](../deployment/README.md) remain outstanding.
Four Moderate findings remain documented. Warehouse restrictions tied to stock
cannot be validated yet. [Sprint 03](sprint-03.md) is analysis only.
