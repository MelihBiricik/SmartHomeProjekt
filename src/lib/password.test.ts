import { describe, it, expect, vi } from "vitest";
import { BCRYPT_COST, hashPassword, verifyPassword } from "./password";

vi.setConfig({ testTimeout: 20000 });

describe("password", () => {
  it("hash is different from password", async () => {
    const password = "myPassword123";
    const hash = await hashPassword(password);
    expect(hash).not.toBe(password);
  });

  it("hash starts with $2 and contains $12$", async () => {
    const password = "test";
    const hash = await hashPassword(password);
    expect(hash).toMatch(/^\$2/);
    expect(hash).toContain("$12$");
  });

  it("verifyPassword true for correct password", async () => {
    const password = "correctPassword";
    const hash = await hashPassword(password);
    const result = await verifyPassword(password, hash);
    expect(result).toBe(true);
  });

  it("verifyPassword false for wrong password", async () => {
    const password = "correctPassword";
    const hash = await hashPassword(password);
    const result = await verifyPassword("wrongPassword", hash);
    expect(result).toBe(false);
  });

  it("two hashes of same password differ", async () => {
    const password = "samePassword";
    const hash1 = await hashPassword(password);
    const hash2 = await hashPassword(password);
    expect(hash1).not.toBe(hash2);
  });
});
