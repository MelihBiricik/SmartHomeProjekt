import { describe, it, expect, beforeEach } from "vitest";
import { createDb } from "@/db/client";
import { rooms, sensors, readings } from "@/db/schema";
import {
  exportQuerySchema,
  resolveExportRange,
  roomExists,
  getExportRows,
  exportFilename,
  MAX_EXPORT_DAYS,
  DEFAULT_EXPORT_DAYS,
} from "./readings-export";

import { MS_PER_DAY } from "./time";

let db = createDb(":memory:");
describe("exportQuerySchema", () => {
  it("empty object is ok", () => {
    const result = exportQuerySchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it("string coerced to positive int", () => {
    const result = exportQuerySchema.safeParse({ roomId: "5" });
    expect(result.success).toBe(true);
    expect(result.data?.roomId).toBe(5);
  });

  it("invalid type fails", () => {
    const result = exportQuerySchema.safeParse({ roomId: "abc" });
    expect(result.success).toBe(false);
  });

  it("roomId 0 fails", () => {
    const result = exportQuerySchema.safeParse({ roomId: 0 });
    expect(result.success).toBe(false);
  });

  it("from -1 fails", () => {
    const result = exportQuerySchema.safeParse({ from: -1 });
    expect(result.success).toBe(false);
  });
});

describe("resolveExportRange", () => {
  const now = Date.UTC(2026, 0, 15, 12);

  it("defaults to 7 days", () => {
    const result = resolveExportRange({}, now);
    expect(result).not.toBeNull();
    expect(result!.to).toBe(now);
    expect(result!.from).toBe(now - DEFAULT_EXPORT_DAYS * MS_PER_DAY);
  });

  it("from > to returns null", () => {
    const result = resolveExportRange({ from: 10, to: 5 }, now);
    expect(result).toBeNull();
  });

  it("100-day span clamps from", () => {
    const result = resolveExportRange({ from: now - 100 * MS_PER_DAY, to: now }, now);
    expect(result).not.toBeNull();
    expect(result!.from).toBe(now - MAX_EXPORT_DAYS * MS_PER_DAY);
    expect(result!.to).toBe(now);
  });

  it("exactly 90 days not clamped", () => {
    const result = resolveExportRange({ from: now - MAX_EXPORT_DAYS * MS_PER_DAY, to: now }, now);
    expect(result).not.toBeNull();
    expect(result!.from).toBe(now - MAX_EXPORT_DAYS * MS_PER_DAY);
    expect(result!.to).toBe(now);
  });

  it("only from given", () => {
    const result = resolveExportRange({ from: now - 5 * MS_PER_DAY }, now);
    expect(result).not.toBeNull();
    expect(result!.to).toBe(now);
    expect(result!.from).toBe(now - 5 * MS_PER_DAY);
  });

  it("only to given", () => {
    const result = resolveExportRange({ to: now - 5 * MS_PER_DAY }, now);
    expect(result).not.toBeNull();
    expect(result!.from).toBe(now - 5 * MS_PER_DAY - DEFAULT_EXPORT_DAYS * MS_PER_DAY);
    expect(result!.to).toBe(now - 5 * MS_PER_DAY);
  });
});

describe("roomExists", () => {
  it("returns true for existing room", () => {
    db.insert(rooms).values({ id: 1, name: "Living" }).run();
    expect(roomExists(db, 1)).toBe(true);
  });

  it("returns false for non-existing room", () => {
    expect(roomExists(db, 99)).toBe(false);
  });
});

describe("getExportRows", () => {
  beforeEach(() => {
    db = createDb(":memory:");
    db.insert(rooms)
      .values([
        { id: 1, name: "Room A" },
        { id: 2, name: "Room B" },
      ])
      .run();
    db.insert(sensors)
      .values([
        { id: 1, name: "Sensor A", roomId: 1 },
        { id: 2, name: "Sensor B", roomId: 2 },
        { id: 3, name: "Sensor C", roomId: null },
      ])
      .run();
    db.insert(readings)
      .values([
        { sensorId: 1, ts: 1, temperature: 10, humidity: 20, pressure: 30 },
        { sensorId: 1, ts: 1, temperature: 11, humidity: 21, pressure: 31 },
        { sensorId: 2, ts: 2, temperature: 20, humidity: 30, pressure: 40 },
        { sensorId: 3, ts: 3, temperature: 30, humidity: 40, pressure: 50 },
      ])
      .run();
  });

  it("orders by ts asc then id asc", () => {
    const rows = getExportRows(db, { roomId: 1, from: 0, to: 10 });
    expect(rows).toHaveLength(2);
    expect(rows[0]?.ts).toBe(1);
    expect(rows[0]?.temperature).toBe(10);
    expect(rows[1]?.ts).toBe(1);
    expect(rows[1]?.temperature).toBe(11);
  });

  it("filters by roomId", () => {
    const rows = getExportRows(db, { roomId: 1, from: 0, to: 10 });
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.roomName === "Room A")).toBe(true);
  });

  it("returns all rooms when no roomId", () => {
    const rows = getExportRows(db, { roomId: undefined, from: 0, to: 10 });
    expect(rows).toHaveLength(4);
  });

  it("sensor without room has null roomName", () => {
    const rows = getExportRows(db, { roomId: undefined, from: 0, to: 10 });
    const sensorC = rows.find((r) => r.sensorName === "Sensor C");
    expect(sensorC?.roomName).toBeNull();
  });

  it("inclusive bounds", () => {
    const rows = getExportRows(db, { roomId: undefined, from: 1, to: 2 });
    expect(rows).toHaveLength(3);
  });

  it("outside range excluded", () => {
    const rows = getExportRows(db, { roomId: undefined, from: 4, to: 5 });
    expect(rows).toHaveLength(0);
  });
});

describe("exportFilename", () => {
  const now = Date.UTC(2026, 0, 15, 12);
  const from = Date.UTC(2026, 0, 15, 12);
  const to = Date.UTC(2026, 0, 16, 12);

  it("with roomId", () => {
    expect(exportFilename(1, { from, to })).toBe("readings-1-2026-01-15-2026-01-16.csv");
  });

  it("without roomId", () => {
    expect(exportFilename(undefined, { from, to })).toBe("readings-all-2026-01-15-2026-01-16.csv");
  });
});
