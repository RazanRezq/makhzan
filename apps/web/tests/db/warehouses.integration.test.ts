import path from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { TENANT_ROLES } from "@/lib/tenancy/permissions";
import type { TenantRole } from "@/lib/tenancy/permissions";
import type { AuthSession } from "@/server/auth/auth";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl || process.env.NODE_ENV !== "test") {
  throw new Error("Warehouse tests require NODE_ENV=test and TEST_DATABASE_URL.");
}
const url = new URL(testDatabaseUrl);
if (
  !["postgres:", "postgresql:"].includes(url.protocol) ||
  !["127.0.0.1", "localhost", "postgres-test"].includes(url.hostname) ||
  decodeURIComponent(url.pathname.slice(1)) !== "makhzan_test"
) {
  throw new Error("Refusing to reset a database outside the isolated warehouse test scope.");
}

const base = "http://warehouses.test.local";
const password = "Synthetic-Warehouse-Password-42!";
const pool = new Pool({ connectionString: testDatabaseUrl });
const people = new Map<TenantRole, { headers: Headers; identity: AuthSession }>();
let appPool: Pool | undefined;
let service: typeof import("@/server/warehouses/warehouse.service");
let selectCompany: typeof import("@/server/tenants/context.service").selectCompany;
let tenantA: string;
let tenantB: string;

function person(role: TenantRole = "OWNER") {
  return people.get(role)!;
}

function input(fields: Record<string, unknown> = {}) {
  return { code: "WH-1", name: "Warehouse One", expectedVersion: 1, ...fields };
}

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl;
  process.env.BETTER_AUTH_SECRET = "synthetic-warehouse-test-secret-at-least-32-characters";
  process.env.BETTER_AUTH_URL = base;
  process.env.AUTH_TRUSTED_ORIGINS = base;
  await pool.query("drop schema if exists drizzle cascade; drop schema if exists public cascade; create schema public");
  await migrate(drizzle(pool), {
    migrationsFolder: path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../drizzle"),
  });
  const { auth } = await import("@/server/auth/auth");
  ({ databasePool: appPool } = await import("@/server/db"));
  service = await import("@/server/warehouses/warehouse.service");
  ({ selectCompany } = await import("@/server/tenants/context.service"));

  for (const role of TENANT_ROLES) {
    const email = `warehouse-${role.toLowerCase()}@example.test`;
    const request = (endpoint: string) => new Request(`${base}/api/auth/${endpoint}`, {
      method: "POST",
      headers: { Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, ...(endpoint === "sign-up/email" ? { name: role } : {}) }),
    });
    expect((await auth.handler(request("sign-up/email"))).status).toBe(200);
    const login = await auth.handler(request("sign-in/email"));
    expect(login.status).toBe(200);
    const cookie = login.headers.getSetCookie().map((entry) => entry.split(";", 1)[0]).join("; ");
    const headers = new Headers({ Cookie: cookie, Origin: base });
    const identity = await auth.api.getSession({ headers });
    expect(identity).not.toBeNull();
    people.set(role, { headers, identity: identity! });
  }
});

beforeEach(async () => {
  await pool.query("truncate tenants cascade");
  const { rows } = await pool.query<{ id: string }>(
    "insert into tenants(name,base_currency) values ('Warehouse tenant A','AED'),('Warehouse tenant B','TRY') returning id",
  );
  [tenantA, tenantB] = rows.map(({ id }) => id);
  for (const [role, { headers, identity }] of people) {
    await pool.query("insert into tenant_memberships(tenant_id,user_id,role) values ($1,$2,$3)", [tenantA, identity.user.id, role]);
    await selectCompany(headers, { tenantId: tenantA, expectedVersion: 0 });
  }
  await pool.query("insert into tenant_memberships(tenant_id,user_id,role) values ($1,$2,'OWNER')", [tenantB, person().identity.user.id]);
});

afterAll(async () => {
  await appPool?.end();
  await pool.end();
});

it("starts with an empty catalog and persists normalized creation, edit and status changes", async () => {
  const { headers } = person();
  expect(await service.listWarehouses(headers)).toMatchObject({ items: [], total: 0, pageCount: 1 });
  const warehouse = await service.createWarehouse(headers, input({ code: " ｗｈ-１ ", name: " Warehouse One " }));
  expect(warehouse).toMatchObject({ code: "WH-1", name: "Warehouse One", status: "ACTIVE" });
  expect(warehouse.id).toMatch(/^[a-f0-9-]{36}$/);
  expect(warehouse).not.toHaveProperty("tenantId");
  const updated = await service.updateWarehouse(headers, input({ id: warehouse.id, code: "wh/2", name: "Renamed warehouse" }));
  expect(updated).toMatchObject({ id: warehouse.id, code: "WH/2", name: "Renamed warehouse", createdAt: warehouse.createdAt });
  expect(Date.parse(updated.updatedAt)).toBeGreaterThanOrEqual(Date.parse(warehouse.updatedAt));
  const target = { id: warehouse.id, expectedVersion: 1 };
  expect(await service.archiveWarehouse(headers, target)).toMatchObject({ id: warehouse.id, status: "INACTIVE" });
  expect(await service.reactivateWarehouse(headers, target)).toMatchObject({ id: warehouse.id, status: "ACTIVE" });
  expect(await service.getWarehouseById(headers, { id: warehouse.id })).toMatchObject({ code: "WH/2", status: "ACTIVE" });
  const { rows } = await pool.query("select code, name, status from warehouses where tenant_id=$1 and id=$2", [tenantA, warehouse.id]);
  expect(rows).toEqual([{ code: "WH/2", name: "Renamed warehouse", status: "ACTIVE" }]);
});

it("rejects duplicate normalized codes on create and edit, including archived codes", async () => {
  const { headers } = person();
  const first = await service.createWarehouse(headers, input());
  await service.archiveWarehouse(headers, { id: first.id, expectedVersion: 1 });
  const second = await service.createWarehouse(headers, input({ code: "OTHER" }));
  for (const operation of [
    () => service.createWarehouse(headers, input({ code: "ｗｈ-１" })),
    () => service.updateWarehouse(headers, input({ id: second.id })),
  ]) await expect(operation()).rejects.toMatchObject({ code: "DUPLICATE_CODE", message: "DUPLICATE_CODE" });
  expect(await service.getWarehouseById(headers, { id: second.id })).toMatchObject({ code: "OTHER" });
});

it("allows the same code in two companies but rejects reads and every mutation of a foreign ID", async () => {
  const { headers } = person();
  const first = await service.createWarehouse(headers, input());
  await selectCompany(headers, { tenantId: tenantB, expectedVersion: 1 });
  expect(await service.createWarehouse(headers, input({ expectedVersion: 2 }))).toMatchObject({ code: first.code });
  const target = { id: first.id, expectedVersion: 2 };
  for (const operation of [
    () => service.getWarehouseById(headers, { id: first.id }),
    () => service.updateWarehouse(headers, input(target)),
    () => service.archiveWarehouse(headers, target),
    () => service.reactivateWarehouse(headers, target),
  ]) await expect(operation()).rejects.toMatchObject({ code: "NOT_FOUND" });
  expect((await service.listWarehouses(headers)).items.map(({ id }) => id)).not.toContain(first.id);
});

it("commits only one concurrent creation of the same code in a tenant", async () => {
  const results = await Promise.allSettled([
    service.createWarehouse(person().headers, input()),
    service.createWarehouse(person("MANAGER").headers, input({ code: "wh-1" })),
  ]);
  expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  expect(results).toContainEqual(expect.objectContaining({ status: "rejected", reason: expect.objectContaining({ code: "DUPLICATE_CODE" }) }));
  expect((await service.listWarehouses(person().headers)).total).toBe(1);
});

it.each([
  { code: "bad code" }, { code: "_BAD" }, { code: "X".repeat(33) }, { code: "" }, { name: " " },
  { name: "a\u0000b" }, { name: "X".repeat(161) }, { tenantId: "forged" }, { status: "INACTIVE" },
  { expectedVersion: "1" }, { expectedVersion: 0 }, { createdAt: "2026-01-01" },
])("rejects invalid create fields %j without writing", async (fields) => {
  await expect(service.createWarehouse(person().headers, input(fields))).rejects.toMatchObject({ code: "INVALID_INPUT" });
  expect((await service.listWarehouses(person().headers)).total).toBe(0);
});

it.each([{ search: ["x", "y"] }, { sort: "tenant_id" }, { status: "UNKNOWN" }, { direction: "up" }, { page: "0" }, { pageSize: "11" }, { tenantId: "forged" }])(
  "rejects invalid listing input %j",
  async (query) => {
    await expect(service.listWarehouses(person().headers, query)).rejects.toMatchObject({ code: "INVALID_INPUT" });
  },
);

it.each(TENANT_ROLES)("applies the centralized permissions for %s to every operation", async (role) => {
  const { headers } = person(role);
  const canWrite = role === "OWNER" || role === "MANAGER";
  const warehouse = await service.createWarehouse(person().headers, input());
  expect(await service.listWarehouses(headers)).toMatchObject({ canWrite, total: 1 });
  expect(await service.getWarehouseById(headers, { id: warehouse.id })).toEqual(warehouse);
  const target = { id: warehouse.id, expectedVersion: 1 };
  const operations = [
    () => service.createWarehouse(headers, input({ code: "SECOND" })),
    () => service.updateWarehouse(headers, input({ ...target, name: "Edited by permitted role" })),
    () => service.archiveWarehouse(headers, target),
    () => service.reactivateWarehouse(headers, target),
  ];
  for (const operation of operations) {
    if (canWrite) await expect(operation()).resolves.toHaveProperty("id");
    else await expect(operation()).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
});

it("paginates and sorts on the database snapshot and searches code and name literally", async () => {
  for (const tenant of [tenantA, tenantB]) {
    await pool.query(
      `insert into warehouses(tenant_id,code,name,status,created_at)
       select $1, 'WH-' || lpad(i::text,2,'0'), 'Main Depot',
         case when i % 2 = 0 then 'ACTIVE' else 'INACTIVE' end,
         timestamptz '2026-01-01 00:00:00+00' + i * interval '1 minute'
       from generate_series(1,24) i`,
      [tenant],
    );
  }
  await pool.query("insert into warehouses(tenant_id,code,name) values ($1,'LITERAL_1','Depot 100%_ literal')", [tenantA]);
  const { headers } = person();
  const first = await service.listWarehouses(headers, { search: " main DEPOT ", status: "ACTIVE", sort: "code", direction: "desc", pageSize: "10" });
  expect(first).toMatchObject({ total: 12, pageCount: 2, query: { page: 1, pageSize: 10 } });
  expect(first.items.map(({ code }) => code)).toEqual(["WH-24", "WH-22", "WH-20", "WH-18", "WH-16", "WH-14", "WH-12", "WH-10", "WH-08", "WH-06"]);
  const second = await service.listWarehouses(headers, { ...first.query, page: 99 });
  expect(second).toMatchObject({ total: 12, query: { page: 2 }, items: [{ code: "WH-04" }, { code: "WH-02" }] });
  const ties = await service.listWarehouses(headers, { search: "main", sort: "name" });
  expect(ties.items.map(({ id }) => id)).toEqual(ties.items.map(({ id }) => id).sort());
  expect((await service.listWarehouses(headers, { search: "wh-24" })).items).toHaveLength(1);
  expect((await service.listWarehouses(headers, { search: "%_" })).items).toMatchObject([{ code: "LITERAL_1" }]);
  expect((await service.listWarehouses(headers, { search: "main", sort: "createdAt", direction: "asc" })).items.at(0)?.code).toBe("WH-01");
});

it("rejects stale versions for the render and all writes after a company switch", async () => {
  const { headers } = person();
  const warehouse = await service.createWarehouse(headers, input());
  await selectCompany(headers, { tenantId: tenantB, expectedVersion: 1 });
  const target = { id: warehouse.id, expectedVersion: 1 };
  for (const operation of [
    () => service.listWarehouses(headers, {}, 1),
    () => service.createWarehouse(headers, input()),
    () => service.updateWarehouse(headers, input(target)),
    () => service.archiveWarehouse(headers, target),
    () => service.reactivateWarehouse(headers, target),
  ]) await expect(operation()).rejects.toMatchObject({ code: "STALE_CONTEXT" });
  expect((await service.listWarehouses(headers)).total).toBe(0);
});

it.each(["membership", "tenant"] as const)("fails closed after %s revocation", async (kind) => {
  const { headers, identity } = person();
  if (kind === "tenant") await pool.query("update tenants set status='INACTIVE' where id=$1", [tenantA]);
  else await pool.query("update tenant_memberships set status='INACTIVE' where tenant_id=$1 and user_id=$2", [tenantA, identity.user.id]);
  await expect(service.listWarehouses(headers)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(service.createWarehouse(headers, input())).rejects.toMatchObject({ code: "FORBIDDEN" });
});

it("requires a session and verifies the origin before a write", async () => {
  await expect(service.listWarehouses(new Headers())).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  for (const origin of [null, "https://untrusted.example"]) {
    const headers = new Headers(person().headers);
    if (origin) headers.set("origin", origin);
    else headers.delete("origin");
    await expect(service.createWarehouse(headers, input())).rejects.toMatchObject({ code: "FORBIDDEN" });
  }
});
