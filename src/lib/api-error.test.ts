import { describe, it, expect, vi } from "vitest";
import { apiError, badRequest } from "./api-error";
import { z } from "zod";

describe("api-error", () => {
  it('apiError(new Error("secret detail")) returns status 500 and json {error:"Internal error",code:"internal"}, calls console.error, and JSON.stringify of body does not contain "secret detail"', async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const error = new Error("secret detail");
    const response = apiError(error);

    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body).toEqual({ error: "Internal error", code: "internal" });
    expect(JSON.stringify(body)).not.toContain("secret detail");
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  it('badRequest(zodError) returns status 400 and json exactly {error:"Invalid input",code:"invalid_input"}', async () => {
    const zodError = z.object({ a: z.number() }).safeParse({ a: "x" }).error!;
    const response = badRequest(zodError);

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body).toEqual({ error: "Invalid input", code: "invalid_input" });
  });
});
