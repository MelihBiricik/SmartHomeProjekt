import { describe, expect, it } from "vitest";
import { createDb } from "./client";
import { readings, sensors } from "./schema";

function listNames(db: ReturnType<typeof createDb>, type: "table" | "index"): string[] {
  const rows = db.$client.prepare("select name from sqlite_master where type = ?").all(type) as {
    name: string;
  }[];
  return rows.map((row) => row.name);
}

describe("createDb", () => {
  it("creates all tables via migrations", () => {
    const names = listNames(createDb(":memory:"), "table");
    for (const table of [
      "rooms",
      "sensors",
      "readings",
      "thresholds",
      "alerts",
      "users",
      "products",
      "orders",
      "order_items",
      "settings",
    ]) {
      expect(names).toContain(table);
    }
  });

  it("enforces foreign keys", () => {
    const db = createDb(":memory:");
    expect(() => db.insert(readings).values({ sensorId: 999, ts: 1 }).run()).toThrow();
  });

  it("allows a sensor without a room", () => {
    const db = createDb(":memory:");
    db.insert(sensors).values({ name: "s1" }).run();
    const [sensor] = db.select().from(sensors).all();
    expect(sensor?.roomId).toBeNull();
    expect(sensor?.type).toBe("BME280");
  });

  it("creates the readings index on sensor and timestamp", () => {
    expect(listNames(createDb(":memory:"), "index")).toContain("readings_sensor_ts_idx");
  });
});
