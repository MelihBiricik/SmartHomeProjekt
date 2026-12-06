import { describe, it, expect } from "vitest";
import { securityHeaders } from "./security-headers";

describe("securityHeaders", () => {
  it("should generate the correct security headers object", () => {
    const headers = Object.fromEntries(securityHeaders.map((h) => [h.key, h.value]));

    expect(headers).toEqual({
      "X-Frame-Options": "DENY",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    });
  });
});
