import { describe, it, expect, beforeEach, vi } from "vitest";
import { GET as getHistory } from "./readings/route";
import { GET as getLive } from "./readings/live/route";
import { GET as getStats } from "./stats/route";
import { rooms, sensors, readings } from "@/db/schema";
import { createDb } from "@/db/client";

// Mock setup
const holder = vi.hoisted(() => ({ db: undefined as unknown }));

vi.mock("@/db/client", async (orig) => ({
  ...(await orig<typeof import("@/db/client")>()),
  getDb: () => holder.db,
}));

let testDb: ReturnType<typeof createDb>;

beforeEach(async () => {
  testDb = createDb(":memory:");
  holder.db = testDb;

  // Insert data
  await testDb
    .insert(rooms)
    .values([{ id: 1, name: "Living" }])
    .run();

  await testDb
    .insert(sensors)
    .values([
      { id: 1, name: "S1", roomId: 1 },
      { id: 2, name: "S2", roomId: null },
    ])
    .run();

  const now = Date.now();
  const ts1 = now - 10 * 60 * 1000;
  const ts2 = now - 5 * 60 * 1000;
  const ts3 = now - 1 * 60 * 1000;

  await testDb
    .insert(readings)
    .values([
      { sensorId: 1, temperature: 20, ts: ts1 },
      { sensorId: 1, temperature: 22, humidity: 50, pressure: 1000, ts: ts2 },
      { sensorId: 2, temperature: 18, ts: ts3 },
    ])
    .run();
});

describe("readings-routes", () => {
  describe("history", () => {
    it("default", async () => {
      const response = await getHistory(new Request("http://localhost/api/readings"));
      expect(response.status).toBe(200);
      const body = (await response.json()) as {
        bucketSeconds: number;
        points: Array<{
          sensorId: number;
          roomId: number;
          roomName: string;
          bucketStart: number;
          temperature: number;
          humidity: number;
          pressure: number;
        }>;
      };
      expect(body.bucketSeconds).toBe(900);
      expect(body.points).not.toHaveLength(0);
      body.points.forEach((point) => {
        expect(point).toHaveProperty("sensorId");
        expect(point).toHaveProperty("roomId");
        expect(point).toHaveProperty("roomName");
        expect(point).toHaveProperty("bucketStart");
        expect(point).toHaveProperty("temperature");
        expect(point).toHaveProperty("humidity");
        expect(point).toHaveProperty("pressure");
      });
    });

    it("hours=720", async () => {
      const response = await getHistory(new Request("http://localhost/api/readings?hours=720"));
      const body = (await response.json()) as { bucketSeconds: number };
      expect(response.status).toBe(200);
      expect(body.bucketSeconds).toBe(6480);
    });

    it("hours=0 and hours=-5 are clamped", async () => {
      const response1 = await getHistory(new Request("http://localhost/api/readings?hours=0"));
      const body1 = (await response1.json()) as { bucketSeconds: number };
      expect(response1.status).toBe(200);
      expect(body1.bucketSeconds).toBe(900);

      const response2 = await getHistory(new Request("http://localhost/api/readings?hours=-5"));
      const body2 = (await response2.json()) as { bucketSeconds: number };
      expect(response2.status).toBe(200);
      expect(body2.bucketSeconds).toBe(900);
    });

    it("hours=99999", async () => {
      const response = await getHistory(new Request("http://localhost/api/readings?hours=99999"));
      const body = (await response.json()) as { bucketSeconds: number };
      expect(response.status).toBe(200);
      expect(body.bucketSeconds).toBe(6480);
    });

    it("invalid inputs", async () => {
      const cases = [
        ["hours=abc", 400],
        ["hours=12x", 400],
        ["roomId=0", 400],
        ["roomId=abc", 400],
      ];
      for (const [query, status] of cases) {
        const response = await getHistory(new Request(`http://localhost/api/readings?${query}`));
        expect(response.status).toBe(status);
        if (status === 400) {
          const body = (await response.json()) as { error: string; code: string };
          expect(body).toEqual({ error: "Invalid input", code: "invalid_input" });
        }
      }
    });

    it("roomId=1 filters", async () => {
      const response = await getHistory(new Request("http://localhost/api/readings?roomId=1"));
      const body = (await response.json()) as { points: Array<{ roomId: number }> };
      expect(response.status).toBe(200);
      body.points.forEach((point) => {
        expect(point.roomId).toBe(1);
      });
    });
  });

  describe("live", () => {
    it("default", async () => {
      const response = await getLive(new Request("http://localhost/api/readings/live"));
      expect(response.status).toBe(200);
      const body = (await response.json()) as Array<{
        id: number;
        sensorId: number;
        roomId: number | null;
        ts: number;
        temperature: number;
        humidity: number;
        pressure: number;
      }>;
      expect(body).toHaveLength(3);
      // Check order descending by ts
      for (let i = 0; i < body.length - 1; i++) {
        expect(body[i]?.ts).toBeGreaterThanOrEqual(body[i + 1]!.ts);
      }
      // Check keys
      body.forEach((row) => {
        expect(row).toHaveProperty("id");
        expect(row).toHaveProperty("sensorId");
        expect(row).toHaveProperty("roomId");
        expect(row).toHaveProperty("ts");
        expect(row).toHaveProperty("temperature");
        expect(row).toHaveProperty("humidity");
        expect(row).toHaveProperty("pressure");
      });
      // Check sensor 2 roomId null
      const s2 = body.find((r) => r.sensorId === 2);
      expect(s2?.roomId).toBeNull();
    });

    it("limit=-5 clamped to 1", async () => {
      const response = await getLive(new Request("http://localhost/api/readings/live?limit=-5"));
      const body = (await response.json()) as Array<{ id: number }>;
      expect(response.status).toBe(200);
      expect(body).toHaveLength(1);
    });

    it("limit=99999 returns 3 rows", async () => {
      const response = await getLive(new Request("http://localhost/api/readings/live?limit=99999"));
      const body = (await response.json()) as Array<{ id: number }>;
      expect(response.status).toBe(200);
      expect(body).toHaveLength(3);
    });

    it("minutes=1 clamped to 5", async () => {
      const response = await getLive(new Request("http://localhost/api/readings/live?minutes=1"));
      const body = (await response.json()) as Array<{ id: number }>;
      expect(response.status).toBe(200);
      expect(body.map((row) => row.id)).not.toContain(1);
    });

    it("invalid inputs", async () => {
      const cases = [
        ["limit=abc", 400],
        ["minutes=1x", 400],
      ];
      for (const [query, status] of cases) {
        const response = await getLive(new Request(`http://localhost/api/readings/live?${query}`));
        expect(response.status).toBe(status);
      }
    });

    it("roomId=1 filters", async () => {
      const response = await getLive(new Request("http://localhost/api/readings/live?roomId=1"));
      const body = (await response.json()) as Array<{ id: number; sensorId: number }>;
      expect(response.status).toBe(200);
      expect(body).toHaveLength(2);
    });
  });

  describe("stats", () => {
    it("default", async () => {
      const response = await getStats(new Request("http://localhost/api/stats"));
      expect(response.status).toBe(200);
      const body = (await response.json()) as Array<{
        sensorId: number;
        count: number;
        temperature: { min: number; max: number; avg: number };
      }>;
      expect(body).toHaveLength(2);
      // Order by sensorId
      for (let i = 0; i < body.length - 1; i++) {
        expect(body[i]!.sensorId).toBeLessThanOrEqual(body[i + 1]!.sensorId);
      }
      const s1 = body.find((b) => b.sensorId === 1);
      expect(s1).toBeDefined();
      expect(s1?.count).toBe(2);
      expect(s1?.temperature.min).toBe(20);
      expect(s1?.temperature.max).toBe(22);
      expect(s1?.temperature.avg).toBe(21);
    });

    it("invalid inputs", async () => {
      const response = await getStats(new Request("http://localhost/api/stats?hours=abc"));
      expect(response.status).toBe(400);
    });

    it("roomId=1 filters", async () => {
      const response = await getStats(new Request("http://localhost/api/stats?roomId=1"));
      expect(response.status).toBe(200);
      const body = (await response.json()) as Array<{ sensorId: number }>;
      expect(body).toHaveLength(1);
    });
  });

  describe("db error", () => {
    beforeEach(async () => {
      holder.db = {
        select: () => {
          throw new Error("boom");
        },
      };
      vi.spyOn(console, "error").mockImplementation(() => {});
    });

    it("all routes return 500 on db error", async () => {
      const routes = [
        getHistory(new Request("http://localhost/api/readings")),
        getLive(new Request("http://localhost/api/readings/live")),
        getStats(new Request("http://localhost/api/stats")),
      ];

      for (const route of routes) {
        const response = await route;
        expect(response.status).toBe(500);
        const body = (await response.json()) as { error: string; code: string };
        expect(body).toEqual({ error: "Internal error", code: "internal" });
      }
    });
  });
});
