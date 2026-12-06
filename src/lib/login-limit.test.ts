import { describe, it, expect } from "vitest";
import { createLoginLimiter } from "./login-limit";
import { LOGIN_LIMIT, LOGIN_WINDOW_MS } from "./rate-limit";

describe("createLoginLimiter", () => {
  it("limits one username across different IPs (case-insensitive)", () => {
    const check = createLoginLimiter();
    for (let i = 1; i <= LOGIN_LIMIT; i++) {
      expect(check(i % 2 ? "Admin" : "admin", `ip${i}`, 0).ok).toBe(true);
    }
    const blocked = check("admin", "ip6", 0);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  it("keeps different usernames independent", () => {
    const check = createLoginLimiter();
    for (let i = 0; i < LOGIN_LIMIT; i++) check("a", "ip", 0);
    expect(check("b", "ip", 0).ok).toBe(true);
  });

  it("limits one IP and username pair", () => {
    const check = createLoginLimiter();
    for (let i = 0; i < LOGIN_LIMIT; i++) check("a", "ip", 0);
    expect(check("a", "ip", 0).ok).toBe(false);
  });

  it("allows attempts again after the window", () => {
    const check = createLoginLimiter();
    for (let i = 0; i < LOGIN_LIMIT + 1; i++) check("a", "ip", 0);
    expect(check("a", "ip", LOGIN_WINDOW_MS + 1).ok).toBe(true);
  });
});
