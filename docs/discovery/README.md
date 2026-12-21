# Product discovery and roadmap

**Retrospective synthesis.** The [vision draft](../../Makhzan_Product_Vision.docx)
is dated 21 October 2026 and entered Git on 23 October. It describes a product
direction and learning objectives, not validated customer research.

## Problem and objectives

A small business needs a consistent answer to three different questions:
*Which item is this? Where can we store it? How much is there?* A company sharing
a service with other businesses must get answers only for its own records. Its
Arabic- and English-speaking staff should be able to work against the same catalog.

Makhzan currently answers the first two questions. For example, two businesses
can each define SKU `MED-001`. Within one business the SKU identifies a product,
not an amount. If 12 units sit in one warehouse and 8 in another, a single
quantity on that product cannot explain where the 20 units are. Those numbers
illustrate the vision, not seeded records or a working stock screen.

The portfolio objective is to demonstrate the decisions behind a full-stack
system: data modeling, authorization, concurrency, measurement and repeatable
verification. There is no claim of production adoption, user interviews, service
levels or completed commercial launch.

## Users and present scope

An OWNER establishes the company. An OWNER or MANAGER can maintain both catalogs.
STAFF and VIEWER can inspect them. The broader role descriptions in
[AGENTS.md](../../AGENTS.md) include future operational duties. See the
[implemented permissions](../requirements/README.md#role-boundaries) before
inferring access from a role name.

| Milestone | Evidence and boundary |
| --- | --- |
| [Sprint 01](../journal/sprint-01.md) | Bilingual dashboard, bounded Products prototype, development environment and CI. No durable customer catalog. |
| [Sprint 02](../journal/sprint-02.md) | Database, identity, company access, Products and Warehouses implemented. Heroku proposal and subsequent Railway evaluation; no verified cloud acceptance. |
| [Sprint 03](../journal/sprint-03.md) | Group A phases A1–A3: document-based approach approved; business policies and domain model proposed. Stock reservations deferred. No implementation yet. |
| Beyond the current scope | Suppliers, purchasing, sales, reports, billing and invoice extraction are direction, not scheduled deliveries. Invitations, recovery and public sign-up remain separate gaps. |

## How the plan changed

The [ten-week workbook](../../Inventory_SaaS_10_Week_Plan.xlsx) mixed learning
exercises with delivery targets, including NestJS, early stock movements and a
week-four launch. Its status cells do not track the shipped system. The project
adopted [one Next.js application](../decisions/001-nextjs-fullstack.md) and
implemented company isolation and catalog management before stock operations.
The vision's mock catalog and proposed three-table model were accurate for that
draft; use the [current data model](../architecture/database.md) for implementation.

The roadmap is ordered by evidence and dependencies, not by the workbook's dates.
[Deployment readiness](../deployment/README.md) is tracked independently of feature progress.

**Known UI discrepancy:** the [Overview copy](../../apps/web/messages/en.json)
still describes Products as upcoming. The [navigation](../../apps/web/src/lib/navigation.ts)
and [HTTP tests](../../apps/web/tests/http/products.http.test.ts) show that
Products and Warehouses are available. The overview itself does not report live
inventory metrics.
