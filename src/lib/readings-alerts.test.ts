import { describe, it, expect, beforeEach } from "vitest";
import { sql } from "drizzle-orm";
import { createDb } from "@/db/client";
import { sensors, readings, alerts, rooms } from "@/db/schema";
import { recordReading } from "./readings";
import { upsertThreshold, thresholdSchema } from "./thresholds";

describe("recordReading", () => {
  let db: ReturnType<typeof createDb>;
  let sensorId: number;

  beforeEach(() => {
    db = createDb(":memory:");
    const roomId = db.insert(rooms).values({ name: "R" }).returning().get().id;
    sensorId = db.insert(sensors).values({ name: "S", roomId }).returning().get().id;
    upsertThreshold(db, thresholdSchema.parse({ metric: "temperature", min: 10, max: 20 }));
  });

  it("records reading and creates alert for out-of-range temperature", () => {
    const reading = recordReading(db, { sensorId, temperature: 25, ts: 1000 });
    expect(reading).toMatchObject({ id: expect.any(Number), temperature: 25 });

    const alertsRows = db.select().from(alerts).all();
    expect(alertsRows).toHaveLength(1);
    expect(alertsRows[0]).toMatchObject({
      sensorId,
      metric: "temperature",
      value: 25,
      min: 10,
      max: 20,
      ts: 1000,
    });
  });

  it("records reading without alert for in-range temperature", () => {
    recordReading(db, { sensorId, temperature: 15, ts: 2000 });

    const alertsRows = db.select().from(alerts).all();
    expect(alertsRows).toHaveLength(0);

    const readingsRows = db.select().from(readings).all();
    expect(readingsRows).toHaveLength(1);
    expect(readingsRows[0]?.temperature).toBe(15);
  });

  it("evaluates each metric against its own threshold", () => {
    upsertThreshold(db, thresholdSchema.parse({ metric: "humidity", min: 30, max: 60 }));

    recordReading(db, { sensorId, temperature: 15, humidity: 80, ts: 3000 });

    const alertsRows = db.select().from(alerts).all();
    expect(alertsRows).toHaveLength(1);
    expect(alertsRows[0]).toMatchObject({ metric: "humidity", value: 80, min: 30, max: 60 });
  });

  it("rolls back on trigger failure", () => {
    db.run(
      sql`CREATE TRIGGER fail_alert BEFORE INSERT ON alerts BEGIN SELECT RAISE(ABORT, 'alert insert failed'); END`,
    );

    expect(() => recordReading(db, { sensorId, temperature: 25, ts: 1000 })).toThrow();

    const readingsRows = db.select().from(readings).all();
    expect(readingsRows).toHaveLength(0);

    const sensorRows = db.select().from(sensors).all();
    expect(sensorRows[0]?.lastSeenAt).toBeNull();
  });
});
