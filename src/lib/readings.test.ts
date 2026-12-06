import { describe, it, expect, beforeEach } from "vitest";
import { createDb } from "@/db/client";
import { sensors, readings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { recordReading, SensorNotFoundError } from "./readings";

describe("recordReading", () => {
  let db: ReturnType<typeof createDb>;

  beforeEach(() => {
    db = createDb(":memory:");
    db.insert(sensors).values({ id: 1, name: "S1" }).run();
  });

  it("inserts reading with given values and sets sensors.lastSeenAt = ts", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    const result = recordReading(db, {
      sensorId: 1,
      temperature: 25.5,
      humidity: 60,
      pressure: 1013,
      ts: now,
    });

    expect(result).toMatchObject({
      sensorId: 1,
      temperature: 25.5,
      humidity: 60,
      pressure: 1013,
      ts: now,
    });

    const sensor = db.select().from(sensors).where(eq(sensors.id, 1)).get();
    expect(sensor?.lastSeenAt).toEqual(now);
  });

  it("uses now when ts omitted and missing values stored as null", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    const result = recordReading(
      db,
      {
        sensorId: 1,
        temperature: 25.5,
      },
      now,
    );

    expect(result).toMatchObject({
      sensorId: 1,
      temperature: 25.5,
      humidity: null,
      pressure: null,
      ts: now,
    });

    const sensor = db.select().from(sensors).where(eq(sensors.id, 1)).get();
    expect(sensor?.lastSeenAt).toEqual(now);
  });

  it("older ts than lastSeenAt inserts the reading but lastSeenAt does not move backwards", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    const older = Date.parse("2023-12-01T00:00:00Z");

    recordReading(db, {
      sensorId: 1,
      temperature: 25.5,
      ts: now,
    });

    const sensorBefore = db.select().from(sensors).where(eq(sensors.id, 1)).get();
    expect(sensorBefore?.lastSeenAt).toEqual(now);

    recordReading(db, {
      sensorId: 1,
      temperature: 26.0,
      ts: older,
    });

    const sensorAfter = db.select().from(sensors).where(eq(sensors.id, 1)).get();
    expect(sensorAfter?.lastSeenAt).toEqual(now);

    const rows = db
      .select()
      .from(readings)
      .where(eq(readings.sensorId, 1))
      .orderBy(readings.id)
      .all();
    expect(rows).toHaveLength(2);
    expect(rows[0]?.ts).toEqual(now);
    expect(rows[1]?.ts).toEqual(older);
  });

  it("newer ts moves lastSeenAt forward", () => {
    const now = Date.parse("2024-01-01T00:00:00Z");
    const newer = Date.parse("2024-01-02T00:00:00Z");

    recordReading(db, {
      sensorId: 1,
      temperature: 25.5,
      ts: now,
    });

    const sensorBefore = db.select().from(sensors).where(eq(sensors.id, 1)).get();
    expect(sensorBefore?.lastSeenAt).toEqual(now);

    recordReading(db, {
      sensorId: 1,
      temperature: 26.0,
      ts: newer,
    });

    const sensorAfter = db.select().from(sensors).where(eq(sensors.id, 1)).get();
    expect(sensorAfter?.lastSeenAt).toEqual(newer);

    const rows = db
      .select()
      .from(readings)
      .where(eq(readings.sensorId, 1))
      .orderBy(readings.id)
      .all();
    expect(rows).toHaveLength(2);
    expect(rows[0]?.ts).toEqual(now);
    expect(rows[1]?.ts).toEqual(newer);
  });

  it("unknown sensor throws SensorNotFoundError and inserts no reading rows", () => {
    expect(() => {
      recordReading(db, {
        sensorId: 999,
        temperature: 25.5,
      });
    }).toThrow(SensorNotFoundError);

    const rows = db.select().from(readings).all();
    expect(rows).toHaveLength(0);
  });
});
