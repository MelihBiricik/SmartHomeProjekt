import { describe, it, expect } from "vitest";
import { decideAccess, normalizePathname } from "./access";

describe("decideAccess", () => {
  describe("Public no user -> allow", () => {
    it.each([
      ["/"],
      ["/shop"],
      ["/shop/cart"],
      ["/cart"],
      ["/login"],
      ["/api/status"],
      ["/api/ingest"],
      ["/api/auth/session"],
    ])("allows %s", (path) => {
      expect(decideAccess(path, null)).toBe("allow");
    });
  });

  describe("No user API -> unauthorized", () => {
    it.each([
      ["/api/rooms", "unauthorized"],
      ["/api/readings", "unauthorized"],
      ["/api/readings/export.csv", "unauthorized"],
      ["/api/stats", "unauthorized"],
      ["/api/alerts", "unauthorized"],
      ["/api/unknown", "unauthorized"],
      ["/api", "unauthorized"],
      ["/apix", "allow"], // Not /api, so allow
      ["/api/status-x", "unauthorized"],
      ["/api//rooms", "unauthorized"],
      ["/api/rooms/", "unauthorized"],
      ["/%61pi/rooms", "unauthorized"],
      ["/api/%E0%A4%A", "unauthorized"],
      ["/api/status/../rooms", "unauthorized"],
      ["/api/status%2F..%2Frooms", "unauthorized"],
      ["/api/status/%2e%2e/rooms", "unauthorized"],
      ["/api/./rooms", "unauthorized"],
    ])("%s returns %s", (path, expected) => {
      expect(decideAccess(path, null)).toBe(expected);
    });
  });

  describe("No user pages -> login", () => {
    it.each([
      ["/dashboard", "login"],
      ["/live", "login"],
      ["/alerts", "login"],
      ["/orders", "login"],
      ["/checkout", "login"],
      ["/checkout/", "login"],
      ["/admin", "login"],
      ["/admin/users", "login"],
      ["/dashboard/", "login"],
    ])("%s returns %s", (path, expected) => {
      expect(decideAccess(path, null)).toBe(expected);
    });
  });

  describe("No user unknown pages -> allow", () => {
    it.each([
      ["/nothing", "allow"],
      ["/shopping", "allow"],
    ])("%s returns %s", (path, expected) => {
      expect(decideAccess(path, null)).toBe(expected);
    });
  });

  describe("User role 'user'", () => {
    describe("allow", () => {
      it.each([
        ["/dashboard", "user"],
        ["/api/rooms", "user"],
        ["/api/alerts", "user"],
        ["/administrator", "user"],
      ])("%s returns %s", (path, role) => {
        expect(decideAccess(path, { role: role as "admin" | "user" })).toBe("allow");
      });
    });

    describe("forbidden", () => {
      it.each([
        ["/admin", "user"],
        ["/admin/x", "user"],
        ["/api/admin", "user"],
        ["/api/admin/x", "user"],
      ])("%s returns %s", (path, role) => {
        expect(decideAccess(path, { role: role as "admin" | "user" })).toBe("forbidden");
      });
    });
  });

  describe("Admin role", () => {
    it.each([
      ["/admin", "admin"],
      ["/api/admin/x", "admin"],
    ])("%s returns %s", (path, role) => {
      expect(decideAccess(path, { role: role as "admin" | "user" })).toBe("allow");
    });
  });
});

describe("dot segments on pages", () => {
  it.each(["/shop/../dashboard", "/shop%2F..%2Fdashboard"])("%s redirects to login", (path) => {
    expect(decideAccess(path, null)).toBe("login");
  });
});

describe("normalizePathname", () => {
  it.each([
    ["/a//b/", "/a/b"],
    ["/", "/"],
    ["/%E0%A4%A", null],
    ["/api/status/../rooms", null],
    ["/api/status%2F..%2Frooms", null],
    ["/shop/./x", null],
  ])("%s === %s", (input, expected) => {
    expect(normalizePathname(input)).toBe(expected);
  });
});
