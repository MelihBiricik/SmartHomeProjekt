import { describe, it, expect, beforeEach } from "vitest";
import { createDb } from "@/db/client";
import { settings } from "@/db/schema";
import {
  getSettings,
  updateSettings,
  OFFLINE_TIMEOUT_MIN_MINUTES,
  OFFLINE_TIMEOUT_MAX_MINUTES,
  DEFAULT_OFFLINE_TIMEOUT_MINUTES,
} from "./settings";

describe("offlineTimeoutMinutes setting", () => {
  let db: ReturnType<typeof createDb>;

  beforeEach(() => {
    db = createDb(":memory:");
  });

  it("exports constants match expected values", () => {
    expect(OFFLINE_TIMEOUT_MIN_MINUTES).toBe(1);
    expect(OFFLINE_TIMEOUT_MAX_MINUTES).toBe(1440);
    expect(DEFAULT_OFFLINE_TIMEOUT_MINUTES).toBe(30);
  });

  it("getSettings returns default 30 on empty db", () => {
    const result = getSettings(db);
    expect(result.offlineTimeoutMinutes).toBe(30);
  });

  it("getSettings returns stored value 45", () => {
    db.insert(settings).values({ key: "offlineTimeoutMinutes", value: "45" }).run();
    const result = getSettings(db);
    expect(result.offlineTimeoutMinutes).toBe(45);
  });

  it("getSettings returns default for invalid values (abc, 0, 1441)", () => {
    db.insert(settings).values({ key: "offlineTimeoutMinutes", value: "abc" }).run();
    expect(getSettings(db).offlineTimeoutMinutes).toBe(30);

    db.delete(settings).run();
    db.insert(settings).values({ key: "offlineTimeoutMinutes", value: "0" }).run();
    expect(getSettings(db).offlineTimeoutMinutes).toBe(30);

    db.delete(settings).run();
    db.insert(settings).values({ key: "offlineTimeoutMinutes", value: "1441" }).run();
    expect(getSettings(db).offlineTimeoutMinutes).toBe(30);
  });

  it("getSettings accepts valid boundaries 1 and 1440", () => {
    db.insert(settings).values({ key: "offlineTimeoutMinutes", value: "1" }).run();
    expect(getSettings(db).offlineTimeoutMinutes).toBe(1);

    db.delete(settings).run();
    db.insert(settings).values({ key: "offlineTimeoutMinutes", value: "1440" }).run();
    expect(getSettings(db).offlineTimeoutMinutes).toBe(1440);
  });

  it("updateSettings persists valid values 1 and 1440", () => {
    updateSettings(db, {
      dataSource: "ingest",
      simulatorIntervalSeconds: 15,
      offlineTimeoutMinutes: 1,
    });
    expect(getSettings(db).offlineTimeoutMinutes).toBe(1);

    updateSettings(db, {
      dataSource: "ingest",
      simulatorIntervalSeconds: 15,
      offlineTimeoutMinutes: 1440,
    });
    expect(getSettings(db).offlineTimeoutMinutes).toBe(1440);
  });

  it("updateSettings throws for invalid values 0, 1441, 1.5", () => {
    expect(() =>
      updateSettings(db, {
        dataSource: "ingest",
        simulatorIntervalSeconds: 15,
        offlineTimeoutMinutes: 0,
      }),
    ).toThrow();
    expect(() =>
      updateSettings(db, {
        dataSource: "ingest",
        simulatorIntervalSeconds: 15,
        offlineTimeoutMinutes: 1441,
      }),
    ).toThrow();
    expect(() =>
      updateSettings(db, {
        dataSource: "ingest",
        simulatorIntervalSeconds: 15,
        offlineTimeoutMinutes: 1.5,
      }),
    ).toThrow();
  });

  it("updateSettings omits field -> stored default 30", () => {
    updateSettings(db, { dataSource: "ingest", simulatorIntervalSeconds: 15 });
    expect(getSettings(db).offlineTimeoutMinutes).toBe(30);
  });

  it("updateSettings coerces string 60 to 60", () => {
    updateSettings(db, {
      dataSource: "ingest",
      simulatorIntervalSeconds: 15,
      offlineTimeoutMinutes: "60",
    });
    expect(getSettings(db).offlineTimeoutMinutes).toBe(60);
  });
});
