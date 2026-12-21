# Deployment and release status

**No verified public release at `7589b50`.** CI builds and tests the application.
It does not publish it. A provider proposal, a build attempt and an accepted
deployment are different records.

| Evidence | What it establishes |
| --- | --- |
| [ADR 001](../decisions/001-nextjs-fullstack.md) | Vercel and managed PostgreSQL were an early preview suggestion, not a binding choice. |
| [ADR 003](../decisions/003-heroku-staging.md) and [Heroku Phase E1](heroku.md) | The October review proposed a limited-access demo. Its estimates, credits, assumptions and security gates need revalidation before approval. |
| Railway staging evaluation (after Heroku E1) | A deployment preview was previously reported reachable during the Railway evaluation. This is historical reported evidence of a preview, not verified cloud acceptance, runtime security or persistence. Later deployment/build problems were reported. |
| Railway integration safeguard (6 December 2026) | The project owner confirmed automatic deployment from `main` disabled before Sprint 02 finalization. This was a user-confirmed condition for those pushes, not an independent provider inspection or a guarantee of current settings. |
| [Build configuration change](../../apps/web/src/server/db/environment.ts) · `ea9ee5e` | A missing or blank database URL is tolerated only during production page collection/build. The placeholder is deliberately unreachable. Invalid nonempty URLs still fail. Runtime still requires valid database configuration. |
| [Passing Group F job](https://github.com/RazanRezq/makhzan/actions/runs/47692464376) | The application compiled and passed automated checks in CI, not on a hosting provider. |

Heroku E1 remains a historical proposal, not an implemented Heroku deployment.
Railway was subsequently evaluated for staging, but the preview does not establish
an approved production hosting decision. Its deployed SHA, migration state,
runtime configuration and full smoke-test evidence remain unconfirmed. No new
deployment or cloud acceptance check was performed for this documentation work.

## Before authorizing a first release

- Select the provider, region, exposure, budget and synthetic-data policy. Confirm
  the actual Node/npm runtime, platform port and root workspace build/start
  commands. The [Dockerfile](../../apps/web/Dockerfile) is development-only.
- Configure separate PostgreSQL, verified transport, connection limits, private
  secrets and trusted HTTPS origins. Establish and test the ingress boundary
  for client IPs and cookies. Keep public registration and test mode off.
- Approve an operator-only way to provision initial access. Define a controlled
  migration step, backup and restore procedure, rollback conditions and health
  checks. These are release requirements, not shipped deployment tooling.
- Record a candidate SHA, hosted CI run and platform-specific smoke results for
  authentication, company switching, permissions, both catalogs, persistence,
  failure handling and recovery. Verify Arabic and English in real browsers.

The [E1 checklist](heroku.md#lightweight-operations-and-acceptance) is a historical
starting point. Warehouses arrived after that review. There is no requirement
for Redis, a worker or persistent web-server files in the current application.
