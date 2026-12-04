import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { parseEnv, getEnv, resetEnvCache } from "./env";

describe("parseEnv", () => {
  it("empty source gives DATABASE_PATH and optional keys undefined", () => {
    const result = parseEnv({});
    expect(result.DATABASE_PATH).toBe("./data/smarthome.db");
    expect(result.AUTH_SECRET).toBeUndefined();
  });

  it("custom DATABASE_PATH is kept", () => {
    const result = parseEnv({ DATABASE_PATH: "/custom/path.db" });
    expect(result.DATABASE_PATH).toBe("/custom/path.db");
  });

  it("AUTH_SECRET validation throws error naming AUTH_SECRET and not containing value", () => {
    const secretValue = "tooshort-secret-xyz";
    expect(() => parseEnv({ AUTH_SECRET: secretValue })).toThrow(/AUTH_SECRET/);
    expect(() => parseEnv({ AUTH_SECRET: secretValue })).not.toThrow(secretValue);
  });

  it("INGEST_API_KEY too short throws naming INGEST_API_KEY", () => {
    expect(() => parseEnv({ INGEST_API_KEY: "a" })).toThrow(/INGEST_API_KEY/);
  });

  it("valid 32-char AUTH_SECRET accepted", () => {
    const result = parseEnv({ AUTH_SECRET: "x".repeat(32) });
    expect(result.AUTH_SECRET).toBe("x".repeat(32));
  });
});

describe("getEnv", () => {
  beforeEach(() => {
    resetEnvCache();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("caches results", () => {
    vi.stubEnv("DATABASE_PATH", "./data/smarthome.db");
    const env1 = getEnv();
    const env2 = getEnv();
    expect(env1).toBe(env2);
  });
});
