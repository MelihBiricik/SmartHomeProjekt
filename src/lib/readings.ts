import { eq } from "drizzle-orm";
import { evaluateReading } from "./alerts";
import type { Db } from "@/db/client";
import { readings, sensors, type Reading } from "@/db/schema";

export class SensorNotFoundError extends Error {
  constructor(sensorId: number) {
    super(`Sensor with id ${sensorId} not found`);
    this.name = "SensorNotFoundError";
  }
}

export type RecordReadingInput = {
  sensorId: number;
  temperature?: number | null;
  humidity?: number | null;
  pressure?: number | null;
  ts?: number;
};

export function recordReading(
  db: Db,
  input: RecordReadingInput,
  now: number = Date.now(),
): Reading {
  return db.transaction((tx) => {
    // Select sensor by id
    const sensor = tx.select().from(sensors).where(eq(sensors.id, input.sensorId)).get();

    if (!sensor) {
      throw new SensorNotFoundError(input.sensorId);
    }

    // Set timestamp
    const ts = input.ts ?? now;

    // Insert reading
    const inserted = tx
      .insert(readings)
      .values({
        sensorId: input.sensorId,
        ts,
        temperature: input.temperature ?? null,
        humidity: input.humidity ?? null,
        pressure: input.pressure ?? null,
      })
      .returning()
      .get();

    // Update sensor's lastSeenAt to max(existing, ts)
    tx.update(sensors)
      .set({
        lastSeenAt: sensor.lastSeenAt === null ? ts : Math.max(sensor.lastSeenAt, ts),
      })
      .where(eq(sensors.id, input.sensorId))
      .run();

    // Evaluate reading
    evaluateReading(tx, {
      sensorId: input.sensorId,
      roomId: sensor.roomId,
      values: {
        temperature: input.temperature,
        humidity: input.humidity,
        pressure: input.pressure,
      },
      ts,
    });

    return inserted;
  });
}
