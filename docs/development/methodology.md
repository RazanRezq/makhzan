# Development methodology and provenance

**Retrospective.** Makhzan uses Sprint and Group labels to organize incremental
work. Groups vary in size: a feature, a security review, a UX refinement or a
deployment study. The available record supports an Agile-inspired development
cycle, not a claim of formal Scrum, fixed timeboxes, ceremonies or velocity.

## From requirement to evidence

| Stage | Observable practice | Example |
| --- | --- | --- |
| Define scope | Identify actors, allowed operations, failure cases and exclusions. | Group A established Products and Warehouses tables without adding their write screens. |
| Analyze and decide | Review business rules before expanding the data model or choosing infrastructure. | The [database decision](../decisions/004-postgresql-integrity.md) resolves the vision draft's open questions about codes and timestamps. |
| Implement a slice | Connect UI, validation, domain service and storage. Keep authority on the server. | [Products](../architecture/products.md) replaced the mock read path without changing the tenant model. |
| Verify | Check behavior at the lowest meaningful layer, then exercise real boundaries. | [Tenancy tests](../../apps/web/tests/tenancy/tenancy.integration.test.ts) race two owners; [HTTP tests](../../apps/web/tests/http/products.http.test.ts) submit compiled actions. |
| Review and integrate | Review scope and migration impact, distinguish local results from hosted checks, and follow up failures separately. | The [audit failure and repair](../journal/sprint-02.md#10-git-and-ci-evidence) are separate from the warehouse change. |
| Reassess | Use measurements and missing evidence to decide what needs attention. | [Query plans](../performance/products-postgres.md) justified an ordering correction; additional indexes remained deferred. |

These are observed patterns, not a claim that every commit followed identical
steps. One commit can cover several Groups, and a single Group can span multiple
commits. Application integration, real-browser acceptance and deployment are
separate outcomes.

## Human direction and AI assistance

The project owner defined requirements and exclusions, reviewed design options,
requested revisions and authorized integration steps. Examples include the
first-company rule, application-owned memberships and the decision to keep
Inventory Core out of Sprint 02. AI tools assisted with design discussion,
implementation, tests, investigation, documentation and running checks.
This reconstruction is also AI-assisted.

Git records changes, not who independently wrote or understood each line. No
percentage of human authorship, independent manual implementation, completed
learning exercise or unrecorded manual test is inferred. A proposed solution
is not proof of approval. A request to run a check is not a test result.

## Source boundaries

Repository history, tracked design artifacts, source, migrations, test files,
dated reports and hosted CI outcomes provide the public evidence. Available
development context informed the grouping and approval history; private
transcripts, account information and configuration values are not reproduced.
The original engineering blueprint was removed in `274f760`; it is not an active
specification. No `Makhzan_Project_Context.md` was found in this checkout or
its reachable Git history.

For repeatable work use the [Docker guide](local.md), [repository rules](../../AGENTS.md)
and [quality checks](../verification/README.md).
