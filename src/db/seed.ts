import { eq } from "drizzle-orm";
import type { Db } from "./client";
import { rooms, sensors, readings, products } from "./schema";
import {
  SEED_ROOMS,
  SEED_SENSORS,
  READING_PROFILES,
  DEFAULT_PROFILE,
  SEED_PRODUCTS,
} from "./seed-data";

const READING_DAYS = 7;
const READING_INTERVAL_MS = 15 * 60 * 1000;
const INSERT_CHUNK_SIZE = 500;

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

function seedRooms(tx: Tx): void {
  const existingNames = tx.select({ name: rooms.name }).from(rooms).all();
  const existingSet = new Set(existingNames.map((r) => r.name));
  const toInsert = SEED_ROOMS.filter((name) => !existingSet.has(name));
  if (toInsert.length) {
    tx.insert(rooms)
      .values(toInsert.map((name) => ({ name })))
      .run();
  }
}

function seedSensors(tx: Tx): void {
  const existingNames = tx.select({ name: sensors.name }).from(sensors).all();
  const existingSet = new Set(existingNames.map((s) => s.name));
  const roomMap = new Map(
    tx
      .select({ id: rooms.id, name: rooms.name })
      .from(rooms)
      .all()
      .map((r) => [r.name, r.id]),
  );

  const toInsert = SEED_SENSORS.filter((s) => !existingSet.has(s.name)).map((s) => ({
    name: s.name,
    roomId: roomMap.get(s.roomName),
  }));

  if (toInsert.length) {
    tx.insert(sensors).values(toInsert).run();
  }
}

function seedReadings(tx: Tx, now: number): void {
  const seededSensors = tx.select({ id: sensors.id, roomId: sensors.roomId }).from(sensors).all();
  const roomNames = new Map(
    tx
      .select({ id: rooms.id, name: rooms.name })
      .from(rooms)
      .all()
      .map((r) => [r.id, r.name]),
  );

  for (const sensor of seededSensors) {
    const hasReadings = tx
      .select({ id: readings.id })
      .from(readings)
      .where(eq(readings.sensorId, sensor.id))
      .limit(1)
      .all();

    if (hasReadings.length > 0) continue;

    const roomName = sensor.roomId === null ? undefined : roomNames.get(sensor.roomId);
    const profile = (roomName && READING_PROFILES[roomName]) || DEFAULT_PROFILE;

    const points: (typeof readings.$inferInsert)[] = [];
    const start = now - READING_DAYS * 24 * 60 * 60 * 1000;

    for (let ts = start; ts <= now; ts += READING_INTERVAL_MS) {
      const date = new Date(ts);
      const hour = date.getHours() + date.getMinutes() / 60;
      const dailyCycle = Math.sin(((hour - 6) / 24) * 2 * Math.PI);

      const temperature =
        Math.round((profile.temperature + dailyCycle * 2.5 + (Math.random() - 0.5) * 0.8) * 100) /
        100;
      const humidity =
        Math.round((profile.humidity - dailyCycle * 5 + (Math.random() - 0.5) * 4) * 100) / 100;
      const pressure =
        Math.round(
          (profile.pressure + Math.sin(ts / 8.64e7) * 6 + (Math.random() - 0.5) * 1.5) * 100,
        ) / 100;

      points.push({
        sensorId: sensor.id,
        ts,
        temperature,
        humidity,
        pressure,
      });
    }

    for (let i = 0; i < points.length; i += INSERT_CHUNK_SIZE) {
      tx.insert(readings)
        .values(points.slice(i, i + INSERT_CHUNK_SIZE))
        .run();
    }
  }
}

function seedProducts(tx: Tx): void {
  const existingSlugs = tx.select({ slug: products.slug }).from(products).all();
  const existingSet = new Set(existingSlugs.map((p) => p.slug));
  const toInsert = SEED_PRODUCTS.filter((p) => !existingSet.has(p.slug));
  if (toInsert.length) {
    tx.insert(products).values(toInsert).run();
  }
}

export function seedDatabase(db: Db, now = Date.now()): void {
  db.transaction((tx) => {
    seedRooms(tx);
    seedSensors(tx);
    seedReadings(tx, now);
    seedProducts(tx);
  });
}
