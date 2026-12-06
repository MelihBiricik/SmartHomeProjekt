import { auth } from "@/auth";
import { handleRequest } from "@/lib/proxy-handler";

export const proxy = auth((req) => handleRequest(req, req.auth));

// Excludes static assets and files with extensions
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
