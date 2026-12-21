# Products UI

The Sprint 01 Group B prototype processed 42 synthetic records in memory. That
design is historical; see the [original measurements](../../../../../docs/learning/sprint-01.md).

Today the server returns a tenant-scoped page. The table reflects URL query state;
it does not filter the current page as if it were the whole catalog. Selection
applies to loaded rows only. Mutations pass through [Server Actions](actions.ts)
to the [Products service](../../server/products/product.service.ts).

See the [query and authorization contract](../../../../../docs/architecture/products.md)
and [PostgreSQL measurements](../../../../../docs/performance/products-postgres.md).
