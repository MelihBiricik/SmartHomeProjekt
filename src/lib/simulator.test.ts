import { describe, it, expect, beforeEach, vi } from "vitest";
import { createDb, type Db } from "@/db/client";
import { rooms, sensors, readings } from "@/db/schema";
import { updateSettings } from "@/lib/settings";
import { simulateTick, startSimulator, SIMULATOR_GUARD_KEY } from "./simulator";

const NOW = 1_700_000_000_000;

type Timer = { callback: () => void; delay: number };

function setup(): { db: Db; timers: Timer[]; start: () => boolean } {
  const db = createDb(":memory:");
  db.insert(rooms).values({ name: "Bad" }).run();
  db.insert(sensors).values({ name: "S1", roomId: 1 }).run();
  db.insert(sensors).values({ name: "S2" }).run();
  const timers: Timer[] = [];
  const start = () =>
    startSimulator({
      getDb: () => db,
      setTimer: (callback, delay) => timers.push({ callback, delay }),
      now: () => NOW,
    });
  return { db, timers, start };
}

function readingCount(db: Db): number {
  return db.select().from(readings).all().length;
}

describe("simulator", () => {
  beforeEach(() => {
    delete (globalThis as Record<string, unknown>)[SIMULATOR_GUARD_KEY];
  });

  it("simulateTick writes one reading per sensor and updates lastSeenAt", () => {
    const { db } = setup();
    expect(simulateTick(db, NOW)).toBe(2);
    expect(readingCount(db)).toBe(2);
    for (const sensor of db.select().from(sensors).all()) {
      expect(sensor.lastSeenAt).toBe(NOW);
    }
  });

  it("simulateTick returns 0 without sensors", () => {
    expect(simulateTick(createDb(":memory:"), NOW)).toBe(0);
  });

  it("does not write in ingest mode but schedules with the default interval", () => {
    const { db, timers, start } = setup();
    expect(start()).toBe(true);
    expect(readingCount(db)).toBe(0);
    expect(timers).toHaveLength(1);
    expect(timers[0]?.delay).toBe(15000);
  });

  it.each(["simulator", "both"] as const)("writes on start in %s mode", (dataSource) => {
    const { db, start } = setup();
    updateSettings(db, { dataSource, simulatorIntervalSeconds: 10 });
    start();
    expect(readingCount(db)).toBe(2);
  });

  it("re-reads the mode every round", () => {
    const { db, timers, start } = setup();
    updateSettings(db, { dataSource: "simulator", simulatorIntervalSeconds: 10 });
    start();
    updateSettings(db, { dataSource: "ingest", simulatorIntervalSeconds: 10 });
    timers[0]?.callback();
    expect(readingCount(db)).toBe(2);
    updateSettings(db, { dataSource: "both", simulatorIntervalSeconds: 10 });
    timers[1]?.callback();
    expect(readingCount(db)).toBe(4);
  });

  it("re-reads the interval every round", () => {
    const { db, timers, start } = setup();
    start();
    updateSettings(db, { dataSource: "ingest", simulatorIntervalSeconds: 30 });
    timers[0]?.callback();
    expect(timers).toHaveLength(2);
    expect(timers[1]?.delay).toBe(30000);
  });

  it("does not start a second loop", () => {
    const { timers, start } = setup();
    start();
    expect(start()).toBe(false);
    expect(timers).toHaveLength(1);
  });

  it("logs errors and keeps rescheduling", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const timers: Timer[] = [];
    startSimulator({
      getDb: () => {
        throw new Error("boom");
      },
      setTimer: (callback, delay) => timers.push({ callback, delay }),
    });
    expect(spy).toHaveBeenCalledWith("Simulator tick failed", expect.any(Error));
    expect(timers).toHaveLength(1);
    expect(timers[0]?.delay).toBe(15000);
    spy.mockRestore();
  });
});
