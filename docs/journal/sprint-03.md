# Sprint 03 — Inventory Core

**Analysis and design only — Group A, phases A1–A3.** The project owner's
design update approves the document-based approach (Option B). The policies
and domain entities below are proposed, not approved database design or
completed implementation. No Inventory Core implementation has started.

## 1. Sprint Goal

Define how to answer “how much of this product is in this warehouse, and why?”
without losing changes to concurrent requests or counting a retry twice.

## 2. Scope

The starting point is [Sprint 02](sprint-02.md): authorized tenants, product
identities and warehouse locations. The [current schema](../architecture/database.md)
contains no stock balances, movements or order tables. The role matrix names
inventory capabilities but does not implement them.

Stock reservations are deferred from the initial Inventory Core scope.

## Group A design progress

| Phase | Current design output | Status |
| --- | --- | --- |
| A1 — Business Domain Analysis and User Workflows | Document-based, multi-line inventory operations and conceptual user workflows. | Option B approved; detailed workflows remain under analysis. |
| A2 — Business Rules Identification and Modeling | BR-01–BR-07 below. | Proposed policies; detailed semantics require approval. |
| A3 — Domain Modeling and Entity Relationships | Four conceptual domain entities and their relationships. | Proposed model; physical database design pending. |

## 3. Requirements Analysis

Use the [vision's example](../../Makhzan_Product_Vision.docx) as a design check.
If a product has 12 units in one location and 8 in another, taking 3 from the
first should leave 9 and 8. A retry of the same intent must not reduce 9 to 6.
This is an illustrative expected result, **not an executed test**.

**Approved decision: Document-Based Inventory System (Option B).** Inventory
operations are organized around documents containing multiple lines, rather
than requiring a separate document for each item movement. This establishes
the business operation boundary; it does not prescribe storage or posting logic.

Proposed user workflow (A1): prepare a multi-line draft, review its contents,
post the document to change stock, and inspect balances and movement history.
Cancel an unposted draft or use a separate reversal document to correct a
posted operation. A direct transfer would move stock between two warehouses
without a reservation or in-transit workflow. These details depend on A2 approval.

## 4. Business Rules

### A2 — Proposed business policies

| ID | Proposed policy | Details still to resolve |
| --- | --- | --- |
| BR-01 | Prevent negative stock. | Confirm initial strict policy versus the existing future tenant override in AGENTS.md. |
| BR-02 | Decimal quantity precision according to units of measure. | Unit-specific scales, validation and rounding within the existing numeric(14,3) requirement; unit codes alone do not define precision. |
| BR-03 | Draft, Posted and Cancelled document lifecycle. | Allowed transitions, editing boundaries and cancellation semantics. |
| BR-04 | Reversal documents and immutable movement history. | Original-document linkage, full/partial reversal and duplicate reversal rules. |
| BR-05 | Direct warehouse transfers for the initial release. | Source/destination validation and paired movement semantics; in-transit workflow deferred. |
| BR-06 | Stock-dependent product and warehouse archival restrictions. | Exact blocking conditions and coordination with posting. |
| BR-07 | Separate creation, posting and reversal permissions. | Role assignments and permission names; no change to the existing permission matrix yet. |

### Standing engineering constraints

The following are standing [engineering constraints](../../AGENTS.md), not
evidence that an inventory module exists:

- Scope balances to tenant, product and warehouse. Quantities use `numeric(14,3)`.
  Do not store a single editable quantity on a product.
- Lock the balance row before changing it. Write the signed movement and resulting
  balance in the same transaction. Keep the ledger append-only; correct mistakes
  with new movements. Reject negative stock unless tenant policy permits it.
- Persist the operation identifier, fingerprint and result atomically. A retry
  must not move stock again. Check tenant, actor and permission on the server.
- Current guidance names receipts, sales, adjustments, transfers and returns.
  The purchase and sales state machines in AGENTS.md are future constraints,
  not a commitment to deliver all those workflows in Sprint 03.

## 5. Engineering Design — A3 conceptual domain model

| Proposed entity | Responsibility |
| --- | --- |
| Inventory Document | Business intent, lifecycle and grouping of inventory operations. |
| Document Line | Individual product and quantity intent within a document. |
| Stock Balance | Current quantity for a tenant/product/warehouse combination. |
| Stock Movement | Immutable signed stock change, resulting balance and traceability to its origin. |

Proposed conceptual relationships (not a physical ERD or migration contract):

```mermaid
flowchart TD
    Document[Inventory Document] -->|contains multiple| Line[Document Line]
    Line -->|posting produces| Movement[Stock Movement]
    Movement -->|changes| Balance[Stock Balance]
    Product[Existing Product] --> Line
    Product --> Balance
    Warehouse[Existing Warehouse] --> Balance
```

A draft would not yet have movements; a direct transfer line may produce
outbound and inbound movements. All business entities must remain tenant-scoped.

**Transaction and database design pending.** The existing composite catalog
keys can support same-tenant references. A row lock alone cannot lock a
balance row that does not exist yet. The first-write case therefore needs a
concurrency decision. A transfer also needs a consistent locking order.
No storage layout or algorithm for these cases has been approved here.

## 9. Testing and Validation

Illustrative future acceptance cases (formal acceptance criteria remain pending): race two requests for the last unit; replay one
operation after a lost response; reject key reuse with changed details; roll
back a failed ledger insert; reject a warehouse in another tenant. **Not run.**
The [370-test baseline](../verification/README.md) predates Inventory Core.

## 13. Remaining Work

Approve the proposed business policies and conceptual model, then develop the
database design, transaction/locking and idempotency design, and formal acceptance
criteria. Resolve first-write concurrency, document-wide atomicity, quantity
precision, reversal behavior and archival restrictions before approving migrations.
Stock reservations remain deferred. No Sprint 03 implementation commit or CI
result is claimed.
