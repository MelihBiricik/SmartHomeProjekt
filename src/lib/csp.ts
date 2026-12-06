/**
 * Builds a Content Security Policy (CSP) string based on nonce and development mode.
 * @param nonce - The cryptographic nonce for script tags.
 * @param isDev - If true, includes 'unsafe-eval' in script-src.
 * @returns The CSP string with directives joined by '; '.
 */
export function buildCsp(nonce: string, isDev: boolean): string {
  const directives: string[] = [];

  // Core security directives
  directives.push("default-src 'self'");
  directives.push("style-src 'self' 'unsafe-inline'");
  directives.push("img-src 'self' data: blob:");
  directives.push("font-src 'self'");
  directives.push("connect-src 'self'");
  directives.push("object-src 'none'");
  directives.push("base-uri 'self'");
  directives.push("form-action 'self'");
  directives.push("frame-ancestors 'none'");

  // Script-src with nonce and strict-dynamic
  const scriptSrc = `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`;
  if (isDev) {
    directives.push(`${scriptSrc} 'unsafe-eval'`);
  } else {
    directives.push(scriptSrc);
  }

  return directives.join("; ");
}
