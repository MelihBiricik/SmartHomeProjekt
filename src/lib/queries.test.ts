import { describe, it, expect } from "vitest";
import { createDb } from "@/db/client";
import { rooms, sensors, readings } from "@/db/schema";
import { listRooms, listSensors, getLatestReadings } from "./queries";

describe("listRooms", () => {
  it("returns empty array for empty db", () => {
    const db = createDb(":memory:");
    const result = listRooms(db);
    expect(result).toEqual([]);
  });

  it("orders rooms by id", () => {
    const db = createDb(":memory:");
    db.insert(rooms).values({ id: 2, name: "B" }).run();
    db.insert(rooms).values({ id: 1, name: "A" }).run();
    const result = listRooms(db);
    expect(result).toEqual([
      { id: 1, name: "A" },
      { id: 2, name: "B" },
    ]);
  });
});

describe("listSensors", () => {
  it("returns sensors with roomName for sensors with room, null for sensors without room", () => {
    const db = createDb(":memory:");
    db.insert(rooms).values({ id: 1, name: "Room 1" }).run();
    db.insert(sensors)
      .values({ id: 1, name: "Sensor 1", type: "temp", roomId: 1, lastSeenAt: 1700000000000 })
      .run();
    db.insert(sensors)
      .values({ id: 2, name: "Sensor 2", type: "hum", roomId: null, lastSeenAt: 1700000000000 })
      .run();
    const result = listSensors(db);
    expect(result).toEqual([
      {
        id: 1,
        name: "Sensor 1",
        type: "temp",
        roomId: 1,
        roomName: "Room 1",
        lastSeenAt: 1700000000000,
      },
      {
        id: 2,
        name: "Sensor 2",
        type: "hum",
        roomId: null,
        roomName: null,
        lastSeenAt: 1700000000000,
      },
    ]);
  });
});

describe("getLatestReadings - rooms and sensors", () => {
  it("returns newest reading for room with sensor", () => {
    const db = createDb(":memory:");
    db.insert(rooms).values({ id: 1, name: "Room 1" }).run();
    db.insert(sensors)
      .values({ id: 1, name: "Sensor 1", type: "temp", roomId: 1, lastSeenAt: 1700000000000 })
      .run();
    const oldTs = 1704067200000;
    const newTs = 1704153600000;
    db.insert(readings)
      .values({ sensorId: 1, ts: oldTs, temperature: 20, humidity: 50, pressure: 1013 })
      .run();
    db.insert(readings)
      .values({ sensorId: 1, ts: newTs, temperature: 21, humidity: 51, pressure: 1014 })
      .run();
    const result = getLatestReadings(db);
    expect(result).toEqual([
      {
        roomId: 1,
        roomName: "Room 1",
        sensorId: 1,
        sensorName: "Sensor 1",
        ts: newTs,
        temperature: 21,
        humidity: 51,
        pressure: 1014,
      },
    ]);
  });

  it("returns row with null values for room without sensor", () => {
    const db = createDb(":memory:");
    db.insert(rooms).values({ id: 1, name: "Room 1" }).run();
    const result = getLatestReadings(db);
    expect(result).toEqual([
      {
        roomId: 1,
        roomName: "Room 1",
        sensorId: null,
        sensorName: null,
        ts: null,
        temperature: null,
        humidity: null,
        pressure: null,
      },
    ]);
  });
});

describe("getLatestReadings - empty rooms and sensors", () => {
  it("returns row with null values for sensor without readings in a room", () => {
    const db = createDb(":memory:");
    db.insert(rooms).values({ id: 1, name: "Room 1" }).run();
    db.insert(sensors)
      .values({ id: 1, name: "Sensor 1", type: "temp", roomId: 1, lastSeenAt: 1700000000000 })
      .run();
    const result = getLatestReadings(db);
    expect(result).toEqual([
      {
        roomId: 1,
        roomName: "Room 1",
        sensorId: 1,
        sensorName: "Sensor 1",
        ts: null,
        temperature: null,
        humidity: null,
        pressure: null,
      },
    ]);
  });
});

describe("getLatestReadings - sensors without room", () => {
  it("returns row with null room fields for sensor without room with a reading", () => {
    const db = createDb(":memory:");
    db.insert(sensors)
      .values({ id: 1, name: "Sensor 1", type: "temp", roomId: null, lastSeenAt: 1700000000000 })
      .run();
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: 1700000000000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();
    const result = getLatestReadings(db);
    expect(result).toEqual([
      {
        roomId: null,
        roomName: null,
        sensorId: 1,
        sensorName: "Sensor 1",
        ts: 1700000000000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      },
    ]);
  });
});

describe("getLatestReadings - ordering", () => {
  it("orders results by roomId then sensorId", () => {
    const db = createDb(":memory:");
    db.insert(rooms).values({ id: 2, name: "Room 2" }).run();
    db.insert(rooms).values({ id: 1, name: "Room 1" }).run();
    db.insert(sensors)
      .values({ id: 2, name: "Sensor 2", type: "temp", roomId: 2, lastSeenAt: 1700000000000 })
      .run();
    db.insert(sensors)
      .values({ id: 1, name: "Sensor 1", type: "temp", roomId: 1, lastSeenAt: 1700000000000 })
      .run();
    db.insert(sensors)
      .values({ id: 3, name: "Sensor 3", type: "temp", roomId: 1, lastSeenAt: 1700000000000 })
      .run();
    const ts = 1700000000000;
    db.insert(readings)
      .values({ sensorId: 2, ts: ts, temperature: 20, humidity: 50, pressure: 1013 })
      .run();
    db.insert(readings)
      .values({ sensorId: 1, ts: ts, temperature: 21, humidity: 51, pressure: 1014 })
      .run();
    db.insert(readings)
      .values({ sensorId: 3, ts: ts, temperature: 22, humidity: 52, pressure: 1015 })
      .run();
    const result = getLatestReadings(db);
    expect(result).toEqual([
      {
        roomId: 1,
        roomName: "Room 1",
        sensorId: 1,
        sensorName: "Sensor 1",
        ts,
        temperature: 21,
        humidity: 51,
        pressure: 1014,
      },
      {
        roomId: 1,
        roomName: "Room 1",
        sensorId: 3,
        sensorName: "Sensor 3",
        ts,
        temperature: 22,
        humidity: 52,
        pressure: 1015,
      },
      {
        roomId: 2,
        roomName: "Room 2",
        sensorId: 2,
        sensorName: "Sensor 2",
        ts,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      },
    ]);
  });
});

describe("getLatestReadings - ties", () => {
  it("returns exactly one row carrying the reading with the higher id when two readings share the same ts", () => {
    const db = createDb(":memory:");
    db.insert(rooms).values({ id: 1, name: "Room 1" }).run();
    db.insert(sensors)
      .values({
        id: 1,
        name: "Sensor 1",
        type: "temp",
        roomId: 1,
        lastSeenAt: 1700000000000,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: 1700000000000,
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      })
      .run();
    db.insert(readings)
      .values({
        sensorId: 1,
        ts: 1700000000000,
        temperature: 25,
        humidity: 55,
        pressure: 1015,
      })
      .run();
    const result = getLatestReadings(db);
    expect(result).toHaveLength(1);
    expect(result[0]?.temperature).toBe(25);
  });
});
