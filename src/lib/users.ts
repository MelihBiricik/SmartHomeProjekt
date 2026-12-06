import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { users, ROLES } from "@/db/schema";
import { hashPassword, verifyPassword } from "./password";

export type Role = (typeof ROLES)[number];

export type SessionUser = {
  id: number;
  username: string;
  role: Role;
};

export class UserExistsError extends Error {
  constructor() {
    super("User already exists");
    this.name = "UserExistsError";
  }
}

export const credentialsSchema = z.object({
  username: z.string().trim().min(3).max(50),
  password: z.string().min(1).max(200),
});

// Valid hash of an unused password, so unknown usernames cost the same time.
const DUMMY_HASH = "$2b$12$D7/1qRxYIS61SZ7Ob83/TeR9UJKGNv0lhDB85L8jlHX/algm/LqKO";

export async function createUser(
  db: Db,
  input: { username: string; password: string; role: Role },
): Promise<SessionUser> {
  const existing = db.select().from(users).where(eq(users.username, input.username)).get();

  if (existing) {
    throw new UserExistsError();
  }

  try {
    const result = await db
      .insert(users)
      .values({
        username: input.username,
        passwordHash: await hashPassword(input.password),
        role: input.role,
        createdAt: Date.now(),
      })
      .returning()
      .get();

    return {
      id: result.id,
      username: result.username,
      role: result.role,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE")) {
      throw new UserExistsError();
    }
    throw error;
  }
}

export async function verifyCredentials(
  db: Db,
  username: string,
  password: string,
): Promise<SessionUser | null> {
  const user = db.select().from(users).where(eq(users.username, username)).get();

  const hash = user?.passwordHash ?? DUMMY_HASH;

  const isValid = await verifyPassword(password, hash);

  if (!user || !isValid) {
    return null;
  }

  return { id: user.id, username: user.username, role: user.role };
}
