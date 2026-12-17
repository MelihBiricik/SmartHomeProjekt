import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { rooms, sensors, type Sensor } from "@/db/schema";
import { idSchema, RoomNotFoundError } from "./admin-rooms";

export const SENSOR_NAME_MAX = 50;
export const SENSOR_TYPE_MAX = 30;
export const DEFAULT_SENSOR_TYPE = "BME280";

export const sensorInputSchema = z.object({
  name: z.string().trim().min(1).max(SENSOR_NAME_MAX),
  type: z.string().trim().min(1).max(SENSOR_TYPE_MAX).default(DEFAULT_SENSOR_TYPE),
  roomId: idSchema.nullable().default(null),
});

export class SensorNotFoundError extends Error {
  constructor() {
    super("Sensor not found");
    this.name = "SensorNotFoundError";
  }
}

export type SensorWithRoom = {
  id: number;
  name: string;
  type: string;
  roomId: number | null;
  roomName: string | null;
  lastSeenAt: number | null;
};

export function listSensors(db: Db): SensorWithRoom[] {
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
    .orderBy(sensors.id)
    .all();
}

export function createSensor(
  db: Db,
  input: { name: string; type: string; roomId: number | null },
): Sensor {
  if (input.roomId !== null) {
    const room = db.select().from(rooms).where(eq(rooms.id, input.roomId)).get();
    if (!room) {
      throw new RoomNotFoundError();
    }
  }

  const result = db
    .insert(sensors)
    .values({
      name: input.name,
      type: input.type,
      roomId: input.roomId,
    })
    .returning()
    .get();

  return result;
}

export function assignSensorRoom(db: Db, sensorId: number, roomId: number | null): void {
  const sensor = db.select().from(sensors).where(eq(sensors.id, sensorId)).get();
  if (!sensor) {
    throw new SensorNotFoundError();
  }

  if (roomId !== null) {
    const room = db.select().from(rooms).where(eq(rooms.id, roomId)).get();
    if (!room) {
      throw new RoomNotFoundError();
    }
  }

  db.update(sensors).set({ roomId }).where(eq(sensors.id, sensorId)).run();
}
