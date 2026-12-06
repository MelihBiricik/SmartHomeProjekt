/**
 * Default path to redirect to if sanitization fails.
 */
export const DEFAULT_REDIRECT = "/dashboard";

/**
 * Sanitizes a redirect value to ensure it's a safe path.
 * Returns the value if it's a valid string, otherwise returns DEFAULT_REDIRECT.
 */
export function sanitizeRedirect(value: unknown): string {
  if (typeof value !== "string") {
    return DEFAULT_REDIRECT;
  }

  // Must start with "/"
  if (!value.startsWith("/")) {
    return DEFAULT_REDIRECT;
  }

  // Must not start with "//"
  if (value.startsWith("//")) {
    return DEFAULT_REDIRECT;
  }

  // Must contain no backslash
  if (value.includes("\\")) {
    return DEFAULT_REDIRECT;
  }

  // Must contain no control characters (0x00-0x1f)
  if (/[\x00-\x1f]/.test(value)) {
    return DEFAULT_REDIRECT;
  }

  return value;
}
