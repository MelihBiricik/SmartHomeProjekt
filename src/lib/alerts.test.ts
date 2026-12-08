import { describe, it, expect, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import { createDb } from "@/db/client";
import { rooms, sensors, alerts, METRICS } from "@/db/schema";
import { evaluateReading } from "./alerts";
import { upsertThreshold, thresholdSchema } from "./thresholds";

type Metric = (typeof METRICS)[number];

let db: ReturnType<typeof createDb>;

beforeEach(() => {
  db = createDb(":memory:");
});

const seedRoom = (name: string) => db.insert(rooms).values({ name }).returning().get().id;
const seedSensor = (roomId: number | null) =>
  db.insert(sensors).values({ name: "S", roomId }).returning().get().id;
const setGlobal = (metric: Metric, min?: number | null, max?: number | null) =>
  upsertThreshold(db, thresholdSchema.parse({ metric, min, max }));
const setRoom = (roomId: number, metric: Metric, min?: number | null, max?: number | null) =>
  upsertThreshold(db, thresholdSchema.parse({ metric, min, max, roomId }));

describe("evaluateReading", () => {
  it("below min creates alert with snapshot", () => {
    const roomId = seedRoom("R");
    const sensorId = seedSensor(roomId);
    setGlobal("temperature", 10, 20);
    const result = evaluateReading(db, { sensorId, roomId, values: { temperature: 5 }, ts: 1000 });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      metric: "temperature",
      value: 5,
      min: 10,
      max: 20,
      ts: 1000,
    });
  });

  it("above max creates alert", () => {
    const roomId = seedRoom("R");
    const sensorId = seedSensor(roomId);
    setGlobal("temperature", 10, 20);
    const result = evaluateReading(db, { sensorId, roomId, values: { temperature: 25 }, ts: 1000 });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      metric: "temperature",
      value: 25,
      min: 10,
      max: 20,
      ts: 1000,
    });
  });

  it("exactly on min and max creates none", () => {
    const roomId = seedRoom("R");
    const sensorId = seedSensor(roomId);
    setGlobal("temperature", 10, 20);
    expect(
      evaluateReading(db, { sensorId, roomId, values: { temperature: 10 }, ts: 1000 }),
    ).toHaveLength(0);
    expect(
      evaluateReading(db, { sensorId, roomId, values: { temperature: 20 }, ts: 1000 }),
    ).toHaveLength(0);
  });

  it("in range creates none", () => {
    const roomId = seedRoom("R");
    const sensorId = seedSensor(roomId);
    setGlobal("temperature", 10, 20);
    expect(
      evaluateReading(db, { sensorId, roomId, values: { temperature: 15 }, ts: 1000 }),
    ).toHaveLength(0);
  });

  it("null/undefined value skipped", () => {
    const roomId = seedRoom("R");
    const sensorId = seedSensor(roomId);
    setGlobal("temperature", 10, 20);
    expect(
      evaluateReading(db, { sensorId, roomId, values: { temperature: null }, ts: 1000 }),
    ).toHaveLength(0);
    expect(
      evaluateReading(db, { sensorId, roomId, values: { temperature: undefined }, ts: 1000 }),
    ).toHaveLength(0);
  });

  it("open alert not duplicated", () => {
    const roomId = seedRoom("R");
    const sensorId = seedSensor(roomId);
    setGlobal("temperature", 10, 20);
    evaluateReading(db, { sensorId, roomId, values: { temperature: 5 }, ts: 1000 });
    expect(
      evaluateReading(db, { sensorId, roomId, values: { temperature: 5 }, ts: 1001 }),
    ).toHaveLength(0);
    expect(db.select().from(alerts).all()).toHaveLength(1);
  });

  it("acknowledgedAt creates new alert", () => {
    const roomId = seedRoom("R");
    const sensorId = seedSensor(roomId);
    setGlobal("temperature", 10, 20);
    evaluateReading(db, { sensorId, roomId, values: { temperature: 5 }, ts: 1000 });
    const alert = db.select().from(alerts).get();
    db.update(alerts)
      .set({ acknowledgedAt: 2000 })
      .where(eq(alerts.id, alert?.id ?? 0))
      .run();
    expect(
      evaluateReading(db, { sensorId, roomId, values: { temperature: 5 }, ts: 1001 }),
    ).toHaveLength(1);
  });

  it("another sensor with the same breach gets its own alert", () => {
    const roomId = seedRoom("R");
    const first = seedSensor(roomId);
    const second = seedSensor(roomId);
    setGlobal("temperature", 10, 20);
    evaluateReading(db, { sensorId: first, roomId, values: { temperature: 5 }, ts: 1000 });
    const result = evaluateReading(db, {
      sensorId: second,
      roomId,
      values: { temperature: 5 },
      ts: 1000,
    });
    expect(result).toHaveLength(1);
    expect(db.select().from(alerts).all()).toHaveLength(2);
  });

  it("sensor without room uses global threshold", () => {
    const sensorId = seedSensor(null);
    setGlobal("temperature", 10, 20);
    const result = evaluateReading(db, {
      sensorId,
      roomId: null,
      values: { temperature: 5 },
      ts: 1000,
    });
    expect(result).toHaveLength(1);
  });

  it("room threshold overrides global", () => {
    const roomId = seedRoom("R");
    const sensorId = seedSensor(roomId);
    setGlobal("temperature", 10, 30);
    setRoom(roomId, "temperature", 10, 40);
    expect(
      evaluateReading(db, { sensorId, roomId, values: { temperature: 35 }, ts: 1000 }),
    ).toHaveLength(0);
    expect(
      evaluateReading(db, { sensorId, roomId: null, values: { temperature: 35 }, ts: 1000 }),
    ).toHaveLength(1);
  });

  it("several metrics violating create one alert each", () => {
    const roomId = seedRoom("R");
    const sensorId = seedSensor(roomId);
    setGlobal("temperature", 10, 20);
    setGlobal("humidity", 50, 60);
    const result = evaluateReading(db, {
      sensorId,
      roomId,
      values: { temperature: 5, humidity: 65 },
      ts: 1000,
    });
    expect(result).toHaveLength(2);
  });
});
