# ADR 002 — Tenant membership and authorization

**Status:** Approved for Sprint 02 Group C, 27 October 2026; implemented in `3aa12bd`.

## Context and decision

Authentication identifies a person but does not define their authority in a
company. The existing tenant table already owns catalog records.

Makhzan owns companies through the existing `tenants` table. Better Auth owns
identity and sessions. Use custom tenant memberships and centralized resource/action
permissions; do not enable Better Auth's Organization Plugin or create a second
company model. No additional dependency is required.

## Alternative and rationale

The Organization Plugin supports schema mapping and custom roles, but the installed
1.7.12 company-creation path does not wrap company, member, and session changes in
one transaction. Its final-owner guards also need concurrency coordination for our
requirements. A small application-owned service provides those invariants directly.
The trade-off is that Makhzan maintains the membership rules and their tests.

## Consequences and trade-offs

The approved design adds memberships, session company selection, successful
onboarding receipts, and authenticated creation-attempt records. Company selection
is shared by tabs in the same session. Context versions reject stale mutations.
Membership and tenant status are always checked against PostgreSQL.

Initial onboarding creates the first company only. Any existing membership or
successful onboarding receipt prevents another creation; additional-company
creation, invitations, custom roles and RLS remain deferred. Catalog mutations
were outside Group C and subsequently implemented in Groups D and F.

## Evidence

[Membership service](../../apps/web/src/server/tenants/membership.service.ts) ·
[Onboarding service](../../apps/web/src/server/tenants/onboarding.service.ts) ·
[Concurrency and authorization tests](../../apps/web/tests/tenancy/tenancy.integration.test.ts).

See [tenant architecture](../architecture/tenancy.md) for constraints, permissions,
locking, retry behavior, tests, and limitations.
