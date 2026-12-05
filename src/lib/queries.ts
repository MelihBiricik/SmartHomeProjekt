import { and, asc, eq, isNull, max } from "drizzle-orm";
import type { Db } from "@/db/client";
import { readings, rooms, sensors } from "@/db/schema";

export type LatestReading = {
  roomId: number | null;
  roomName: string | null;
  sensorId: number | null;
  sensorName: string | null;
  ts: number | null;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
};

export function listRooms(db: Db) {
  return db.select({ id: rooms.id, name: rooms.name }).from(rooms).orderBy(asc(rooms.id)).all();
}

export function listSensors(db: Db) {
  return db
    .select({
      id: sensors.id,
      name: sensors.name,
      type: sensors.type,
      roomId: sensors.roomId,
      roomName: rooms.name,
      lastSeenAt: sensors.lastSeenAt,
    })
    .from(sensors)
    .leftJoin(rooms, eq(sensors.roomId, rooms.id))
    .orderBy(asc(sensors.id))
    .all();
}

export function getLatestReadings(db: Db): LatestReading[] {
  const latest = db
    .select({
      sensorId: readings.sensorId,
      maxTs: max(readings.ts).as("max_ts"),
    })
    .from(readings)
    .groupBy(readings.sensorId)
    .as("latest");

  const queryA = db
    .select({
      roomId: rooms.id,
      roomName: rooms.name,
      sensorId: sensors.id,
      sensorName: sensors.name,
      ts: readings.ts,
      temperature: readings.temperature,
      humidity: readings.humidity,
      pressure: readings.pressure,
    })
    .from(rooms)
    .leftJoin(sensors, eq(sensors.roomId, rooms.id))
    .leftJoin(latest, eq(latest.sensorId, sensors.id))
    .leftJoin(readings, and(eq(readings.sensorId, sensors.id), eq(readings.ts, latest.maxTs)))
    .orderBy(asc(rooms.id), asc(sensors.id));

  const queryB = db
    .select({
      sensorId: sensors.id,
      sensorName: sensors.name,
      ts: readings.ts,
      temperature: readings.temperature,
      humidity: readings.humidity,
      pressure: readings.pressure,
    })
    .from(sensors)
    .leftJoin(latest, eq(latest.sensorId, sensors.id))
    .leftJoin(readings, and(eq(readings.sensorId, sensors.id), eq(readings.ts, latest.maxTs)))
    .where(isNull(sensors.roomId))
    .orderBy(asc(sensors.id));

  const withoutRoom = queryB.all().map((row) => ({ roomId: null, roomName: null, ...row }));
  return [...queryA.all(), ...withoutRoom];
}
