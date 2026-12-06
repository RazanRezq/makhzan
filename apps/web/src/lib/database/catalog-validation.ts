import { z } from "zod";

export const CATALOG_CODE_PATTERN = /^[A-Z0-9][A-Z0-9._/-]*$/;
export const CATALOG_PAGE_SIZES = [10, 25, 50, 100] as const;

export function normalizeUnicodeIdentifier(value: string) {
  return value.normalize("NFKC").trim().toUpperCase();
}

export const catalogPageSchema = z
  .union([z.number().int(), z.string().regex(/^[1-9]\d{0,6}$/).transform(Number)])
  .pipe(z.number().int().min(1).max(1_000_000));

export const catalogPageSizeSchema = catalogPageSchema.refine((value) =>
  (CATALOG_PAGE_SIZES as readonly number[]).includes(value),
);
