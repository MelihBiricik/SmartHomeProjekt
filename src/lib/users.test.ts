import { describe, it, expect, vi, beforeEach } from "vitest";
import { createDb } from "@/db/client";
import * as password from "./password";
import { createUser, verifyCredentials, UserExistsError, credentialsSchema } from "./users";

vi.setConfig({ testTimeout: 20000 });

describe("users", () => {
  let db: ReturnType<typeof createDb>;

  beforeEach(() => {
    db = createDb(":memory:");
    vi.clearAllMocks();
  });

  describe("createUser", () => {
    it("creates a user and returns id, username, role", async () => {
      const mockHash = "$2a$10$hashedpassword";
      vi.spyOn(password, "hashPassword").mockResolvedValue(mockHash);
      vi.spyOn(password, "verifyPassword").mockResolvedValue(true);

      const result = await createUser(db, { username: "test", password: "pass", role: "user" });

      expect(result).toEqual({ id: expect.any(Number), username: "test", role: "user" });
      expect(password.hashPassword).toHaveBeenCalledWith("pass");
      expect(password.verifyPassword).not.toHaveBeenCalled();
    });

    it("throws UserExistsError on duplicate username", async () => {
      vi.spyOn(password, "hashPassword").mockResolvedValue("hash");
      vi.spyOn(password, "verifyPassword").mockResolvedValue(true);

      await createUser(db, { username: "test", password: "pass", role: "user" });
      await expect(
        createUser(db, { username: "test", password: "pass", role: "user" }),
      ).rejects.toBeInstanceOf(UserExistsError);
    });
  });

  describe("verifyCredentials", () => {
    it("returns user data for correct credentials", async () => {
      const mockHash = "$2a$10$correct";
      vi.spyOn(password, "hashPassword").mockResolvedValue(mockHash);
      vi.spyOn(password, "verifyPassword").mockResolvedValue(true);

      const user = await createUser(db, { username: "test", password: "pass", role: "user" });

      const result = await verifyCredentials(db, "test", "pass");
      expect(result).toEqual(user);
    });

    it("returns null for wrong password", async () => {
      const mockHash = "$2a$10$correct";
      vi.spyOn(password, "hashPassword").mockResolvedValue(mockHash);
      vi.spyOn(password, "verifyPassword").mockResolvedValue(false);

      await createUser(db, { username: "test", password: "pass", role: "user" });

      const result = await verifyCredentials(db, "test", "wrong");
      expect(result).toBeNull();
    });

    it("returns null for unknown user and calls verifyPassword once", async () => {
      const mockHash = "$2a$10$correct";
      vi.spyOn(password, "hashPassword").mockResolvedValue(mockHash);
      vi.spyOn(password, "verifyPassword").mockResolvedValue(false);

      const result = await verifyCredentials(db, "unknown", "pass");
      expect(result).toBeNull();
      expect(password.verifyPassword).toHaveBeenCalledTimes(1);
    });
  });

  describe("credentialsSchema", () => {
    it("trims username", () => {
      const result = credentialsSchema.parse({ username: " abc ", password: "pass" });
      expect(result.username).toBe("abc");
    });

    it("rejects 2-char username", () => {
      expect(() => credentialsSchema.parse({ username: "ab", password: "pass" })).toThrow();
    });

    it("rejects 51-char username", () => {
      expect(() =>
        credentialsSchema.parse({ username: "a".repeat(51), password: "pass" }),
      ).toThrow();
    });

    it("rejects empty password", () => {
      expect(() => credentialsSchema.parse({ username: "test", password: "" })).toThrow();
    });

    it("rejects 201-char password", () => {
      expect(() =>
        credentialsSchema.parse({ username: "test", password: "a".repeat(201) }),
      ).toThrow();
    });

    it("accepts 50-char username", () => {
      const result = credentialsSchema.parse({ username: "a".repeat(50), password: "pass" });
      expect(result.username).toHaveLength(50);
    });

    it("accepts 200-char password", () => {
      const result = credentialsSchema.parse({ username: "test", password: "a".repeat(200) });
      expect(result.password).toHaveLength(200);
    });
  });
});
