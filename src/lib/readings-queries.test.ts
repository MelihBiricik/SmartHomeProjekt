import { describe, it, expect } from "vitest";
import { createDb } from "@/db/client";
import { rooms, sensors, readings } from "@/db/schema";
import { bucketSeconds, getHistory, getLiveReadings, getStats } from "./queries";

const NOW = 1_700_000_000_000;
const HOUR = 3_600_000;
const MINUTE = 60_000;

function seed() {
  const db = createDb(":memory:");
  db.insert(rooms).values({ id: 1, name: "Living" }).run();
  db.insert(rooms).values({ id: 2, name: "Bedroom" }).run();
  db.insert(sensors).values({ id: 1, name: "S1", roomId: 1 }).run();
  db.insert(sensors).values({ id: 2, name: "S2", roomId: 2 }).run();
  db.insert(sensors).values({ id: 3, name: "S3", roomId: null }).run();
  return db;
}

describe("bucketSeconds", () => {
  it("24 hours -> 900", () => {
    expect(bucketSeconds(24)).toBe(900);
  });

  it("720 hours -> 6480", () => {
    expect(bucketSeconds(720)).toBe(6480);
  });

  it("1 hour -> 900", () => {
    expect(bucketSeconds(1)).toBe(900);
  });
});

describe("getHistory", () => {
  it("two readings in same bucket", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 2000,
        temperature: 22,
        humidity: 55,
        pressure: 1014,
      })
      .run();

    const result = getHistory(db, { hours: 1, roomId: 1, now: NOW });
    expect(result.bucketSeconds).toBe(900);
    expect(result.points).toEqual([
      {
        sensorId: 1,
        roomId: 1,
        roomName: "Living",
        bucketStart: aligned,
        temperature: 21,
        humidity: 52.5,
        pressure: 1013.5,
      },
    ]);
  });

  it("different bucket gives second point", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 900000 + 1000,
        temperature: 25,
        humidity: 60,
        pressure: 1015,
      })
      .run();

    const result = getHistory(db, { hours: 1, roomId: 1, now: NOW });
    expect(result.points).toHaveLength(2);
    expect(result.points[0]?.bucketStart).toBe(aligned);
    expect(result.points[1]?.bucketStart).toBe(aligned + 900000);
  });

  it("includes sensor 3 with null room", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 3,
        ts: aligned + 2000,
        temperature: 18,
        humidity: null,
        pressure: 1012,
      })
      .run();

    const result = getHistory(db, { hours: 1, now: NOW });
    expect(result.points).toHaveLength(2);
    expect(result.points).toContainEqual({
      sensorId: 1,
      roomId: 1,
      roomName: "Living",
      bucketStart: aligned,
      temperature: 20,
      humidity: 50,
      pressure: 1013,
    });
    expect(result.points).toContainEqual({
      sensorId: 3,
      roomId: null,
      roomName: null,
      bucketStart: aligned,
      temperature: 18,
      humidity: null,
      pressure: 1012,
    });
  });

  it("roomId filter returns only that room's sensors", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 2,
        ts: aligned + 2000,
        temperature: 22,
        humidity: 55,
        pressure: 1014,
      })
      .run();

    const result = getHistory(db, { hours: 1, roomId: 1, now: NOW });
    expect(result.points).toHaveLength(1);
    expect(result.points[0]?.sensorId).toBe(1);
  });

  it("reading older than hours is excluded", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: NOW - 2 * HOUR,
        temperature: 18,
        humidity: 45,
        pressure: 1011,
      })
      .run();

    const result = getHistory(db, { hours: 1, roomId: 1, now: NOW });
    expect(result.points).toHaveLength(1);
    expect(result.points[0]?.temperature).toBe(20);
  });
});

describe("getLiveReadings", () => {
  it("newest first", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 2000,
        temperature: 22,
        humidity: 55,
        pressure: 1014,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();

    const result = getLiveReadings(db, { minutes: 60, limit: 10, now: NOW });
    expect(result).toHaveLength(2);
    expect(result[0]?.ts).toBe(aligned + 2000);
    expect(result[1]?.ts).toBe(aligned + 1000);
  });

  it("limit 1 returns only the newest", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 2000,
        temperature: 22,
        humidity: 55,
        pressure: 1014,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();

    const result = getLiveReadings(db, { minutes: 60, limit: 1, now: NOW });
    expect(result).toHaveLength(1);
    expect(result[0]?.ts).toBe(aligned + 2000);
  });

  it("reading older than minutes excluded", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: NOW - 2 * HOUR,
        temperature: 18,
        humidity: 45,
        pressure: 1011,
      })
      .run();

    const result = getLiveReadings(db, { minutes: 60, limit: 10, now: NOW });
    expect(result).toHaveLength(1);
    expect(result[0]?.ts).toBe(aligned + 1000);
  });

  it("roomId filter", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 2,
        ts: aligned + 2000,
        temperature: 22,
        humidity: 55,
        pressure: 1014,
      })
      .run();

    const result = getLiveReadings(db, { minutes: 60, limit: 10, roomId: 1, now: NOW });
    expect(result).toHaveLength(1);
    expect(result[0]?.sensorId).toBe(1);
  });

  it("sensor 3 reading has roomId null", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 3,
        ts: aligned + 2000,
        temperature: 18,
        humidity: null,
        pressure: 1012,
      })
      .run();

    const result = getLiveReadings(db, { minutes: 60, limit: 10, now: NOW });
    expect(result).toHaveLength(2);
    expect(result.find((r) => r.sensorId === 3)?.roomId).toBeNull();
  });
});

describe("getStats", () => {
  it("sensor 1 with temps 10, 20, 25 and humidity null", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 10,
        humidity: null,
        pressure: 1010,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 2000,
        temperature: 20,
        humidity: null,
        pressure: 1012,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 3000,
        temperature: 25,
        humidity: null,
        pressure: 1015,
      })
      .run();

    const result = getStats(db, { hours: 1, roomId: 1, now: NOW });
    expect(result).toEqual([
      {
        sensorId: 1,
        roomId: 1,
        roomName: "Living",
        count: 3,
        temperature: { min: 10, max: 25, avg: 18.33 },
        humidity: { min: null, max: null, avg: null },
        pressure: { min: 1010, max: 1015, avg: 1012.33 },
      },
    ]);
  });

  it("sensor without readings is not listed", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();

    const result = getStats(db, { hours: 1, now: NOW });
    expect(result).toHaveLength(1);
    expect(result[0]?.sensorId).toBe(1);
  });

  it("roomId filter", () => {
    const db = seed();
    const aligned = Math.floor((NOW - 30 * MINUTE) / 900000) * 900000;
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: aligned + 1000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 2,
        ts: aligned + 2000,
        temperature: 22,
        humidity: 55,
        pressure: 1014,
      })
      .run();

    const result = getStats(db, { hours: 1, roomId: 1, now: NOW });
    expect(result).toHaveLength(1);
    expect(result[0]?.sensorId).toBe(1);
  });
});
