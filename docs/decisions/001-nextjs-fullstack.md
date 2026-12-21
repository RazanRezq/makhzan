# ADR 001 — One full-stack Next.js application

**Status:** Approved and implemented. Original decision recorded in `ff85172`;
this retrospective revision distinguishes the architecture from its early preview plan.

## Context and alternatives

The [initial engineering rules](https://github.com/RazanRezq/makhzan/blob/eb3c083ba5435cb49c3a2ff3e85489d7be3d10a0/AGENTS.md)
and the learning workbook described Next.js with a separate NestJS backend.
The project needed to exercise UI, server logic, SQL, testing and deployment
without making two deployments a prerequisite for a first working slice.

## Decision and rationale

Build one App Router application at `apps/web`. Server Components read through
authorized domain services; Server Actions handle suitable UI writes. Use Route
Handlers for actual HTTP contracts, not internal hops. Keep invariants and
transactions in server-only modules. Share types and validation locally until
another workspace needs them. PostgreSQL is the durable store.

One application reduces operational overhead while retaining a server boundary.
A product page and a public-facing HTTP route can use the same business service
without copying authorization and query rules.

## Consequences and trade-offs

UI and server code ship together. Service boundaries depend on code organization
and review rather than process isolation. This provides less practice operating
an independent API service. Stock transactions, locks and idempotency remain
requirements for future operations, not something the framework provides.
Redis and background workers are deferred until a concrete use case warrants
a separate runtime decision.

The original Vercel/managed PostgreSQL preview suggestion was provisional. The
[Heroku proposal](003-heroku-staging.md) concerns hosting only. Neither a health
route from the initial checklist nor a public release is implied by this ADR.

## Evidence

[Original decision](https://github.com/RazanRezq/makhzan/blob/ff851727ebb68804e9e79bb4491bab5f8006cbd8/docs/decisions/001-nextjs-fullstack.md)
· [Application map](../architecture/README.md) · [Products HTTP handler](../../apps/web/src/app/api/products/route.ts)
· [Products Server Actions](../../apps/web/src/features/products/actions.ts).
