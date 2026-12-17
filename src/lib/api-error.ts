import { NextResponse } from "next/server";
import type { ZodError } from "zod";

/**
 * Returns a standardized 400 Bad Request response.
 */
export function badRequestCode(code: string, message: string): NextResponse {
  return NextResponse.json({ error: message, code }, { status: 400 });
}

/**
 * Handles generic API errors by logging them and returning a standardized error response.
 */
export function apiError(err: unknown): NextResponse {
  console.error("API error", err);
  return NextResponse.json({ error: "Internal error", code: "internal" }, { status: 500 });
}

/**
 * Handles Zod validation errors by returning a 400 Bad Request response.
 * Server-side logs the invalid input paths for debugging.
 * Note: Zod error details are intentionally not exposed to the client for security.
 */
export function badRequest(error: ZodError): NextResponse {
  console.error(
    "Invalid input",
    error.issues.map((issue) => issue.path.join(".")),
  );
  return badRequestCode("invalid_input", "Invalid input");
}
