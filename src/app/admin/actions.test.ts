import { describe, it, expect, beforeEach, vi } from "vitest";
import { auth } from "@/auth";
import { createDb } from "@/db/client";
import { rooms, sensors } from "@/db/schema";
import {
  createRoomAction,
  renameRoomAction,
  deleteRoomAction,
  createSensorAction,
  assignSensorRoomAction,
} from "./actions";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error("REDIRECT:" + url);
  },
}));

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/db/client", async (orig) => ({
  ...(await orig<typeof import("@/db/client")>()),
  getDb: () => holder.db,
}));

const ROOMS = "/admin/rooms";
const SENSORS = "/admin/sensors";

function form(entries: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    data.set(key, value);
  }
  return data;
}

function asAdmin(): void {
  vi.mocked(auth).mockResolvedValue({ user: { id: "1", role: "admin" } } as never);
}

describe("admin room and sensor actions", () => {
  let db: ReturnType<typeof createDb>;

  beforeEach(() => {
    db = createDb(":memory:");
    holder.db = db;
    vi.mocked(auth).mockReset();
  });

  const allRooms = () => db.select().from(rooms).all();
  const allSensors = () => db.select().from(sensors).all();

  function seedRoom(name = "Kitchen") {
    return db.insert(rooms).values({ name }).returning().get();
  }

  describe("admin check", () => {
    const actions = {
      createRoomAction: [createRoomAction, { name: "X" }],
      renameRoomAction: [renameRoomAction, { id: "1", name: "X" }],
      deleteRoomAction: [deleteRoomAction, { id: "1", confirm: "on" }],
      createSensorAction: [createSensorAction, { name: "X" }],
      assignSensorRoomAction: [assignSensorRoomAction, { sensorId: "1", roomId: "" }],
    } as const;

    const sessions = {
      "a missing session": null,
      "a non-admin session": { user: { id: "2", role: "user" } },
    };

    for (const [sessionName, session] of Object.entries(sessions)) {
      it.each(Object.entries(actions))(
        `%s rejects ${sessionName}`,
        async (_name, [action, data]) => {
          seedRoom();
          db.insert(sensors).values({ name: "s" }).run();
          vi.mocked(auth).mockResolvedValue(session as never);

          await expect(action(form(data))).rejects.toThrow("REDIRECT:/login");

          expect(allRooms()).toHaveLength(1);
          expect(allSensors()).toHaveLength(1);
          expect(allRooms()[0]?.name).toBe("Kitchen");
        },
      );
    }
  });

  describe("createRoomAction", () => {
    it("creates a room", async () => {
      asAdmin();
      await expect(createRoomAction(form({ name: " Office " }))).rejects.toThrow(
        `REDIRECT:${ROOMS}?saved=1`,
      );
      expect(allRooms().map((r) => r.name)).toEqual(["Office"]);
    });

    it("rejects an empty name", async () => {
      asAdmin();
      await expect(createRoomAction(form({ name: "  " }))).rejects.toThrow(
        `REDIRECT:${ROOMS}?error=invalid`,
      );
      expect(allRooms()).toHaveLength(0);
    });

    it("rejects a duplicate name", async () => {
      asAdmin();
      seedRoom();
      await expect(createRoomAction(form({ name: "Kitchen" }))).rejects.toThrow(
        `REDIRECT:${ROOMS}?error=exists`,
      );
    });
  });

  describe("renameRoomAction", () => {
    it("renames a room", async () => {
      asAdmin();
      const room = seedRoom();
      await expect(renameRoomAction(form({ id: String(room.id), name: "Pantry" }))).rejects.toThrow(
        `REDIRECT:${ROOMS}?saved=1`,
      );
      expect(allRooms()[0]?.name).toBe("Pantry");
    });

    it("reports an unknown room", async () => {
      asAdmin();
      await expect(renameRoomAction(form({ id: "999", name: "X" }))).rejects.toThrow(
        `REDIRECT:${ROOMS}?error=notFound`,
      );
    });

    it("rejects an invalid id", async () => {
      asAdmin();
      await expect(renameRoomAction(form({ id: "abc", name: "X" }))).rejects.toThrow(
        `REDIRECT:${ROOMS}?error=invalid`,
      );
    });
  });

  describe("deleteRoomAction", () => {
    it("needs the confirmation", async () => {
      asAdmin();
      const room = seedRoom();
      await expect(deleteRoomAction(form({ id: String(room.id) }))).rejects.toThrow(
        `REDIRECT:${ROOMS}?error=confirm`,
      );
      expect(allRooms()).toHaveLength(1);
    });

    it("deletes the room and keeps its sensors", async () => {
      asAdmin();
      const room = seedRoom();
      db.insert(sensors).values({ name: "s", roomId: room.id }).run();
      await expect(deleteRoomAction(form({ id: String(room.id), confirm: "on" }))).rejects.toThrow(
        `REDIRECT:${ROOMS}?saved=1`,
      );
      expect(allRooms()).toHaveLength(0);
      expect(allSensors().map((s) => s.roomId)).toEqual([null]);
    });

    it("reports an unknown room", async () => {
      asAdmin();
      await expect(deleteRoomAction(form({ id: "999", confirm: "on" }))).rejects.toThrow(
        `REDIRECT:${ROOMS}?error=notFound`,
      );
    });
  });

  describe("createSensorAction", () => {
    it("creates a sensor with the default type", async () => {
      asAdmin();
      await expect(createSensorAction(form({ name: "S1", type: "", roomId: "" }))).rejects.toThrow(
        `REDIRECT:${SENSORS}?saved=1`,
      );
      expect(allSensors()).toMatchObject([{ name: "S1", type: "BME280", roomId: null }]);
    });

    it("creates a sensor in a room", async () => {
      asAdmin();
      const room = seedRoom();
      await expect(
        createSensorAction(form({ name: "S1", type: "DHT22", roomId: String(room.id) })),
      ).rejects.toThrow(`REDIRECT:${SENSORS}?saved=1`);
      expect(allSensors()).toMatchObject([{ type: "DHT22", roomId: room.id }]);
    });

    it("rejects an empty name", async () => {
      asAdmin();
      await expect(createSensorAction(form({ name: "" }))).rejects.toThrow(
        `REDIRECT:${SENSORS}?error=invalid`,
      );
    });

    it("reports an unknown room", async () => {
      asAdmin();
      await expect(createSensorAction(form({ name: "S1", roomId: "999" }))).rejects.toThrow(
        `REDIRECT:${SENSORS}?error=notFound`,
      );
      expect(allSensors()).toHaveLength(0);
    });
  });

  describe("assignSensorRoomAction", () => {
    it("assigns and unassigns a room", async () => {
      asAdmin();
      const room = seedRoom();
      const sensor = db.insert(sensors).values({ name: "s" }).returning().get();

      await expect(
        assignSensorRoomAction(form({ sensorId: String(sensor.id), roomId: String(room.id) })),
      ).rejects.toThrow(`REDIRECT:${SENSORS}?saved=1`);
      expect(allSensors()[0]?.roomId).toBe(room.id);

      await expect(
        assignSensorRoomAction(form({ sensorId: String(sensor.id), roomId: "" })),
      ).rejects.toThrow(`REDIRECT:${SENSORS}?saved=1`);
      expect(allSensors()[0]?.roomId).toBeNull();
    });

    it("reports an unknown sensor", async () => {
      asAdmin();
      await expect(assignSensorRoomAction(form({ sensorId: "999", roomId: "" }))).rejects.toThrow(
        `REDIRECT:${SENSORS}?error=notFound`,
      );
    });

    it("rejects an invalid sensor id", async () => {
      asAdmin();
      await expect(assignSensorRoomAction(form({ sensorId: "x", roomId: "" }))).rejects.toThrow(
        `REDIRECT:${SENSORS}?error=invalid`,
      );
    });
  });
});
