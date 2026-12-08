import { eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { rooms, type Room } from "@/db/schema";
import { z } from "zod";

export const ROOM_NAME_MAX = 50;
export const roomNameSchema = z.string().trim().min(1).max(ROOM_NAME_MAX);
export const idSchema = z.coerce.number().int().positive();

export class RoomNotFoundError extends Error {
  constructor() {
    super("Room not found");
    this.name = "RoomNotFoundError";
  }
}

export class RoomExistsError extends Error {
  constructor() {
    super("Room already exists");
    this.name = "RoomExistsError";
  }
}

export type RoomWithCount = {
  id: number;
  name: string;
  sensorCount: number;
};

export function listRooms(db: Db): RoomWithCount[] {
  return db
    .select({
      id: rooms.id,
      name: rooms.name,
      sensorCount: sql<number>`(
        SELECT COUNT(*) FROM sensors WHERE sensors.room_id = rooms.id
      )`,
    })
    .from(rooms)
    .orderBy(rooms.name)
    .all();
}

export function createRoom(db: Db, name: string): Room {
  const existing = db.select().from(rooms).where(eq(rooms.name, name)).get();

  if (existing) {
    throw new RoomExistsError();
  }

  try {
    return db.insert(rooms).values({ name }).returning().get();
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE")) {
      throw new RoomExistsError();
    }
    throw error;
  }
}

export function renameRoom(db: Db, id: number, name: string): Room {
  const existing = db.select().from(rooms).where(eq(rooms.id, id)).get();

  if (!existing) {
    throw new RoomNotFoundError();
  }

  const nameConflict = db.select().from(rooms).where(eq(rooms.name, name)).get();

  if (nameConflict && nameConflict.id !== id) {
    throw new RoomExistsError();
  }

  return db.update(rooms).set({ name }).where(eq(rooms.id, id)).returning().get();
}

export function deleteRoom(db: Db, id: number): void {
  const existing = db.select().from(rooms).where(eq(rooms.id, id)).get();

  if (!existing) {
    throw new RoomNotFoundError();
  }

  db.delete(rooms).where(eq(rooms.id, id)).run();
}
