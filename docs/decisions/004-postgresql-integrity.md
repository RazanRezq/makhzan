# ADR 004 — Enforce catalog integrity in PostgreSQL

**Status:** Approved in Sprint 02 Group A and implemented in `fd2ccb9`.
Retrospective record of the Phase A1 review and Phase A2 implementation.

## Context and alternatives

The [vision draft](../../Makhzan_Product_Vision.docx) left three questions open:
which identifiers a business may use, which values must be unique, and who
updates timestamps. Fixed values from demo fixtures would constrain unrelated
businesses. The design review also considered reference tables and centralized
application-managed timestamps.

## Decision and rationale

Use PostgreSQL 16 and Drizzle with reviewed SQL migrations. Generate tenant,
product and warehouse UUIDs in PostgreSQL. Tenant-local uniqueness remains
enforceable when concurrent requests both pass application validation.

Normalize SKU input before final validation; store canonical uppercase printable
ASCII with single internal spaces. For example, `ＡＢ-1` and `ab-1` normalize to
the same `AB-1`. Reject a collision within a tenant. Category and unit identifiers
are extensible validated codes, not fixture enums. Database checks protect
canonical storage even outside the UI.

Use a database trigger to preserve creation time and record nondecreasing wall
time. An application helper cannot cover SQL writers that do not call it.
Version-control trigger SQL alongside generated migrations.

## Consequences and trade-offs

Original SKU formatting is lost. Codes do not guarantee category existence or
unit convertibility. Timestamp equality is possible at millisecond precision:
`updated_at` is not a monotonic edit counter. Trigger behavior requires PostgreSQL
integration tests, not just TypeScript checks.

## Evidence

[Database model and migration map](../architecture/database.md) ·
[Normalization](../../apps/web/src/lib/products/product-codes.ts) ·
[Database tests](../../apps/web/tests/db/schema.integration.test.ts) ·
[Group A CI](https://github.com/RazanRezq/makhzan/actions/runs/39999951133).
