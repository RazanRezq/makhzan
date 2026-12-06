import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { databaseUrlForApplication, parseDatabaseUrl } from "./environment";

beforeEach(() => {
  vi.stubEnv("NEXT_PHASE", "");
});

afterEach(() => vi.unstubAllEnvs());

describe("database URL configuration", () => {
  it("requires DATABASE_URL outside the production build", () => {
    expect(() => databaseUrlForApplication(undefined)).toThrow(/DATABASE_URL/);
  });

  it("uses an unreachable placeholder only during the production build", () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    expect(databaseUrlForApplication(undefined)).toBe(
      "postgresql://build:build@127.0.0.1:1/makhzan",
    );
  });

  it("still rejects invalid non-empty URLs during the production build", () => {
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    expect(() => databaseUrlForApplication("not-a-url")).toThrow(/DATABASE_URL/);
    expect(() => parseDatabaseUrl("postgres://valid.example/db")).not.toThrow();
  });
});
