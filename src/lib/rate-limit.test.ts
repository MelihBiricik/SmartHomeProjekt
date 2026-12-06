import { describe, it, expect } from "vitest";
import { createRateLimiter, getClientIp, LOGIN_LIMIT, INGEST_LIMIT } from "./rate-limit";

describe("createRateLimiter", () => {
  it("allows first two calls", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    const result1 = limiter.check("key", 0);
    const result2 = limiter.check("key", 0);
    expect(result1).toEqual({ ok: true, retryAfterMs: 0 });
    expect(result2).toEqual({ ok: true, retryAfterMs: 0 });
  });

  it("blocks third call within window", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    limiter.check("key", 0);
    limiter.check("key", 0);
    const result3 = limiter.check("key", 500);
    expect(result3).toEqual({ ok: false, retryAfterMs: 500 });
  });

  it("allows request after window expiry", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    limiter.check("key", 0);
    limiter.check("key", 0);
    limiter.check("key", 500); // blocked
    const result4 = limiter.check("key", 1000); // window passed
    expect(result4).toEqual({ ok: true, retryAfterMs: 0 });
  });

  it("separate keys are independent", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    limiter.check("key1", 0);
    limiter.check("key1", 0);
    limiter.check("key2", 0); // key2 should be ok
    expect(limiter.check("key2", 0)).toEqual({ ok: true, retryAfterMs: 0 });
  });

  it("expired keys are pruned (fresh window after expiry)", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    limiter.check("key", 0);
    limiter.check("key", 0);
    limiter.check("key", 500); // blocked
    limiter.check("key", 1000); // window passed, should be fresh
    expect(limiter.check("key", 1000)).toEqual({ ok: true, retryAfterMs: 0 });
  });
});

describe("getClientIp", () => {
  it("returns 'local' when trustProxy is false (XFF ignored)", () => {
    const headers = { get: () => "1.2.3.4" };
    expect(getClientIp(headers, false)).toBe("local");
  });

  it("extracts first IP from x-forwarded-for when trustProxy is true", () => {
    const headers = { get: () => "1.2.3.4, 5.6.7.8" };
    expect(getClientIp(headers, true)).toBe("1.2.3.4");
  });

  it("returns 'local' for blank header when trustProxy is true", () => {
    const headers = { get: () => " " };
    expect(getClientIp(headers, true)).toBe("local");
  });

  it("returns 'local' for null header when trustProxy is true", () => {
    const headers = { get: () => null };
    expect(getClientIp(headers, true)).toBe("local");
  });
});

describe("Constants", () => {
  it("LOGIN_LIMIT is 5", () => {
    expect(LOGIN_LIMIT).toBe(5);
  });

  it("INGEST_LIMIT is 120", () => {
    expect(INGEST_LIMIT).toBe(120);
  });
});
