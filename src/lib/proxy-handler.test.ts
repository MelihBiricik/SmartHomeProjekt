import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { handleRequest } from "./proxy-handler";

const req = (path: string) => new NextRequest(new URL(path, "http://localhost:3000"));

const USER = { user: { role: "user" } };
const ADMIN = { user: { role: "admin" } };

function expectSecurityHeaders(res: Response) {
  expect(res.headers.get("x-frame-options")).toBe("DENY");
  expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
  expect(res.headers.get("permissions-policy")).toBe("camera=(), microphone=(), geolocation=()");
  const csp = res.headers.get("content-security-policy")!;
  expect(csp).toContain("frame-ancestors 'none'");
}

describe("handleRequest - Security Headers", () => {
  it.each([
    ["/api/rooms", null],
    ["/dashboard?x=1", null],
    ["/admin", { user: { role: "user" } }],
    ["/api/admin/x", { user: { role: "user" } }],
    ["/admin", { user: { role: "admin" } }],
    ["/api/status", null],
  ])("security headers for %s with session %p", async (path, session) => {
    const res = await handleRequest(req(path), session);
    expectSecurityHeaders(res);
  });
});

describe("handleRequest - Authentication", () => {
  it("API without session returns 401 JSON", async () => {
    const res = await handleRequest(req("/api/rooms"), null);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized", code: "unauthorized" });
  });
});

describe("handleRequest - Redirects", () => {
  it("page without session redirects to /login with redirectTo", () => {
    const res = handleRequest(req("/dashboard?x=1"), null);
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("redirectTo")).toBe("/dashboard?x=1");
  });
});

describe("handleRequest - Authorization", () => {
  it.each([
    ["/admin", { user: { role: "user" } }, 403, undefined],
    ["/api/admin/x", { user: { role: "user" } }, 403, "forbidden"],
  ])("%s with USER session", async (path, session, status, expectedCode) => {
    const res = await handleRequest(req(path), session);
    expect(res.status).toBe(status);
    if (expectedCode) {
      const json = await res.json();
      expect(json.code).toBe(expectedCode);
    }
  });

  it("admin endpoint with ADMIN session returns 200", async () => {
    const res = await handleRequest(req("/admin"), ADMIN);
    expect(res.status).toBe(200);
  });
});

describe("handleRequest - Middleware Headers", () => {
  it.each([["/dashboard", { user: { role: "user" } }, 200, "1"]])(
    "%s with USER session",
    async (path, session, status, expectedHeader) => {
      const res = await handleRequest(req(path), session);
      expect(res.status).toBe(status);
      if (status === 200) {
        expect(res.headers.get("x-middleware-next")).toBe(expectedHeader);
      }
    },
  );
});

describe("handleRequest - Nonce", () => {
  it("dashboard with USER returns nonce in CSP and middleware header", async () => {
    const res1 = await handleRequest(req("/dashboard"), USER);
    const csp1 = res1.headers.get("content-security-policy")!;
    const nonce1 = /nonce-([^']+)/.exec(csp1)![1];
    expect(res1.headers.get("x-middleware-request-x-nonce")).toBe(nonce1);

    const res2 = await handleRequest(req("/dashboard"), USER);
    const csp2 = res2.headers.get("content-security-policy")!;
    const nonce2 = /nonce-([^']+)/.exec(csp2)![1];
    expect(res2.headers.get("x-middleware-request-x-nonce")).toBe(nonce2);
    expect(nonce1).not.toBe(nonce2);
  });
});

describe("handleRequest - External Redirect Protection", () => {
  it("protocol-relative path never becomes the redirectTo target", () => {
    const res = handleRequest(new NextRequest("http://localhost:3000//admin"), null);
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.host).toBe("localhost:3000");
    expect(location.searchParams.get("redirectTo")).toBe("/dashboard");
  });
});
