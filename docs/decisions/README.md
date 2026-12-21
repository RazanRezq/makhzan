# Architecture decision records

IDs 001–003 retain the original records and paths. IDs 004–006 are retrospective
records of choices already reflected in the code. Their numbers are not decision
dates. An accepted design does not by itself prove operational readiness.

| ADR | Status | Main evidence |
| --- | --- | --- |
| [001 · One full-stack Next.js application](001-nextjs-fullstack.md) | Approved, implemented | `ff85172` · Sprint 01 Group A |
| [002 · Application-owned memberships and RBAC](002-tenant-authorization.md) | Approved, implemented | `3aa12bd` · Sprint 02 Group C |
| [003 · Heroku staging](003-heroku-staging.md) | Proposed, unresolved | `c9acbc7` · Sprint 02 Group E, Phase E1 |
| [004 · PostgreSQL catalog integrity](004-postgresql-integrity.md) | Approved design, implemented; retrospective ADR | `fd2ccb9` · Group A |
| [005 · Session-scoped company entry](005-company-entry.md) | Implemented; retrospective ADR | `3aa12bd`, `605ec20` · Group C |
| [006 · Server-side catalog queries](006-catalog-queries.md) | Implemented; retrospective ADR | `4ed0707`, `7589b50` · Groups D and F |

[Inventory Core](../journal/sprint-03.md) has open questions, not an accepted
implementation ADR. Future decisions should name their status, context, documented
alternatives, rationale, consequences and supporting evidence. Link superseding
decisions rather than silently changing the historical choice.
