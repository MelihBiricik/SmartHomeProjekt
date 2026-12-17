import { describe, it, expect, beforeEach, vi } from "vitest";
import { GET } from "./route";
import { createDb } from "@/db/client";
import { rooms, sensors, alerts } from "@/db/schema";

// Mock setup
const holder = vi.hoisted(() => ({ db: undefined as unknown }));

vi.mock("@/db/client", async (orig) => ({
  ...(await orig<typeof import("@/db/client")>()),
  getDb: () => holder.db,
}));

let testDb: ReturnType<typeof createDb>;

beforeEach(() => {
  testDb = createDb(":memory:");
  holder.db = testDb;

  const roomId = testDb.insert(rooms).values({ name: "R" }).returning().get().id;
  const sensorS = testDb.insert(sensors).values({ name: "S", roomId }).returning().get().id;
  const sensorN = testDb.insert(sensors).values({ name: "N", roomId: null }).returning().get().id;

  testDb
    .insert(alerts)
    .values([
      { sensorId: sensorS, metric: "temperature", value: 25, min: 10, max: 20, ts: 1000 },
      {
        sensorId: sensorN,
        metric: "temperature",
        value: 5,
        min: 10,
        max: null,
        ts: 2000,
        acknowledgedAt: 2500,
      },
      { sensorId: sensorS, metric: "temperature", value: 26, min: 10, max: 20, ts: 3000 },
    ])
    .run();
});

describe("GET /api/alerts", () => {
  it("returns default (open) alerts", async () => {
    const res = await GET(new Request("http://localhost/api/alerts"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.openCount).toBe(2);
    expect(body.alerts.map((a: { id: number }) => a.id)).toEqual([3, 1]);

    const [a1, a2] = body.alerts;
    expect(a1).toEqual({
      id: 3,
      sensorId: 1,
      sensorName: "S",
      roomId: 1,
      roomName: "R",
      metric: "temperature",
      value: 26,
      min: 10,
      max: 20,
      ts: 3000,
      acknowledgedAt: null,
    });
    expect(a2).toEqual({
      id: 1,
      sensorId: 1,
      sensorName: "S",
      roomId: 1,
      roomName: "R",
      metric: "temperature",
      value: 25,
      min: 10,
      max: 20,
      ts: 1000,
      acknowledgedAt: null,
    });
  });

  it("filters by acknowledged status", async () => {
    const res = await GET(new Request("http://localhost/api/alerts?status=acknowledged"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.openCount).toBe(2);
    expect(body.alerts.map((a: { id: number }) => a.id)).toEqual([2]);

    const alert = body.alerts[0];
    expect(alert.id).toBe(2);
    expect(alert.roomId).toBeNull();
    expect(alert.roomName).toBeNull();
    expect(alert.max).toBeNull();
  });

  it("handles status=all and limit", async () => {
    const res = await GET(new Request("http://localhost/api/alerts?status=all&limit=2"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.openCount).toBe(2);
    expect(body.alerts.map((a: { id: number }) => a.id)).toEqual([3, 2]);
  });

  it("clamps limit to 1", async () => {
    const res = await GET(new Request("http://localhost/api/alerts?limit=0"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.alerts.length).toBe(1);
  });

  it("clamps limit to 200", async () => {
    const res = await GET(new Request("http://localhost/api/alerts?limit=500"));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.alerts.length).toBe(2);
  });

  it("returns 400 for invalid status", async () => {
    const res = await GET(new Request("http://localhost/api/alerts?status=bogus"));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.code).toBe("invalid_input");
  });

  it("returns 400 for invalid limit", async () => {
    const res = await GET(new Request("http://localhost/api/alerts?limit=abc"));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.code).toBe("invalid_input");
  });
});
