import type { Warehouse } from "@/server/db/schema/warehouses";
import type { WarehouseQuery } from "./validation";

export type WarehouseItem = Pick<Warehouse, "id" | "name" | "code" | "status"> & {
  createdAt: string;
  updatedAt: string;
};

export type WarehouseListing = {
  items: WarehouseItem[];
  query: WarehouseQuery;
  total: number;
  pageCount: number;
  contextVersion: number;
  canWrite: boolean;
};

export type WarehouseErrorCode =
  | "INVALID_INPUT"
  | "NOT_FOUND"
  | "DUPLICATE_CODE"
  | "UNAVAILABLE"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NO_TENANT"
  | "STALE_CONTEXT";

export type WarehouseActionResult =
  | { ok: true }
  | { ok: false; code: WarehouseErrorCode };
