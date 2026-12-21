# ADR 006 — Query tenant catalogs on the server

**Status:** Implemented in Sprint 02 Groups D and F, `4ed0707` and `7589b50`.
Retrospective explanation based on code and recorded measurements.

## Context and alternatives

Sprint 01 could transfer 42 synthetic rows and let the browser do all the work.
That approach transfers an entire real catalog. Filtering only one fetched
page would instead hide matches and give incorrect global ordering.

## Decision and rationale

Authorize in the service, filter by the active tenant and apply allowlisted
filters and ordering in PostgreSQL. Use a UUID tie-breaker. Count and fetch
the bounded page in the same repeatable-read transaction so that concurrent
writes do not make the two queries describe different snapshots. Server
Components call the services directly. The existing Products GET contract
uses the same service and prohibits shared caching.

## Consequences and trade-offs

Only the requested rows are transferred, but exact counts, deep offsets and
arbitrary substring matches still require database work. Separate requests
do not share a snapshot. Cursor pagination or additional search indexes would
require workload evidence and, for cursors, a different pagination contract.
The Products measurements do not establish warehouse latency.

## Evidence

[Prototype costs](../learning/sprint-01.md) · [Products measurements](../performance/products-postgres.md)
· [Products contract](../architecture/products.md) · [Warehouse service](../../apps/web/src/server/warehouses/warehouse.service.ts)
· [Warehouse integration tests](../../apps/web/tests/db/warehouses.integration.test.ts).
