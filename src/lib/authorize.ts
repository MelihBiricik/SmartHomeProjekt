import { CredentialsSignin } from "next-auth";
import type { Db } from "@/db/client";
import { getClientIp } from "./rate-limit";
import { credentialsSchema, verifyCredentials, type Role } from "./users";
import type { RateLimitResult } from "./rate-limit";

export const RATE_LIMITED_CODE = "rate_limited";

/** Thrown from authorize so every login path (server action and /api/auth/callback) is limited. */
export class LoginRateLimitedError extends CredentialsSignin {
  code = RATE_LIMITED_CODE;
}

export interface AuthorizeDeps {
  db: Db;
  checkLimit: (username: string, ip: string) => RateLimitResult;
  trustProxy: boolean;
}

export interface AuthorizedUser {
  id: string;
  name: string;
  role: Role;
}

export async function authorizeCredentials(
  raw: unknown,
  headers: Headers,
  deps: AuthorizeDeps,
): Promise<AuthorizedUser | null> {
  const parsed = credentialsSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { username, password } = parsed.data;
  const ip = getClientIp(headers, deps.trustProxy);
  if (!deps.checkLimit(username, ip).ok) throw new LoginRateLimitedError();
  const user = await verifyCredentials(deps.db, username, password);
  return user ? { id: String(user.id), name: user.username, role: user.role } : null;
}
