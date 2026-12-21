# ADR 005 — Bind company selection to a versioned session

**Status:** Implemented in Sprint 02 Group C, `3aa12bd` and `605ec20`.
Retrospective summary of the selection UX refinement to [ADR 002](002-tenant-authorization.md).

## Context and alternatives

Requiring the chooser on every fresh session adds a step for users with only
one company. Choosing the first result when several are eligible is ambiguous.
Selecting during a GET would allow rendering or prefetch to change state. A
revoked selection is also different from never having made one.

## Decision and rationale

Keep a single selection per authenticated session. Discovery is read-only.
Only an authenticated, origin-checked POST may establish the sole eligible
company when no context exists. Lock and recheck eligibility before writing.
Preserve valid selections without updating them. Require explicit choice for
multiple options or recovery from an invalid context.

Use a database-incremented context version to bind sensitive writes to the
company the user saw. Never accept the version as proof of membership or role.

## Consequences and trade-offs

Tabs in one session share the selection. An old tab must refresh instead of
automatically resubmitting. Independent sessions may choose differently. Direct
visits can require a post-hydration bootstrap; the extra request avoids writes
during rendering. Browser flicker and focus behavior are not proven by HTTP tests.

## Evidence

[Entry service](../../apps/web/src/server/tenants/context.service.ts) ·
[Version trigger](../../apps/web/drizzle/0004_tenant-context-triggers.sql) ·
[Tenancy tests](../../apps/web/tests/tenancy/tenancy.integration.test.ts) ·
[UX verification and limitations](../verification/group-c-company-selection.md).
