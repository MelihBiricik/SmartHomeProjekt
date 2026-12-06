import { describe, it, expect, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy, config } from "./proxy";

vi.mock("@/auth", () => ({
  auth: (handler: unknown) => handler,
}));

describe("proxy", () => {
  it("(a) should return 401 when auth is null", () => {
    const request = Object.assign(new NextRequest(new URL("http://localhost:3000/api/rooms")), {
      auth: null,
    });

    const handler = proxy as unknown as (r: NextRequest) => Response;
    const response = handler(request);
    expect(response.status).toBe(401);
  });

  it("(b) should return 200 when auth has admin role on /admin", () => {
    const request = Object.assign(new NextRequest(new URL("http://localhost:3000/admin")), {
      auth: { user: { role: "admin" } },
    });

    const handler = proxy as unknown as (r: NextRequest) => Response;
    const response = handler(request);
    expect(response.status).toBe(200);
  });

  it("(c) should have correct matcher configuration", () => {
    expect(config.matcher).toBeInstanceOf(Array);
    expect(config.matcher).toHaveLength(1);
    expect(config.matcher[0]).toContain("_next/static");
    expect(config.matcher[0]).toContain("_next/image");
    expect(config.matcher[0]).toContain("favicon.ico");
  });
});
