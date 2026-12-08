import { describe, it, expect, beforeEach, vi } from "vitest";
import { GET } from "./rooms/route";
import { GET as getReadings } from "./readings/latest/route";
import { GET as getStatus } from "./status/route";
import { GET as getSensors } from "./sensors/route";
import { createDb } from "@/db/client";
import { rooms, sensors, readings } from "@/db/schema";
import { updateSettings } from "@/lib/settings";
import { eq } from "drizzle-orm";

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
    .values([
      { id: 1, name: "Living" },
      { id: 2, name: "Empty" },
    ])
    .run();

  await testDb
    .insert(sensors)
    .values([
      { id: 1, name: "S1", type: "BME280", roomId: 1 },
      { id: 2, name: "S2", roomId: null },
    ])
    .run();

  await testDb
    .insert(readings)
    .values([{ sensorId: 1, ts: 1700000000000, temperature: 21, humidity: 50, pressure: 1013 }])
    .run();
});

describe("GET /api/rooms", () => {
  it("should return all rooms", async () => {
    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual([
      { id: 1, name: "Living" },
      { id: 2, name: "Empty" },
    ]);
  });
});

describe("GET /api/sensors", () => {
  it("should return all sensors with room info", async () => {
    const response = await getSensors();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual([
      { id: 1, name: "S1", type: "BME280", roomId: 1, roomName: "Living", lastSeenAt: null },
      { id: 2, name: "S2", type: "BME280", roomId: null, roomName: null, lastSeenAt: null },
    ]);
  });
});

describe("GET /api/readings/latest", () => {
  it("should return latest readings", async () => {
    const response = await getReadings();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual([
      {
        roomId: 1,
        roomName: "Living",
        sensorId: 1,
        sensorName: "S1",
        ts: 1700000000000,
        temperature: 21,
        humidity: 50,
        pressure: 1013,
        sensorStatus: "never",
      },
      {
        roomId: 2,
        roomName: "Empty",
        sensorId: null,
        sensorName: null,
        ts: null,
        temperature: null,
        humidity: null,
        pressure: null,
        sensorStatus: null,
      },
      {
        roomId: null,
        roomName: null,
        sensorId: 2,
        sensorName: "S2",
        ts: null,
        temperature: null,
        humidity: null,
        pressure: null,
        sensorStatus: "never",
      },
    ]);
  });
});

describe("GET /api/readings/latest sensorStatus", () => {
  const statuses = async () => {
    const data = (await (await getReadings()).json()) as {
      sensorId: number | null;
      sensorStatus: string | null;
    }[];
    return data.map((row) => [row.sensorId, row.sensorStatus]);
  };

  it("reports online, offline, never and null", async () => {
    const now = Date.now();
    testDb
      .update(sensors)
      .set({ lastSeenAt: now - 60_000 })
      .where(eq(sensors.id, 1))
      .run();
    expect(await statuses()).toEqual([
      [1, "online"],
      [null, null],
      [2, "never"],
    ]);

    testDb
      .update(sensors)
      .set({ lastSeenAt: now - 31 * 60_000 })
      .where(eq(sensors.id, 1))
      .run();
    expect((await statuses())[0]).toEqual([1, "offline"]);
  });

  it("honours the offlineTimeoutMinutes setting", async () => {
    updateSettings(testDb, {
      dataSource: "ingest",
      simulatorIntervalSeconds: 15,
      offlineTimeoutMinutes: 120,
    });
    testDb
      .update(sensors)
      .set({ lastSeenAt: Date.now() - 31 * 60_000 })
      .where(eq(sensors.id, 1))
      .run();
    expect((await statuses())[0]).toEqual([1, "online"]);
  });
});

describe("DB Error Handling", () => {
  beforeEach(() => {
    // Mock holder.db to throw errors
    holder.db = {
      select: () => {
        throw new Error("boom");
      },
      run: () => {
        throw new Error("boom");
      },
    } as unknown;
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("rooms/sensors/latest should return 500 on DB error", async () => {
    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data).toEqual({ error: "Internal error", code: "internal" });
  });

  it("sensors should return 500 on DB error", async () => {
    const response = await getSensors();
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data).toEqual({ error: "Internal error", code: "internal" });
  });

  it("readings/latest should return 500 on DB error", async () => {
    const response = await getReadings();
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data).toEqual({ error: "Internal error", code: "internal" });
  });

  it("status should return 200 {db:offline}", async () => {
    const response = await getStatus();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({ db: "offline" });
  });

  it("status ok -> 200 {db:ok}", async () => {
    // Reset db for this test
    testDb = createDb(":memory:");
    holder.db = testDb;
    // Insert dummy data to make it "ok"
    await testDb.insert(rooms).values({ id: 1, name: "Test" }).run();
    const response = await getStatus();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({ db: "ok" });
  });
});
