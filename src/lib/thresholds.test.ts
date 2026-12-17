import { describe, it, expect, beforeEach } from "vitest";
import { createDb } from "@/db/client";
import { rooms, thresholds } from "@/db/schema";
import {
  upsertThreshold,
  deleteThreshold,
  listThresholds,
  effectiveThreshold,
  thresholdSchema,
  ThresholdNotFoundError,
} from "./thresholds";

let db: ReturnType<typeof createDb>;

beforeEach(() => {
  db = createDb(":memory:");
});

const input = (v: Record<string, unknown>) => thresholdSchema.parse(v);
const seedRoom = (name: string) => db.insert(rooms).values({ name }).returning().get().id;

describe("thresholdSchema", () => {
  it("fails if min > max", () => {
    expect(() => input({ metric: "temperature", min: 10, max: 5 })).toThrow();
  });
  it("fails if neither min nor max", () => {
    expect(() => input({ metric: "temperature" })).toThrow();
  });
  it("fails if temperature min 100", () => {
    expect(() => input({ metric: "temperature", min: 100 })).toThrow();
  });
  it("coerces string min to number", () => {
    const res = input({ metric: "temperature", min: "5" });
    expect(res.min).toBe(5);
  });
  it("defaults roomId to null", () => {
    const res = input({ metric: "temperature", min: 1 });
    expect(res.roomId).toBeNull();
  });
  it("accepts only min", () => {
    const res = input({ metric: "temperature", min: 10 });
    expect(res.min).toBe(10);
  });
});

describe("upsertThreshold", () => {
  it("inserts then updates same room+metric, omitting max sets null", () => {
    const roomId = seedRoom("A");
    upsertThreshold(db, input({ metric: "temperature", roomId, min: 10 }));
    upsertThreshold(db, input({ metric: "temperature", roomId, min: 20 }));
    const rows = listThresholds(db);
    const row = rows.find((r) => r.roomId === roomId && r.metric === "temperature");
    expect(row?.min).toBe(20);
    expect(row?.max).toBeNull();
  });
  it("global upsert twice keeps one row", () => {
    upsertThreshold(db, input({ metric: "temperature", min: 10 }));
    upsertThreshold(db, input({ metric: "temperature", min: 20 }));
    const rows = listThresholds(db);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.min).toBe(20);
  });
  it("raw second global insert throws", () => {
    const insert = () =>
      db.insert(thresholds).values({ roomId: null, metric: "temperature", min: 10 }).run();
    insert();
    expect(insert).toThrow();
  });
});

describe("deleteThreshold", () => {
  it("removes the row", () => {
    const row = upsertThreshold(db, input({ metric: "humidity", max: 70 }));
    deleteThreshold(db, row.id);
    expect(listThresholds(db)).toHaveLength(0);
  });
  it("throws for an unknown id", () => {
    expect(() => deleteThreshold(db, 999)).toThrow(ThresholdNotFoundError);
  });
});

describe("listThresholds", () => {
  it("returns global first, then rooms by name, with room names", () => {
    const zeta = seedRoom("Zeta");
    const alpha = seedRoom("Alpha");
    upsertThreshold(db, input({ metric: "temperature", roomId: zeta, max: 30 }));
    upsertThreshold(db, input({ metric: "humidity", roomId: alpha, max: 70 }));
    upsertThreshold(db, input({ metric: "temperature", max: 40 }));
    expect(listThresholds(db).map((r) => r.roomName)).toEqual([null, "Alpha", "Zeta"]);
  });
});

describe("effectiveThreshold", () => {
  it("room overrides global without merging", () => {
    const room = seedRoom("A");
    upsertThreshold(db, input({ metric: "temperature", min: 0, max: 50 }));
    upsertThreshold(db, input({ metric: "temperature", roomId: room, max: 30 }));
    const result = effectiveThreshold(db, room, "temperature");
    expect(result?.roomId).toBe(room);
    expect(result?.min).toBeNull();
    expect(result?.max).toBe(30);
  });
  it("falls back to global when the room has none", () => {
    const room = seedRoom("A");
    upsertThreshold(db, input({ metric: "temperature", min: 0, max: 50 }));
    expect(effectiveThreshold(db, room, "temperature")?.roomId).toBeNull();
  });
  it("returns null when nothing exists", () => {
    expect(effectiveThreshold(db, seedRoom("A"), "pressure")).toBeNull();
  });
  it("uses only the global row for a null room", () => {
    const room = seedRoom("A");
    upsertThreshold(db, input({ metric: "temperature", roomId: room, max: 30 }));
    expect(effectiveThreshold(db, null, "temperature")).toBeNull();
  });
});
