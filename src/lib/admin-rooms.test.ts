import { describe, it, expect, beforeEach } from "vitest";
import { createDb } from "@/db/client";
import { rooms, sensors } from "@/db/schema";
import {
  roomNameSchema,
  idSchema,
  createRoom,
  renameRoom,
  deleteRoom,
  listRooms,
  RoomExistsError,
  RoomNotFoundError,
  ROOM_NAME_MAX,
} from "./admin-rooms";

describe("schemas", () => {
  it("trims room names", () => {
    expect(roomNameSchema.parse("  Kitchen  ")).toBe("Kitchen");
  });

  it.each(["", "   ", "x".repeat(ROOM_NAME_MAX + 1)])("rejects room name %j", (name) => {
    expect(roomNameSchema.safeParse(name).success).toBe(false);
  });

  it("accepts a room name of the maximum length", () => {
    expect(roomNameSchema.safeParse("x".repeat(ROOM_NAME_MAX)).success).toBe(true);
  });

  it("coerces ids from form strings", () => {
    expect(idSchema.parse("3")).toBe(3);
  });

  it.each(["0", "-1", "1.5", "abc"])("rejects id %j", (id) => {
    expect(idSchema.safeParse(id).success).toBe(false);
  });
});

describe("admin-rooms", () => {
  let db: ReturnType<typeof createDb>;

  beforeEach(() => {
    db = createDb(":memory:");
  });

  it("creates rooms and lists them by name with sensor counts", () => {
    const b = createRoom(db, "B room");
    createRoom(db, "A room");
    db.insert(sensors).values({ name: "s1", roomId: b.id }).run();
    db.insert(sensors).values({ name: "s2", roomId: b.id }).run();

    expect(listRooms(db).map(({ name, sensorCount }) => ({ name, sensorCount }))).toEqual([
      { name: "A room", sensorCount: 0 },
      { name: "B room", sensorCount: 2 },
    ]);
  });

  it("rejects a duplicate room name", () => {
    createRoom(db, "Kitchen");
    expect(() => createRoom(db, "Kitchen")).toThrow(RoomExistsError);
  });

  it("renames a room, also to its own name", () => {
    const room = createRoom(db, "Kitchen");
    expect(renameRoom(db, room.id, "Pantry").name).toBe("Pantry");
    expect(renameRoom(db, room.id, "Pantry").name).toBe("Pantry");
  });

  it("rejects renaming to another room's name", () => {
    createRoom(db, "Kitchen");
    const other = createRoom(db, "Pantry");
    expect(() => renameRoom(db, other.id, "Kitchen")).toThrow(RoomExistsError);
  });

  it("throws NotFound for an unknown room on rename and delete", () => {
    expect(() => renameRoom(db, 999, "X")).toThrow(RoomNotFoundError);
    expect(() => deleteRoom(db, 999)).toThrow(RoomNotFoundError);
  });

  it("deletes a room but keeps its sensors with roomId null", () => {
    const room = createRoom(db, "Kitchen");
    db.insert(sensors).values({ name: "s1", roomId: room.id }).run();

    deleteRoom(db, room.id);

    expect(db.select().from(rooms).all()).toHaveLength(0);
    const remaining = db.select().from(sensors).all();
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.roomId).toBeNull();
  });
});
