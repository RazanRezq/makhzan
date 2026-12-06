import { z } from "zod";

const databaseUrlSchema = z
  .string()
  .url()
  .refine((value) => {
    try {
      const protocol = new URL(value).protocol;
      return protocol === "postgres:" || protocol === "postgresql:";
    } catch {
      return false;
    }
  });

// Next.js evaluates server modules while collecting the production build.
// Heroku may not expose DATABASE_URL until the Postgres add-on is attached,
// and the build must not connect to (or require) a live database. This URL is
// deliberately unreachable and is only permitted during the build phase;
// runtime requests still fail closed when DATABASE_URL is missing or invalid.
const buildPlaceholderDatabaseUrl =
  "postgresql://build:build@127.0.0.1:1/makhzan";

export function parseDatabaseUrl(value: string | undefined) {
  const result = databaseUrlSchema.safeParse(value);
  if (!result.success) {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }
  return result.data;
}

export function databaseUrlForApplication(value: string | undefined) {
  if (
    (value === undefined || value.trim() === "") &&
    process.env.NEXT_PHASE === "phase-production-build"
  ) {
    return buildPlaceholderDatabaseUrl;
  }
  return parseDatabaseUrl(value);
}
