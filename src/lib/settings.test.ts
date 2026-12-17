import { describe, it, expect } from "vitest";
import { createDb } from "@/db/client";
import { settings } from "@/db/schema";
import {
  getSettings,
  updateSettings,
  DEFAULT_DATA_SOURCE,
  DEFAULT_SIMULATOR_INTERVAL_SECONDS,
} from "./settings";

describe("settings module", () => {
  describe("getSettings", () => {
    it("returns defaults on empty db", () => {
      const db = createDb(":memory:");
      const result = getSettings(db);
      expect(result.dataSource).toBe(DEFAULT_DATA_SOURCE);
      expect(result.simulatorIntervalSeconds).toBe(DEFAULT_SIMULATOR_INTERVAL_SECONDS);
    });

    it("reads stored dataSource", () => {
      const db = createDb(":memory:");
      db.insert(settings).values({ key: "dataSource", value: "simulator" }).run();
      const result = getSettings(db);
      expect(result.dataSource).toBe("simulator");
    });

    it("reads stored simulatorIntervalSeconds", () => {
      const db = createDb(":memory:");
      db.insert(settings).values({ key: "simulatorIntervalSeconds", value: "30" }).run();
      const result = getSettings(db);
      expect(result.simulatorIntervalSeconds).toBe(30);
    });

    it("falls back to defaults for missing dataSource", () => {
      const db = createDb(":memory:");
      db.insert(settings).values({ key: "simulatorIntervalSeconds", value: "30" }).run();
      const result = getSettings(db);
      expect(result.dataSource).toBe(DEFAULT_DATA_SOURCE);
    });

    it("falls back to defaults for missing simulatorIntervalSeconds", () => {
      const db = createDb(":memory:");
      db.insert(settings).values({ key: "dataSource", value: "simulator" }).run();
      const result = getSettings(db);
      expect(result.simulatorIntervalSeconds).toBe(DEFAULT_SIMULATOR_INTERVAL_SECONDS);
    });

    it("falls back to defaults for invalid dataSource", () => {
      const db = createDb(":memory:");
      db.insert(settings).values({ key: "dataSource", value: "foo" }).run();
      const result = getSettings(db);
      expect(result.dataSource).toBe(DEFAULT_DATA_SOURCE);
    });

    it("falls back to defaults for invalid simulatorIntervalSeconds", () => {
      const db = createDb(":memory:");
      db.insert(settings).values({ key: "simulatorIntervalSeconds", value: "abc" }).run();
      const result = getSettings(db);
      expect(result.simulatorIntervalSeconds).toBe(DEFAULT_SIMULATOR_INTERVAL_SECONDS);
    });

    it("falls back to defaults for out of range simulatorIntervalSeconds (4)", () => {
      const db = createDb(":memory:");
      db.insert(settings).values({ key: "simulatorIntervalSeconds", value: "4" }).run();
      const result = getSettings(db);
      expect(result.simulatorIntervalSeconds).toBe(DEFAULT_SIMULATOR_INTERVAL_SECONDS);
    });

    it("falls back to defaults for out of range simulatorIntervalSeconds (301)", () => {
      const db = createDb(":memory:");
      db.insert(settings).values({ key: "simulatorIntervalSeconds", value: "301" }).run();
      const result = getSettings(db);
      expect(result.simulatorIntervalSeconds).toBe(DEFAULT_SIMULATOR_INTERVAL_SECONDS);
    });

    it("falls back to defaults for out of range simulatorIntervalSeconds (1.5)", () => {
      const db = createDb(":memory:");
      db.insert(settings).values({ key: "simulatorIntervalSeconds", value: "1.5" }).run();
      const result = getSettings(db);
      expect(result.simulatorIntervalSeconds).toBe(DEFAULT_SIMULATOR_INTERVAL_SECONDS);
    });
  });

  describe("updateSettings", () => {
    it("throws ZodError on invalid dataSource", () => {
      const db = createDb(":memory:");
      expect(() =>
        updateSettings(db, { dataSource: "invalid", simulatorIntervalSeconds: 15 }),
      ).toThrow();
    });

    it("throws ZodError on invalid simulatorIntervalSeconds (4)", () => {
      const db = createDb(":memory:");
      expect(() =>
        updateSettings(db, { dataSource: "ingest", simulatorIntervalSeconds: 4 }),
      ).toThrow();
    });

    it("throws ZodError on invalid simulatorIntervalSeconds (301)", () => {
      const db = createDb(":memory:");
      expect(() =>
        updateSettings(db, { dataSource: "ingest", simulatorIntervalSeconds: 301 }),
      ).toThrow();
    });

    it("throws ZodError on invalid simulatorIntervalSeconds (1.5)", () => {
      const db = createDb(":memory:");
      expect(() =>
        updateSettings(db, { dataSource: "ingest", simulatorIntervalSeconds: 1.5 }),
      ).toThrow();
    });

    it("upserts both keys in transaction", () => {
      const db = createDb(":memory:");
      const result = updateSettings(db, { dataSource: "simulator", simulatorIntervalSeconds: 30 });
      expect(result.dataSource).toBe("simulator");
      expect(result.simulatorIntervalSeconds).toBe(30);
    });

    it("updates existing keys", () => {
      const db = createDb(":memory:");
      db.insert(settings).values({ key: "dataSource", value: "ingest" }).run();
      db.insert(settings).values({ key: "simulatorIntervalSeconds", value: "10" }).run();
      const result = updateSettings(db, { dataSource: "simulator", simulatorIntervalSeconds: 20 });
      expect(result.dataSource).toBe("simulator");
      expect(result.simulatorIntervalSeconds).toBe(20);
    });

    it("does not create duplicate rows on update", () => {
      const db = createDb(":memory:");
      updateSettings(db, { dataSource: "simulator", simulatorIntervalSeconds: 30 });
      updateSettings(db, { dataSource: "ingest", simulatorIntervalSeconds: 15 });
      const result = getSettings(db);
      expect(result.dataSource).toBe("ingest");
      expect(result.simulatorIntervalSeconds).toBe(15);
    });

    it("coerces string interval to number", () => {
      const db = createDb(":memory:");
      const result = updateSettings(db, {
        dataSource: "simulator",
        simulatorIntervalSeconds: "30",
      });
      expect(result.simulatorIntervalSeconds).toBe(30);
    });

    it("update then get roundtrip", () => {
      const db = createDb(":memory:");
      const result1 = updateSettings(db, { dataSource: "simulator", simulatorIntervalSeconds: 25 });
      expect(result1.dataSource).toBe("simulator");
      expect(result1.simulatorIntervalSeconds).toBe(25);

      const result2 = getSettings(db);
      expect(result2.dataSource).toBe("simulator");
      expect(result2.simulatorIntervalSeconds).toBe(25);
    });
  });
});
