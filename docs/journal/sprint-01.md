# Sprint 01 — Development foundation and Products prototype

**Retrospective.** Implementation evidence spans 14–20 October 2026. Dates
are commit dates, not inferred sprint ceremonies. Group labels organize the
work; Groups C and D share a single integration commit.

## 1. Sprint Goal

Establish a runnable bilingual workspace and exercise one catalog workflow
before adding persistent business data.

## 2. Scope

| Group | Delivered scope |
| --- | --- |
| A | Docker-first development, npm workspace, localized dashboard and responsive navigation. |
| B | Products table and mobile cards, a synthetic service and demo HTTP endpoint. |
| C | Unit/component and real HTTP tests, duplicate SKU exercise and performance measurements. |
| D | GitHub Actions CI, reproducibility guidance and deployment readiness review. |

## 3. Requirements Analysis

The first slice needed to demonstrate searching by SKU/name, combining filters,
sorting, paging and selecting rows in English and Arabic. A bounded fixture
made those interactions reproducible before the tenant and identity models existed.

## 4. Business Rules

The 42 records were synthetic. Stable row IDs distinguished selection from
display positions. Duplicate SKU detection was an algorithm exercise, not
tenant-scoped database enforcement. No quantity, order or session guarantee
can be inferred from the demo.

## 5. Engineering Design

A localized Next.js layout and dashboard hosted an interactive TanStack table.
A server-side service supplied fixtures to the UI and demo route. Docker kept
Linux dependencies and build output separate from host source files.

## 6. Technical Decisions

[ADR 001](../decisions/001-nextjs-fullstack.md) replaced the early separate
NestJS plan with one Next.js application. Redis remained optional. Client-side
catalog operations were acceptable for this fixed input, not an unbounded catalog.

## 7. Implementation Summary

The repository moved from project rules and local services to a running
dashboard, then to an interactive vertical slice. Group C added Vitest and a
compiled Next.js test harness. Group D put checks on pushes and pull requests.

## 8. Challenges and Solutions

- A component test cannot confirm an HTTP method, status or production route
  flag. The harness ran actual servers with the demo flag enabled and disabled.
- Sorting a browser array and rendering a real table cost different amounts.
  The [fixture benchmark](../learning/sprint-01.md) measured the former and
  explicitly excluded network, React rendering and browser paint.

## 9. Testing and Validation

The [Sprint 01 README](https://github.com/RazanRezq/makhzan/blob/469bba732ccc81f018f95414614d9713b6bd0c5a/README.md)
records **20 unit/component + 5 HTTP tests**. The historical workflow also
checked types, lint and a production build. Five development audit findings
were documented at the time; the later audit gate did not yet exist.

## 10. Git and CI Evidence

| Date in 2026 | Git evidence | Hosted push CI |
| --- | --- | --- |
| 14 Oct | `eb3c083` initial rules and blueprint; `5cfc291` local setup; `274f760` removed the blueprint | Workflow not yet present |
| 18 Oct | `ff85172` app, dashboard and architecture decision; `7895dee` demo catalog | Workflow not yet present |
| 20 Oct | [`469bba7`](https://github.com/RazanRezq/makhzan/commit/469bba732ccc81f018f95414614d9713b6bd0c5a) tests, workflow, local guidance and hosting notes | [PASS](https://github.com/RazanRezq/makhzan/actions/runs/39395879792) |

## 11. Outcomes

A reproducible prototype established a reference for the later change in query
ownership. The demo HTTP behavior is historical, not today's API contract.

## 12. Lessons Learned

A fast in-memory sort says little about the cost of transferring every tenant
record. Once the dataset became persistent, the important question changed
from how fast an array sorts to which rows should leave PostgreSQL.

## 13. Remaining Work

At this boundary, durable storage, authentication, tenant isolation and real
catalog writes were still pending. [Sprint 02](sprint-02.md) addresses them.
