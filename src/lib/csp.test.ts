import { describe, it, expect } from "vitest";
import { buildCsp } from "./csp";

describe("buildCsp", () => {
  it("produces correct CSP for production build", () => {
    const result = buildCsp("abc", false);

    expect(result).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(result).not.toContain("unsafe-eval");
    expect(result).toContain("frame-ancestors 'none'");
    expect(result).toContain("object-src 'none'");
    expect(result).toContain("default-src 'self'");
    expect(result).toContain("base-uri 'self'");
    expect(result).toContain("form-action 'self'");

    const directives = result.split("; ");
    expect(directives).toHaveLength(10);
  });

  it("produces correct CSP for development build", () => {
    const result = buildCsp("abc", true);

    expect(result).toContain("unsafe-eval");
    expect(result).toContain("frame-ancestors 'none'");
    expect(result).toContain("object-src 'none'");
    expect(result).toContain("default-src 'self'");
    expect(result).toContain("base-uri 'self'");
    expect(result).toContain("form-action 'self'");

    const directives = result.split("; ");
    expect(directives).toHaveLength(10);
  });
});
