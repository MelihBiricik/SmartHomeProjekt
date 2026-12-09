export type AccessDecision = "allow" | "login" | "unauthorized" | "forbidden";
export type AccessUser = { role: "admin" | "user" } | null;

// Helper for exact path-segment matching
export function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(prefix + "/");
}

// Public paths that are always accessible
export const PUBLIC_EXACT: readonly string[] = ["/"];
export const PUBLIC_PREFIXES = [
  "/shop",
  "/cart",
  "/login",
  "/api/status",
  "/api/ingest",
  "/api/auth",
] as const;

// Protected pages requiring authentication
export const PROTECTED_PAGE_PREFIXES = [
  "/dashboard",
  "/live",
  "/alerts",
  "/orders",
  "/checkout",
  "/admin",
] as const;

export function normalizePathname(pathname: string): string | null {
  try {
    pathname = decodeURIComponent(pathname);
  } catch (e) {
    if (e instanceof URIError) {
      return null;
    }
    throw e;
  }

  pathname = pathname.replace(/\/+/g, "/");

  if (pathname.length > 1 && pathname.endsWith("/")) {
    pathname = pathname.slice(0, -1);
  }

  // Check for '.' or '..' segments
  const segments = pathname.split("/");
  if (segments.some((seg) => seg === "." || seg === "..")) {
    return null;
  }

  return pathname;
}

export function decideAccess(pathname: string, user: AccessUser): AccessDecision {
  const normalizedPathname = normalizePathname(pathname);
  if (normalizedPathname === null) {
    // Check RAW pathname (lowercased) for /api prefix
    if (pathname.toLowerCase().startsWith("/api")) {
      return "unauthorized";
    }
    return "login";
  }

  // 1. Public Exact
  if (PUBLIC_EXACT.includes(normalizedPathname)) {
    return "allow";
  }

  // 2. Public Prefixes
  if (PUBLIC_PREFIXES.some((prefix) => matchesPrefix(normalizedPathname, prefix))) {
    return "allow";
  }

  // 3. No User
  if (!user) {
    // API -> unauthorized
    if (matchesPrefix(normalizedPathname, "/api")) {
      return "unauthorized";
    }
    // Protected Pages -> login
    if (PROTECTED_PAGE_PREFIXES.some((prefix) => matchesPrefix(normalizedPathname, prefix))) {
      return "login";
    }
    // Any other non-API page -> allow
    return "allow";
  }

  // 4. User Present
  const isAdminPath =
    matchesPrefix(normalizedPathname, "/admin") || matchesPrefix(normalizedPathname, "/api/admin");
  if (isAdminPath && user.role !== "admin") {
    return "forbidden";
  }
  return "allow";
}
