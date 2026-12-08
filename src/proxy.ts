import { auth } from "@/auth";
import { handleRequest } from "@/lib/proxy-handler";
import { NextRequest, NextFetchEvent } from "next/server";

export async function proxy(req: NextRequest, evt: NextFetchEvent): Promise<Response> {
  const wrapped = (await auth((r) => handleRequest(r, r.auth))) as unknown as (
    req: NextRequest,
    evt: NextFetchEvent,
  ) => Promise<Response> | Response;
  return wrapped(req, evt);
}

// Excludes static assets and files with extensions, includes API paths with dots
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)", "/api/:path*"],
};
