import { describe, it, expect, beforeEach } from "vitest";
import { createDb } from "@/db/client";
import { eq } from "drizzle-orm";
import { rooms, sensors } from "@/db/schema";
import { idSchema, RoomNotFoundError } from "./admin-rooms";
import {
  SENSOR_NAME_MAX,
  SENSOR_TYPE_MAX,
  DEFAULT_SENSOR_TYPE,
  sensorInputSchema,
  SensorNotFoundError,
  createSensor,
  listSensors,
  assignSensorRoom,
} from "./admin-sensors";

describe("admin-sensors", () => {
  let db: ReturnType<typeof createDb>;

  beforeEach(() => {
    db = createDb(":memory:");
  });

  describe("sensorInputSchema", () => {
    it("defaults type to BME280 when not provided", () => {
      const result = sensorInputSchema.parse({ name: "Test" });
      expect(result.type).toBe(DEFAULT_SENSOR_TYPE);
    });

    it("defaults roomId to null when not provided", () => {
      const result = sensorInputSchema.parse({ name: "Test" });
      expect(result.roomId).toBeNull();
    });

    it("trims name", () => {
      const result = sensorInputSchema.parse({ name: "  Test  " });
      expect(result.name).toBe("Test");
    });

    it("trims type", () => {
      const result = sensorInputSchema.parse({ name: "Test", type: "  BME280  " });
      expect(result.type).toBe("BME280");
    });

    it("rejects empty name", () => {
      expect(() => sensorInputSchema.parse({ name: "" })).toThrow();
    });

    it("rejects 51-char name", () => {
      const longName = "a".repeat(51);
      expect(() => sensorInputSchema.parse({ name: longName })).toThrow();
    });

    it("rejects 31-char type", () => {
      const longType = "a".repeat(31);
      expect(() => sensorInputSchema.parse({ name: "Test", type: longType })).toThrow();
    });

    it('accepts roomId "2" -> 2', () => {
      const result = sensorInputSchema.parse({ name: "Test", roomId: "2" });
      expect(result.roomId).toBe(2);
    });

    it('rejects roomId "0"', () => {
      expect(() => sensorInputSchema.parse({ name: "Test", roomId: "0" })).toThrow();
    });
  });

  describe("createSensor", () => {
    it("creates sensor without room (roomId null)", () => {
      const sensor = createSensor(db, { name: "Test", type: "DHT22", roomId: null });
      expect(sensor.name).toBe("Test");
      expect(sensor.type).toBe("DHT22");
      expect(sensor.roomId).toBeNull();
    });

    it("creates sensor with room", () => {
      const room = db.insert(rooms).values({ name: "A" }).returning().get();
      const sensor = createSensor(db, { name: "Test", type: "DHT22", roomId: room.id });
      expect(sensor.name).toBe("Test");
      expect(sensor.type).toBe("DHT22");
      expect(sensor.roomId).toBe(room.id);
    });

    it("throws RoomNotFoundError for unknown roomId", () => {
      expect(() => createSensor(db, { name: "Test", type: "DHT22", roomId: 999 })).toThrow(
        RoomNotFoundError,
      );
    });
  });

  describe("listSensors", () => {
    it("returns roomName and lastSeenAt null", () => {
      const room = db.insert(rooms).values({ name: "A" }).returning().get();
      db.insert(sensors).values({ name: "Sensor1", type: "BME280", roomId: room.id }).run();
      const listed = listSensors(db);
      expect(listed).toHaveLength(1);
      expect(listed[0]?.roomName).toBe("A");
      expect(listed[0]?.lastSeenAt).toBeNull();
    });

    it("sensor without room has roomName null", () => {
      db.insert(sensors).values({ name: "Sensor1", type: "BME280", roomId: null }).run();
      const listed = listSensors(db);
      expect(listed).toHaveLength(1);
      expect(listed[0]?.roomName).toBeNull();
    });
  });

  describe("assignSensorRoom", () => {
    it("assigns sensor to room", () => {
      const room = db.insert(rooms).values({ name: "A" }).returning().get();
      const sensor = db
        .insert(sensors)
        .values({ name: "Sensor1", type: "BME280", roomId: null })
        .returning()
        .get();
      assignSensorRoom(db, sensor.id, room.id);
      const updated = db.select().from(sensors).where(eq(sensors.id, sensor.id)).get();
      expect(updated?.roomId).toBe(room.id);
    });

    it("null unassigns sensor from room", () => {
      const room = db.insert(rooms).values({ name: "A" }).returning().get();
      const sensor = db
        .insert(sensors)
        .values({ name: "Sensor1", type: "BME280", roomId: room.id })
        .returning()
        .get();
      assignSensorRoom(db, sensor.id, null);
      const updated = db.select().from(sensors).where(eq(sensors.id, sensor.id)).get();
      expect(updated?.roomId).toBeNull();
    });

    it("throws SensorNotFoundError for unknown sensor", () => {
      expect(() => assignSensorRoom(db, 999, 1)).toThrow(SensorNotFoundError);
    });

    it("throws RoomNotFoundError for unknown room", () => {
      const sensor = db
        .insert(sensors)
        .values({ name: "Sensor1", type: "BME280", roomId: null })
        .returning()
        .get();
      expect(() => assignSensorRoom(db, sensor.id, 999)).toThrow(RoomNotFoundError);
    });
  });
});
