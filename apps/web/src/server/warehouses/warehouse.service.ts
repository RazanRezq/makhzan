import "server-only";

import { and, asc, count, desc, eq, ilike, or } from "drizzle-orm";
import { ZodError } from "zod";
import { db } from "@/server/db";
import { warehouses } from "@/server/db/schema";
import type { Warehouse } from "@/server/db/schema/warehouses";
import { hasPermission } from "@/lib/tenancy/permissions";
import type { WarehouseErrorCode, WarehouseItem, WarehouseListing } from "@/lib/warehouses/types";
import {
  warehouseCreateSchema,
  warehouseIdSchema,
  warehouseLifecycleSchema,
  warehouseQuerySchema,
  warehouseUpdateSchema,
} from "@/lib/warehouses/validation";
import {
  authenticatedSession,
  lockSession,
  lockedTenantContext,
  TenancyError,
  verifyMutationOrigin,
} from "@/server/tenants/security";
import type { TenantTransaction } from "@/server/tenants/security";

export class WarehouseError extends Error {
  constructor(public readonly code: WarehouseErrorCode) {
    super(code);
    this.name = "WarehouseError";
  }
}

function isDuplicateCode(error: unknown) {
  // Drizzle wraps PostgreSQL errors. Match the exact constraint, not message text.
  for (let depth = 0; depth < 5 && error && typeof error === "object"; depth++) {
    if ("code" in error && error.code === "23505" &&
        "constraint" in error && error.constraint === "warehouses_tenant_code_unique") {
      return true;
    }
    error = "cause" in error ? error.cause : undefined;
  }
  return false;
}

function present({ id, code, name, status, createdAt, updatedAt }: Warehouse): WarehouseItem {
  return { id, code, name, status, createdAt: createdAt.toISOString(), updatedAt: updatedAt.toISOString() };
}

type WarehouseContext = Awaited<ReturnType<typeof lockedTenantContext>>;

async function authorize<T>(
  headers: Headers,
  operation: (tx: TenantTransaction, tenant: WarehouseContext) => Promise<T>,
  options: { write?: boolean; expectedVersion?: number; snapshot?: boolean } = {},
) {
  try {
    const identity = await authenticatedSession(headers);
    if (options.write) verifyMutationOrigin(headers);
    return await db.transaction(async (tx) => {
      await lockSession(tx, identity);
      const tenant = await lockedTenantContext(tx, identity, options.write ? "warehouses.write" : "warehouses.read", {
        expectedVersion: options.expectedVersion,
      });
      return operation(tx, tenant);
    }, options.snapshot ? { isolationLevel: "repeatable read" } : undefined);
  } catch (error) {
    if (error instanceof TenancyError || error instanceof WarehouseError) throw error;
    if (error instanceof ZodError) throw new WarehouseError("INVALID_INPUT");
    if (isDuplicateCode(error)) throw new WarehouseError("DUPLICATE_CODE");
    throw new WarehouseError("UNAVAILABLE");
  }
}

function forWarehouse(tenantId: string, id: string) {
  return and(eq(warehouses.tenantId, tenantId), eq(warehouses.id, id));
}

function requireVersion(tenant: WarehouseContext, expectedVersion: number) {
  if (tenant.version !== expectedVersion) throw new TenancyError("STALE_CONTEXT");
}

export async function listWarehouses(
  headers: Headers,
  input: unknown = {},
  expectedVersion?: number,
): Promise<WarehouseListing> {
  return authorize(headers, async (tx, tenant) => {
    const query = warehouseQuerySchema.parse(input);
    const pattern = `%${query.search.replace(/[\\%_]/g, "\\$&")}%`;
    const where = and(
      eq(warehouses.tenantId, tenant.tenantId),
      query.search ? or(ilike(warehouses.code, pattern), ilike(warehouses.name, pattern)) : undefined,
      query.status === "ALL" ? undefined : eq(warehouses.status, query.status),
    );
    const [{ total }] = await tx.select({ total: count() }).from(warehouses).where(where);
    const pageCount = Math.max(1, Math.ceil(total / query.pageSize));
    const page = Math.min(query.page, pageCount);
    const sortColumns = { name: warehouses.name, code: warehouses.code, createdAt: warehouses.createdAt };
    const sort = query.direction === "asc" ? asc : desc;
    const rows = await tx.select().from(warehouses).where(where)
      .orderBy(sort(sortColumns[query.sort]), asc(warehouses.id))
      .limit(query.pageSize).offset((page - 1) * query.pageSize);
    return {
      items: rows.map(present),
      query: { ...query, page },
      total,
      pageCount,
      contextVersion: tenant.version,
      canWrite: hasPermission(tenant.role, "warehouses.write"),
    };
  }, { expectedVersion, snapshot: true });
}

export async function getWarehouseById(headers: Headers, input: unknown) {
  return authorize(headers, async (tx, tenant) => {
    const { id } = warehouseIdSchema.parse(input);
    const [row] = await tx.select().from(warehouses).where(forWarehouse(tenant.tenantId, id)).limit(1);
    if (!row) throw new WarehouseError("NOT_FOUND");
    return present(row);
  });
}

export async function createWarehouse(headers: Headers, input: unknown) {
  return authorize(headers, async (tx, tenant) => {
    const { expectedVersion, ...fields } = warehouseCreateSchema.parse(input);
    requireVersion(tenant, expectedVersion);
    const [row] = await tx.insert(warehouses).values({ ...fields, tenantId: tenant.tenantId }).returning();
    return present(row);
  }, { write: true });
}

async function updateRow(
  tx: TenantTransaction,
  tenantId: string,
  id: string,
  fields: Partial<Pick<Warehouse, "name" | "code" | "status">>,
) {
  const [row] = await tx.update(warehouses).set(fields).where(forWarehouse(tenantId, id)).returning();
  if (!row) throw new WarehouseError("NOT_FOUND");
  return present(row);
}

export async function updateWarehouse(headers: Headers, input: unknown) {
  return authorize(headers, async (tx, tenant) => {
    const { id, expectedVersion, ...fields } = warehouseUpdateSchema.parse(input);
    requireVersion(tenant, expectedVersion);
    return updateRow(tx, tenant.tenantId, id, fields);
  }, { write: true });
}

async function setStatus(headers: Headers, input: unknown, status: Warehouse["status"]) {
  return authorize(headers, async (tx, tenant) => {
    const { id, expectedVersion } = warehouseLifecycleSchema.parse(input);
    requireVersion(tenant, expectedVersion);
    return updateRow(tx, tenant.tenantId, id, { status });
  }, { write: true });
}

export async function archiveWarehouse(headers: Headers, input: unknown) {
  return setStatus(headers, input, "INACTIVE");
}

export async function reactivateWarehouse(headers: Headers, input: unknown) {
  return setStatus(headers, input, "ACTIVE");
}
