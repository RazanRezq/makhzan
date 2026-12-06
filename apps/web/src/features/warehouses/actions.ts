"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { TenancyError } from "@/server/tenants/security";
import {
  archiveWarehouse,
  createWarehouse,
  reactivateWarehouse,
  updateWarehouse,
  WarehouseError,
} from "@/server/warehouses/warehouse.service";
import type { WarehouseActionResult, WarehouseItem } from "@/lib/warehouses/types";

async function mutate(
  operation: (headers: Headers, input: unknown) => Promise<WarehouseItem>,
  input: unknown,
): Promise<WarehouseActionResult> {
  try {
    await operation(await headers(), input);
  } catch (error) {
    if (error instanceof WarehouseError) return { ok: false, code: error.code };
    if (error instanceof TenancyError) {
      switch (error.code) {
        case "UNAUTHENTICATED":
        case "FORBIDDEN":
        case "NO_TENANT":
        case "STALE_CONTEXT":
          return { ok: false, code: error.code };
      }
    }
    return { ok: false, code: "UNAVAILABLE" };
  }
  refresh();
  return { ok: true };
}

export async function createWarehouseAction(input: unknown) {
  return mutate(createWarehouse, input);
}

export async function updateWarehouseAction(input: unknown) {
  return mutate(updateWarehouse, input);
}

export async function archiveWarehouseAction(input: unknown) {
  return mutate(archiveWarehouse, input);
}

export async function reactivateWarehouseAction(input: unknown) {
  return mutate(reactivateWarehouse, input);
}
