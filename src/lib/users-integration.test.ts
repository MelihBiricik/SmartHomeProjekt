import { describe, it, expect, vi } from "vitest";
import { createDb } from "@/db/client";
import { users } from "@/db/schema";
import { createUser, verifyCredentials } from "./users";

vi.setConfig({ testTimeout: 20000 });

describe("users", () => {
  it("should create user and verify credentials correctly", async () => {
    const db = createDb(":memory:");

    const createdUser = await createUser(db, {
      username: "admin1",
      password: "correct-horse-battery",
      role: "admin",
    });

    expect(createdUser).toEqual({
      id: expect.any(Number),
      username: "admin1",
      role: "admin",
    });

    const allUsers = await db.select().from(users).all();
    expect(allUsers).toHaveLength(1);
    expect(allUsers[0]?.passwordHash).toMatch(/^\$2/);

    const verifiedUser = await verifyCredentials(db, "admin1", "correct-horse-battery");
    expect(verifiedUser).toEqual({
      id: expect.any(Number),
      username: "admin1",
      role: "admin",
    });
  });

  it("should return null for wrong password or unknown username", async () => {
    const db = createDb(":memory:");

    const wrongPasswordResult = await verifyCredentials(db, "admin1", "wrong-password");
    expect(wrongPasswordResult).toBeNull();

    const unknownUserResult = await verifyCredentials(db, "unknown", "password");
    expect(unknownUserResult).toBeNull();
  });
});
