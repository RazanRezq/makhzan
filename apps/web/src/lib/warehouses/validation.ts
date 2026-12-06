import { z } from "zod";
import {
  CATALOG_CODE_PATTERN,
  catalogPageSchema,
  catalogPageSizeSchema,
  normalizeUnicodeIdentifier,
} from "@/lib/database/catalog-validation";
import { RESOURCE_STATUSES } from "@/lib/database/constants";
import { contextVersionSchema } from "@/lib/tenancy/validation";

export const WAREHOUSE_CODE_LENGTH = 32;
export const WAREHOUSE_NAME_LENGTH = 160;
export const WAREHOUSE_SORTS = ["name", "code", "createdAt"] as const;
export const WAREHOUSE_STATUS_FILTERS = ["ALL", ...RESOURCE_STATUSES] as const;

export const warehouseFieldsSchema = z.strictObject({
  code: z.string().max(512).transform(normalizeUnicodeIdentifier).pipe(
    z.string().min(1).max(WAREHOUSE_CODE_LENGTH).regex(CATALOG_CODE_PATTERN),
  ),
  name: z.string().trim().min(1).max(WAREHOUSE_NAME_LENGTH).regex(/^[^\p{Cc}]+$/u),
});

const expectedVersion = contextVersionSchema.refine((value) => value > 0);
export const warehouseCreateSchema = warehouseFieldsSchema.extend({ expectedVersion });
export const warehouseUpdateSchema = warehouseCreateSchema.extend({ id: z.uuid() });
export const warehouseIdSchema = z.strictObject({ id: z.uuid() });
export const warehouseLifecycleSchema = warehouseIdSchema.extend({ expectedVersion });

export const warehouseQuerySchema = z.strictObject({
  search: z.string().trim().max(160).regex(/^[^\p{Cc}]*$/u).default(""),
  status: z.enum(WAREHOUSE_STATUS_FILTERS).default("ALL"),
  sort: z.enum(WAREHOUSE_SORTS).default("name"),
  direction: z.enum(["asc", "desc"]).default("asc"),
  page: catalogPageSchema.default(1),
  pageSize: catalogPageSizeSchema.default(25),
});

export type WarehouseQuery = z.output<typeof warehouseQuerySchema>;
