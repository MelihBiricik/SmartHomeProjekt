import { describe, it, expect } from "vitest";
import { sanitizeRedirect, DEFAULT_REDIRECT } from "./redirect";

describe("sanitizeRedirect", () => {
  it("keeps /dashboard", () => {
    expect(sanitizeRedirect("/dashboard")).toBe("/dashboard");
  });

  it("keeps /live?x=1", () => {
    expect(sanitizeRedirect("/live?x=1")).toBe("/live?x=1");
  });

  it("defaults //evil.com", () => {
    expect(sanitizeRedirect("//evil.com")).toBe(DEFAULT_REDIRECT);
  });

  it("defaults https://x.com", () => {
    expect(sanitizeRedirect("https://x.com")).toBe(DEFAULT_REDIRECT);
  });

  it("defaults string with backslash after the slash", () => {
    expect(sanitizeRedirect("/path\\backslash")).toBe(DEFAULT_REDIRECT);
  });

  it("defaults empty string", () => {
    expect(sanitizeRedirect("")).toBe(DEFAULT_REDIRECT);
  });

  it("defaults undefined", () => {
    expect(sanitizeRedirect(undefined as unknown as string)).toBe(DEFAULT_REDIRECT);
  });

  it("defaults 42", () => {
    expect(sanitizeRedirect(42 as unknown as string)).toBe(DEFAULT_REDIRECT);
  });

  it("defaults 'dashboard'", () => {
    expect(sanitizeRedirect("dashboard")).toBe(DEFAULT_REDIRECT);
  });

  it("defaults string with newline", () => {
    expect(sanitizeRedirect("dashboard\nwith\nnewline")).toBe(DEFAULT_REDIRECT);
  });
});
