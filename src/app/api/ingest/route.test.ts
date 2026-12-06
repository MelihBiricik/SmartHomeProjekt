import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createDb } from "@/db/client";
import { sensors, readings } from "@/db/schema";
import { resetEnvCache } from "@/lib/env";
import { updateSettings } from "@/lib/settings";
import { INGEST_LIMIT } from "@/lib/rate-limit";
import { POST } from "./route";
import { eq } from "drizzle-orm";

// Mock pattern
const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/db/client", async (orig) => ({
  ...(await orig<typeof import("@/db/client")>()),
  getDb: () => holder.db,
}));

describe("POST /api/ingest", () => {
  let db: ReturnType<typeof createDb>;

  beforeEach(() => {
    db = createDb(":memory:");
    holder.db = db;
    db.insert(sensors).values({ id: 1, name: "S1" }).run();
    vi.stubEnv("INGEST_API_KEY", "test-key-1234567890");
    vi.stubEnv("TRUST_PROXY", "false");
    resetEnvCache();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetEnvCache();
  });

  const call = (
    body: unknown,
    headers: HeadersInit = { Authorization: "Bearer test-key-1234567890" },
    raw?: string,
  ) => {
    return new Request("http://localhost/api/ingest", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...headers,
      },
      body: raw ?? JSON.stringify(body),
    });
  };

  const validBody = { sensorId: 1, temperature: 21.5, humidity: 50, pressure: 1013 };

  it("should return 201 and insert reading", async () => {
    const req = call(validBody);
    const res = await POST(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json).toMatchObject({ id: expect.any(Number), sensorId: 1, ts: expect.any(Number) });

    const rows = await db.select().from(readings).where(eq(readings.sensorId, 1));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.ts).toBe(json.ts);

    const sensorRows = await db.select().from(sensors).where(eq(sensors.id, 1));
    expect(sensorRows[0]?.lastSeenAt).toBe(json.ts);
  });

  it("should return 401 unauthorized without Authorization header", async () => {
    const req = call(validBody, {});
    const res = await POST(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toEqual({ error: "Unauthorized", code: "unauthorized" });
  });

  it("should return 401 unauthorized with wrong key", async () => {
    const req = call(validBody, { Authorization: "Bearer wrong-key" });
    const res = await POST(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toEqual({ error: "Unauthorized", code: "unauthorized" });
  });

  it("should return 401 unauthorized with key of different length", async () => {
    const req = call(validBody, { Authorization: "Bearer test-key" });
    const res = await POST(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toEqual({ error: "Unauthorized", code: "unauthorized" });
  });

  it("should return 401 unauthorized with Basic scheme", async () => {
    const req = call(validBody, { Authorization: "Basic dGVzdC1rZXk6MTIzNDU2Nzg5MA==" });
    const res = await POST(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toEqual({ error: "Unauthorized", code: "unauthorized" });
  });

  it("should return 503 ingest_disabled when INGEST_API_KEY is empty", async () => {
    vi.stubEnv("INGEST_API_KEY", "");
    resetEnvCache();
    const req = call(validBody);
    const res = await POST(req);
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json).toEqual({ error: "Ingest disabled", code: "ingest_disabled" });
  });

  it.each([
    { temperature: 100 },
    { temperature: -50 },
    { humidity: 101 },
    { humidity: -1 },
    { pressure: 200 },
    { pressure: 1200 },
    { sensorId: 1 },
    { sensorId: 0 },
    { ts: Date.now() - 8 * 24 * 60 * 60 * 1000 },
    { ts: Date.now() + 10 * 60 * 1000 },
  ])("should return 400 invalid_input for body: %o", async (body) => {
    const req = call(body);
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json).toEqual({ error: "Invalid input", code: "invalid_input" });
  });

  it("should return 400 when raw is not json", async () => {
    const req = call({}, undefined, "not json");
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json).toEqual({ error: "Invalid input", code: "invalid_input" });
  });

  it("should return 404 sensor_not_found for sensorId 999", async () => {
    const req = call({ ...validBody, sensorId: 999 });
    const res = await POST(req);
    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json).toEqual({ error: "Not found", code: "sensor_not_found" });
  });

  it("should return 413 payload_too_large for body over 4096 bytes", async () => {
    const padding = "x".repeat(4100);
    const req = call({}, undefined, padding);
    const res = await POST(req);
    expect(res.status).toBe(413);
    const json = await res.json();
    expect(json).toEqual({ error: "Payload too large", code: "payload_too_large" });
  });

  it("should return 401 unauthorized with wrong key and invalid body", async () => {
    const req = call({ temperature: 100 }, { Authorization: "Bearer wrong-key" });
    const res = await POST(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json).toEqual({ error: "Unauthorized", code: "unauthorized" });
  });

  it("returns 409 in simulator mode with a valid key and stores nothing", async () => {
    updateSettings(db, { dataSource: "simulator", simulatorIntervalSeconds: 15 });
    const res = await POST(call(validBody));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: "Conflict", code: "ingest_disabled_by_mode" });
    expect(db.select().from(readings).all()).toHaveLength(0);
  });

  it("returns 401 in simulator mode with a wrong key (mode not leaked)", async () => {
    updateSettings(db, { dataSource: "simulator", simulatorIntervalSeconds: 15 });
    const res = await POST(call(validBody, { Authorization: "Bearer wrong-key-1234567890" }));
    expect(res.status).toBe(401);
  });

  it("accepts readings in both mode", async () => {
    updateSettings(db, { dataSource: "both", simulatorIntervalSeconds: 15 });
    const res = await POST(call(validBody));
    expect(res.status).toBe(201);
  });

  it("should return 429 rate_limited after exceeding quota", async () => {
    let lastRes = new Response(null, { status: 200 });
    for (let i = 0; i <= INGEST_LIMIT; i++) {
      const req = call(validBody);
      lastRes = await POST(req);
      if (lastRes.status === 429) break;
    }

    expect(lastRes.status).toBe(429);
    const json = await lastRes.json();
    expect(json).toEqual({ error: "Too many requests", code: "rate_limited" });
    const retryAfter = lastRes.headers.get("Retry-After");
    expect(retryAfter).toMatch(/^[1-9][0-9]*$/);
  });
});
