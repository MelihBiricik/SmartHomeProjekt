import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "@/db/client";
import { authorizeCredentials, LoginRateLimitedError, RATE_LIMITED_CODE } from "./authorize";
import { createLoginLimiter } from "./login-limit";
import { LOGIN_LIMIT } from "./rate-limit";
import { createUser } from "./users";

const USERNAME = "admin";
const PASSWORD = "correct-horse-battery";

function headersFrom(ip: string): Headers {
  return new Headers({ "x-forwarded-for": ip });
}

// LOGIN_LIMIT bcrypt comparisons at cost 12 take several seconds under parallel test load.
const BCRYPT_LOOP_TIMEOUT_MS = 30_000;

describe("authorizeCredentials", () => {
  let db: Db;
  let deps: Parameters<typeof authorizeCredentials>[2];

  beforeEach(async () => {
    db = createDb(":memory:");
    await createUser(db, { username: USERNAME, password: PASSWORD, role: "admin" });
    deps = { db, checkLimit: createLoginLimiter(), trustProxy: false };
  });

  it("returns the user for correct credentials", async () => {
    const user = await authorizeCredentials(
      { username: USERNAME, password: PASSWORD },
      headersFrom("1.1.1.1"),
      deps,
    );
    expect(user).toEqual({ id: expect.any(String), name: USERNAME, role: "admin" });
  });

  it("returns null for a wrong password and for invalid input", async () => {
    const headers = headersFrom("1.1.1.1");
    expect(
      await authorizeCredentials({ username: USERNAME, password: "nope" }, headers, deps),
    ).toBe(null);
    expect(await authorizeCredentials({ username: "x" }, headers, deps)).toBe(null);
  });

  it(
    "limits one username even when every request sends another X-Forwarded-For",
    { timeout: BCRYPT_LOOP_TIMEOUT_MS },
    async () => {
      for (let i = 0; i < LOGIN_LIMIT; i++) {
        const result = await authorizeCredentials(
          { username: USERNAME, password: "wrong" },
          headersFrom(`10.0.0.${i}`),
          deps,
        );
        expect(result).toBe(null);
      }
      const blocked = authorizeCredentials(
        { username: USERNAME, password: PASSWORD },
        headersFrom("10.0.0.99"),
        deps,
      );
      await expect(blocked).rejects.toBeInstanceOf(LoginRateLimitedError);
      await expect(blocked).rejects.toMatchObject({ code: RATE_LIMITED_CODE });
    },
  );
});
