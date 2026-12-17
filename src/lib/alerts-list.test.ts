import { describe, it, expect, beforeEach } from "vitest";
import { eq } from "drizzle-orm";
import { createDb } from "@/db/client";
import { rooms, sensors, alerts, METRICS } from "@/db/schema";
import {
  listAlerts,
  countOpenAlerts,
  acknowledgeAlert,
  alertsQuerySchema,
  AlertNotFoundError,
} from "./alerts";
import { recordReading } from "./readings";
import { upsertThreshold, thresholdSchema } from "./thresholds";

type Metric = (typeof METRICS)[number];

let db: ReturnType<typeof createDb>;

beforeEach(() => {
  db = createDb(":memory:");
});

const seedRoom = (name: string) => db.insert(rooms).values({ name }).returning().get().id;
const seedSensor = (roomId: number | null) =>
  db.insert(sensors).values({ name: "S", roomId }).returning().get().id;
const setGlobal = (metric: Metric, min?: number | null, max?: number | null) =>
  upsertThreshold(db, thresholdSchema.parse({ metric, min, max }));
const setRoom = (roomId: number, metric: Metric, min?: number | null, max?: number | null) =>
  upsertThreshold(db, thresholdSchema.parse({ metric, min, max, roomId }));

describe("src/lib/alerts.ts", () => {
  describe("listAlerts", () => {
    it("returns open alerts", () => {
      const roomId = seedRoom("room1");
      const sensorId = seedSensor(roomId);
      setGlobal("temperature", 10, 20);

      const alertId = db
        .insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1000,
          acknowledgedAt: null,
        })
        .returning()
        .get().id;

      const rows = listAlerts(db, { status: "open", limit: 50 });

      expect(rows[0]?.id).toBe(alertId);
      expect(rows[0]?.sensorId).toBe(sensorId);
      expect(rows[0]?.acknowledgedAt).toBeNull();
    });

    it("returns acknowledged alerts", () => {
      const roomId = seedRoom("room2");
      const sensorId = seedSensor(roomId);
      setGlobal("temperature", 10, 20);

      const alertId = db
        .insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1000,
          acknowledgedAt: null,
        })
        .returning()
        .get().id;

      acknowledgeAlert(db, alertId, 2000);

      const rows = listAlerts(db, { status: "acknowledged", limit: 50 });

      expect(rows[0]?.id).toBe(alertId);
      expect(rows[0]?.acknowledgedAt).toBe(2000);
    });

    it("returns all alerts newest first (ts desc, id desc)", () => {
      const roomId = seedRoom("room3");
      const sensorId = seedSensor(roomId);
      setGlobal("temperature", 10, 20);

      const alertId1 = db
        .insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1000,
          acknowledgedAt: null,
        })
        .returning()
        .get().id;

      const alertId2 = db
        .insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 2000,
          acknowledgedAt: null,
        })
        .returning()
        .get().id;

      const rows = listAlerts(db, { status: "all", limit: 50 });

      expect(rows[0]?.id).toBe(alertId2);
      expect(rows[1]?.id).toBe(alertId1);
    });

    it("applies limit", () => {
      const roomId = seedRoom("room4");
      const sensorId = seedSensor(roomId);
      setGlobal("temperature", 10, 20);

      db.insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1,
          acknowledgedAt: null,
        })
        .run();
      db.insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 2,
          acknowledgedAt: null,
        })
        .run();
      db.insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 3,
          acknowledgedAt: null,
        })
        .run();

      const rows = listAlerts(db, { status: "all", limit: 2 });

      expect(rows.length).toBe(2);
    });

    it("includes roomName from left join, null for sensor without room", () => {
      const sensorId = seedSensor(null);
      setGlobal("temperature", 10, 20);

      const alertId = db
        .insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1000,
          acknowledgedAt: null,
        })
        .returning()
        .get().id;

      const rows = listAlerts(db, { status: "all", limit: 50 });

      expect(rows[0]?.roomId).toBeNull();
      expect(rows[0]?.roomName).toBeNull();
      expect(rows[0]?.id).toBe(alertId);
    });
  });

  describe("countOpenAlerts", () => {
    it("counts open alerts", () => {
      const roomId = seedRoom("room5");
      const sensorId = seedSensor(roomId);
      setGlobal("temperature", 10, 20);

      db.insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1000,
          acknowledgedAt: null,
        })
        .run();
      db.insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 2000,
          acknowledgedAt: null,
        })
        .run();

      expect(countOpenAlerts(db)).toBe(2);
    });

    it("decrements after acknowledging", () => {
      const roomId = seedRoom("room6");
      const sensorId = seedSensor(roomId);
      setGlobal("temperature", 10, 20);

      const alertId = db
        .insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1000,
          acknowledgedAt: null,
        })
        .returning()
        .get().id;

      acknowledgeAlert(db, alertId, 1000);

      expect(countOpenAlerts(db)).toBe(0);
    });
  });

  describe("acknowledgeAlert", () => {
    it("sets acknowledgedAt timestamp", () => {
      const roomId = seedRoom("room7");
      const sensorId = seedSensor(roomId);
      setGlobal("temperature", 10, 20);

      const alertId = db
        .insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1000,
          acknowledgedAt: null,
        })
        .returning()
        .get().id;

      acknowledgeAlert(db, alertId, 1500);

      const rows = listAlerts(db, { status: "acknowledged", limit: 50 });
      expect(rows[0]?.acknowledgedAt).toBe(1500);
    });

    it("is idempotent with later now (keeps first value)", () => {
      const roomId = seedRoom("room8");
      const sensorId = seedSensor(roomId);
      setGlobal("temperature", 10, 20);

      const alertId = db
        .insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1000,
          acknowledgedAt: null,
        })
        .returning()
        .get().id;

      acknowledgeAlert(db, alertId, 1000);
      acknowledgeAlert(db, alertId, 2000);

      const rows = listAlerts(db, { status: "acknowledged", limit: 50 });
      expect(rows[0]?.acknowledgedAt).toBe(1000);
    });

    it("throws AlertNotFoundError for unknown id", () => {
      const roomId = seedRoom("room9");
      const sensorId = seedSensor(roomId);
      setGlobal("temperature", 10, 20);

      db.insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1000,
          acknowledgedAt: null,
        })
        .run();

      expect(() => acknowledgeAlert(db, 999, 1000)).toThrow(AlertNotFoundError);
    });
  });

  describe("alertsQuerySchema", () => {
    it("defaults to status open and limit 50", () => {
      const result = alertsQuerySchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.status).toBe("open");
        expect(result.data.limit).toBe(50);
      }
    });

    it("clamps limit 0 to 1", () => {
      const result = alertsQuerySchema.safeParse({ limit: "0" });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.limit).toBe(1);
      }
    });

    it("clamps limit 500 to 200", () => {
      const result = alertsQuerySchema.safeParse({ limit: "500" });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.limit).toBe(200);
      }
    });

    it("fails for invalid limit string", () => {
      const result = alertsQuerySchema.safeParse({ limit: "abc" });
      expect(result.success).toBe(false);
    });

    it("fails for invalid status", () => {
      const result = alertsQuerySchema.safeParse({ status: "bogus" });
      expect(result.success).toBe(false);
    });
  });

  describe("integration: recordReading", () => {
    it("creates a new open alert after acknowledging the previous one", () => {
      const roomId = seedRoom("room10");
      const sensorId = seedSensor(roomId);
      setGlobal("temperature", 10, 20);

      const alertId = db
        .insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1000,
          acknowledgedAt: null,
        })
        .returning()
        .get().id;

      acknowledgeAlert(db, alertId, 1500);

      recordReading(db, { sensorId, temperature: 25, ts: 2000 });

      const rows = listAlerts(db, { status: "all", limit: 50 });

      expect(rows.length).toBe(2);
      expect(rows[0]?.id).not.toBe(alertId); // New alert is newest
      expect(rows[0]?.acknowledgedAt).toBeNull();
      expect(rows[1]?.id).toBe(alertId);
      expect(rows[1]?.acknowledgedAt).toBe(1500);
    });

    it("does not create a second alert before acknowledging", () => {
      const roomId = seedRoom("room11");
      const sensorId = seedSensor(roomId);
      setGlobal("temperature", 10, 20);

      db.insert(alerts)
        .values({
          sensorId,
          metric: "temperature",
          value: 25,
          min: 10,
          max: 20,
          ts: 1000,
          acknowledgedAt: null,
        })
        .run();

      recordReading(db, { sensorId, temperature: 25, ts: 2000 });

      const rows = listAlerts(db, { status: "all", limit: 50 });

      expect(rows.length).toBe(1);
      expect(rows[0]?.ts).toBe(1000);
    });
  });
});
