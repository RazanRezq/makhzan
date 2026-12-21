# Makhzan engineering documentation

[Project overview](../README.md) · [Run and verify locally](development/local.md) · [Engineering rules](../AGENTS.md)

This guide describes the application at [`7589b50`](https://github.com/RazanRezq/makhzan/commit/7589b5072019f5c4ed2cc26d12feb44800a5ee77).
For a short review, follow **company entry** from [requirement F3](requirements/README.md)
to the [tenancy decision](decisions/002-tenant-authorization.md), then inspect
the [race and revocation tests](../apps/web/tests/tenancy/tenancy.integration.test.ts).

| Area | Start here | Question answered |
| --- | --- | --- |
| 01 Discovery | [Problem, users and roadmap](discovery/README.md) | What is the business problem and where does the implementation stop? |
| 02 Development | [Methodology and AI assistance](development/methodology.md) · [Developer guide](development/local.md) | How do proposals become reviewed, reproducible changes? |
| 03 Requirements | [Workflows, rules and evidence](requirements/README.md) | Which behaviors are implemented and how are they checked? |
| 04 Architecture | [System map](architecture/README.md) · [Authentication](architecture/authentication.md) · [Tenancy](architecture/tenancy.md) · [Products](architecture/products.md) · [Warehouses](architecture/warehouses.md) | Where is each decision enforced? |
| 05 Database | [Relationships, constraints and migrations](architecture/database.md) | What does PostgreSQL guarantee? |
| 06 Decisions | [ADR index](decisions/README.md) | Which choices were accepted, inferred or only proposed? |
| 07 Journal | [Sprint 01](journal/sprint-01.md) · [Sprint 02](journal/sprint-02.md) · [Sprint 03](journal/sprint-03.md) | How did the scope and evidence change? |
| 08 Quality | [Tests, security and CI](verification/README.md) · [Fixture benchmark](learning/sprint-01.md) · [PostgreSQL measurements](performance/products-postgres.md) | What was measured, and what remains unverified? |
| 09 Deployment | [Release status](deployment/README.md) · [Heroku E1 review](deployment/heroku.md) | Is a hosted environment approved and verified? |

## Reading the evidence

- **Implemented** means present in the referenced source or migrations. **Verified**
  names a check and its scope. A passing job does not establish production safety.
- **Approved** describes a recorded design choice, not necessarily shipped code.
  **Proposed** means a decision or authorization is outstanding.
- **Retrospective** means reconstructed from available artifacts, not a contemporaneous
  sprint log. The numbered requirements and later ADRs are editorial references.
- **NOT VERIFIED** means a result is missing or a scenario was not exercised.
  It is neither a pass nor a diagnosed failure.

Keep dated measurements and verification records as snapshots. Add follow-up
evidence with a commit and run link; do not overwrite a failed run with its fix.
Update the requirements and architecture when behavior changes. Record significant
decisions once and link to them from the journal.
