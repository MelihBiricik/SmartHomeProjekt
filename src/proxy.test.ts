import { describe, it, expect, vi } from "vitest";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest, NextFetchEvent } from "next/server";
import { proxy, config } from "./proxy";

const state = vi.hoisted(() => ({ session: null as { user: { role: string } } | null }));

vi.mock("@/auth", () => ({
  auth: (handler: (req: NextRequest) => Response) =>
    Promise.resolve((req: NextRequest) => handler(Object.assign(req, { auth: state.session }))),
}));

describe("proxy", () => {
  it("should be a function", () => {
    expect(typeof proxy).toBe("function");
  });

  it("should return 401 when auth is null on /api/rooms", async () => {
    state.session = null;

    const request = new NextRequest(new URL("http://localhost:3000/api/rooms"));

    const response = await proxy(request, {} as NextFetchEvent);
    expect(response.status).toBe(401);
  });

  it("should return 200 when auth has admin role on /admin", async () => {
    state.session = { user: { role: "admin" } };

    const request = new NextRequest(new URL("http://localhost:3000/admin"));

    const response = await proxy(request, {} as NextFetchEvent);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Security-Policy")).toBeTruthy();
  });

  it("should return 307 when auth is null on /dashboard", async () => {
    state.session = null;

    const request = new NextRequest(new URL("http://localhost:3000/dashboard"));

    const response = await proxy(request, {} as NextFetchEvent);
    expect(response.status).toBe(307);
  });

  it("should have correct matcher configuration", () => {
    expect(config.matcher).toBeInstanceOf(Array);
    expect(config.matcher).toHaveLength(2);
    expect(config.matcher[0]).toContain("_next/static");
    expect(config.matcher[0]).toContain("_next/image");
    expect(config.matcher[0]).toContain("favicon.ico");
  });

  it("matches every API path and pages but not static assets", () => {
    const apiAndPages = ["/api/readings/export.csv", "/api/rooms", "/dashboard", "/admin/settings"];
    const staticAssets = ["/_next/static/x.js", "/favicon.ico"];

    apiAndPages.forEach((url) => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true);
    });

    staticAssets.forEach((url) => {
      expect(unstable_doesMiddlewareMatch({ config, url })).toBe(false);
    });
  });
});
