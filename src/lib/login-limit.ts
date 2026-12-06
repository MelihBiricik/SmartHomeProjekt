import {
  createRateLimiter,
  LOGIN_LIMIT,
  LOGIN_WINDOW_MS,
  type RateLimitResult,
} from "./rate-limit";

// The per-username limit ignores the IP because attackers can rotate IPs.
export function createLoginLimiter() {
  const byUser = createRateLimiter({ limit: LOGIN_LIMIT, windowMs: LOGIN_WINDOW_MS });
  const byIpUser = createRateLimiter({ limit: LOGIN_LIMIT, windowMs: LOGIN_WINDOW_MS });

  return (username: string, ip: string, now?: number): RateLimitResult => {
    const name = username.toLowerCase();
    const userResult = byUser.check(name, now);
    if (!userResult.ok) return userResult;
    return byIpUser.check(`${ip}:${name}`, now);
  };
}

export const checkLoginLimit = createLoginLimiter();
