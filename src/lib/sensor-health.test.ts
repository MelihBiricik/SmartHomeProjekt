import { describe, it, expect, beforeEach } from "vitest";
import { createDb } from "@/db/client";
import { rooms, sensors, readings } from "@/db/schema";
import { updateSettings } from "./settings";
import { sensorStatus, getLatestWithStatus } from "./sensor-health";

describe("sensorStatus", () => {
  it('returns "never" when lastSeenAt is null', () => {
    const now = Date.now();
    const timeoutMs = 30 * 60 * 1000;
    expect(sensorStatus(null, now, timeoutMs)).toBe("never");
  });

  it('returns "online" when now-lastSeenAt equals timeoutMs', () => {
    const now = Date.now();
    const timeoutMs = 30 * 60 * 1000;
    expect(sensorStatus(now - timeoutMs, now, timeoutMs)).toBe("online");
  });

  it('returns "offline" when now-lastSeenAt > timeoutMs', () => {
    const now = Date.now();
    const timeoutMs = 30 * 60 * 1000;
    expect(sensorStatus(now - 31 * 60 * 1000, now, timeoutMs)).toBe("offline");
  });

  it('returns "online" when lastSeenAt is in the future', () => {
    const now = Date.now();
    const timeoutMs = 30 * 60 * 1000;
    const futureTime = now + 1000;
    expect(sensorStatus(futureTime, now, timeoutMs)).toBe("online");
  });
});

describe("getLatestWithStatus", () => {
  let db: ReturnType<typeof createDb>;

  beforeEach(() => {
    db = createDb(":memory:");
    db.insert(rooms).values({ id: 1, name: "Living" }).run();
    db.insert(sensors).values({ id: 1, name: "Sensor 1", roomId: 1, lastSeenAt: null }).run();
    db.insert(readings).values({ sensorId: 1, ts: Date.now() }).run();
  });

  it("returns sensorStatus null for rooms without sensors", () => {
    const now = Date.now();
    db.insert(rooms).values({ id: 2, name: "Empty" }).run();
    const result = getLatestWithStatus(db, now);
    const roomWithoutSensor = result.find((r) => r.roomId === 2);
    expect(roomWithoutSensor?.sensorStatus).toBeNull();
  });

  it("returns online when sensor lastSeenAt is 10 minutes ago", () => {
    const now = Date.now();
    const tenMinutesAgo = now - 10 * 60 * 1000;
    db.insert(sensors)
      .values({ id: 2, name: "Sensor 2", roomId: 1, lastSeenAt: tenMinutesAgo })
      .run();
    const result = getLatestWithStatus(db, now);
    const sensor = result.find((r) => r.sensorId === 2);
    expect(sensor?.sensorStatus).toBe("online");
  });

  it("returns offline when sensor lastSeenAt is 31 minutes ago", () => {
    const now = Date.now();
    const thirtyOneMinutesAgo = now - 31 * 60 * 1000;
    db.insert(sensors)
      .values({ id: 3, name: "Sensor 3", roomId: 1, lastSeenAt: thirtyOneMinutesAgo })
      .run();
    const result = getLatestWithStatus(db, now);
    const sensor = result.find((r) => r.sensorId === 3);
    expect(sensor?.sensorStatus).toBe("offline");
  });

  it("returns never when sensor lastSeenAt is null", () => {
    const now = Date.now();
    const result = getLatestWithStatus(db, now);
    const sensor = result.find((r) => r.sensorId === 1);
    expect(sensor?.sensorStatus).toBe("never");
  });

  it("returns offline when offlineTimeoutMinutes is 5 and sensor lastSeenAt is 10 minutes ago", () => {
    const now = Date.now();
    const tenMinutesAgo = now - 10 * 60 * 1000;
    updateSettings(db, {
      dataSource: "ingest",
      simulatorIntervalSeconds: 15,
      offlineTimeoutMinutes: 5,
    });
    db.insert(sensors)
      .values({ id: 4, name: "Sensor 4", roomId: 1, lastSeenAt: tenMinutesAgo })
      .run();
    const result = getLatestWithStatus(db, now);
    const sensor = result.find((r) => r.sensorId === 4);
    expect(sensor?.sensorStatus).toBe("offline");
  });

  it("sensor with roomId null also gets a status", () => {
    const now = Date.now();
    db.insert(sensors)
      .values({ id: 5, name: "Sensor 5", roomId: null, lastSeenAt: now - 15 * 60 * 1000 })
      .run();
    const result = getLatestWithStatus(db, now);
    const sensor = result.find((r) => r.sensorId === 5);
    expect(sensor?.sensorStatus).toBe("online");
  });

  it("row has keys roomId, roomName, sensorId, sensorName, ts, temperature, humidity, pressure", () => {
    const now = Date.now();
    db.insert(sensors)
      .values({ id: 6, name: "Sensor 6", roomId: 1, lastSeenAt: now - 15 * 60 * 1000 })
      .run();
    const result = getLatestWithStatus(db, now);
    const sensor = result.find((r) => r.sensorId === 6);
    expect(sensor).toHaveProperty("roomId", 1);
    expect(sensor).toHaveProperty("roomName", "Living");
    expect(sensor).toHaveProperty("sensorId", 6);
    expect(sensor).toHaveProperty("sensorName", "Sensor 6");
    expect(sensor).toHaveProperty("ts");
    expect(sensor).toHaveProperty("temperature");
    expect(sensor).toHaveProperty("humidity");
    expect(sensor).toHaveProperty("pressure");
  });
});
