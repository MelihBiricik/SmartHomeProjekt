import { NextRequest, NextResponse } from "next/server";
import { decideAccess, type AccessDecision, type AccessUser } from "@/lib/access";
import { buildCsp } from "@/lib/csp";
import { sanitizeRedirect } from "@/lib/redirect";
import { isDevelopment } from "@/lib/env";
import { securityHeaders } from "@/lib/security-headers";

export type ProxySession = { user?: { role?: string } | null } | null | undefined;

function applyHeaders(response: NextResponse, csp: string): NextResponse {
  response.headers.set("Content-Security-Policy", csp);
  for (const { key, value } of securityHeaders) {
    response.headers.set(key, value);
  }
  return response;
}

function buildResponse(
  decision: AccessDecision,
  req: NextRequest,
  requestHeaders: Headers,
  { nonce, csp }: { nonce: string; csp: string },
): NextResponse {
  switch (decision) {
    case "allow": {
      requestHeaders.set("x-nonce", nonce);
      requestHeaders.set("Content-Security-Policy", csp);
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    case "unauthorized":
      return NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401 });

    case "forbidden":
      if (req.nextUrl.pathname === "/api" || req.nextUrl.pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Forbidden", code: "forbidden" }, { status: 403 });
      }
      return new NextResponse("Forbidden", {
        status: 403,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });

    case "login": {
      const url = req.nextUrl.clone();
      url.pathname = "/login";
      url.search = "";
      url.searchParams.set(
        "redirectTo",
        sanitizeRedirect(req.nextUrl.pathname + req.nextUrl.search),
      );
      return NextResponse.redirect(url);
    }
  }
}

export function handleRequest(req: NextRequest, session: ProxySession): NextResponse {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, isDevelopment());

  const role = session?.user?.role;
  const user: AccessUser = role === "admin" || role === "user" ? { role } : null;
  const decision = decideAccess(req.nextUrl.pathname, user);

  const requestHeaders = new Headers(req.headers);
  const response = buildResponse(decision, req, requestHeaders, { nonce, csp });
  return applyHeaders(response, csp);
}
