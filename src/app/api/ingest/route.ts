import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { recordReading, SensorNotFoundError } from "@/lib/readings";
import { getEnv } from "@/lib/env";
import { getSettings } from "@/lib/settings";
import { ingestLimiter, getClientIp } from "@/lib/rate-limit";
import { apiError, badRequest } from "@/lib/api-error";
import { createIngestSchema, MAX_BODY_BYTES } from "@/lib/ingest-schema";
import type { Reading } from "@/db/schema";
import { createHash, timingSafeEqual } from "node:crypto";

export const dynamic = "force-dynamic";

function json(body: unknown, status: number = 200, headers?: HeadersInit): NextResponse {
  return NextResponse.json(body, { status, headers });
}

function keysMatch(provided: string, expected: string): boolean {
  const providedHash = createHash("sha256").update(provided).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedHash, expectedHash);
}

function isAuthorized(request: Request, key: string | undefined): boolean {
  if (!key) return false;
  const authHeader = request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return false;
  const token = authHeader.slice(7);
  return keysMatch(token, key);
}

function isDeclaredTooLarge(request: Request): boolean {
  const contentLength = request.headers.get("content-length");
  if (!contentLength) return false;
  const length = Number(contentLength);
  if (Number.isNaN(length)) return false;
  return length > MAX_BODY_BYTES;
}

async function ingest(request: Request): Promise<NextResponse> {
  const env = getEnv();
  const { INGEST_API_KEY, TRUST_PROXY } = env;

  if (!INGEST_API_KEY) {
    return json({ error: "Ingest disabled", code: "ingest_disabled" }, 503);
  }

  const clientIp = getClientIp(request.headers, TRUST_PROXY);
  const limiterResult = ingestLimiter.check(clientIp);
  if (!limiterResult.ok) {
    const retryAfter = Math.max(1, Math.ceil(limiterResult.retryAfterMs / 1000));
    return json({ error: "Too many requests", code: "rate_limited" }, 429, {
      "Retry-After": String(retryAfter),
    });
  }

  if (!isAuthorized(request, INGEST_API_KEY)) {
    return json({ error: "Unauthorized", code: "unauthorized" }, 401);
  }

  // This check follows the key check so only authenticated clients learn the mode
  if (getSettings(getDb()).dataSource === "simulator") {
    return json({ error: "Conflict", code: "ingest_disabled_by_mode" }, 409);
  }

  if (isDeclaredTooLarge(request)) {
    return json({ error: "Payload too large", code: "payload_too_large" }, 413);
  }

  const bodyText = await request.text();
  if (Buffer.byteLength(bodyText) > MAX_BODY_BYTES) {
    return json({ error: "Payload too large", code: "payload_too_large" }, 413);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    return json({ error: "Invalid input", code: "invalid_input" }, 400);
  }

  const schema = createIngestSchema();
  const result = schema.safeParse(parsed);
  if (!result.success) {
    return badRequest(result.error);
  }

  let row: Reading;
  try {
    row = recordReading(getDb(), result.data);
  } catch (err) {
    if (err instanceof SensorNotFoundError) {
      return json({ error: "Not found", code: "sensor_not_found" }, 404);
    }
    throw err;
  }

  return json({ id: row.id, sensorId: row.sensorId, ts: row.ts }, 201);
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    return await ingest(request);
  } catch (err) {
    return apiError(err);
  }
}
