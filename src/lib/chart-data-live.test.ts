import { describe, it, expect } from "vitest";
import type { LatestReading, LiveReading } from "./queries";
import { liveToChartRows, seriesFromLatest } from "./chart-data";

const live = (overrides: Partial<LiveReading> = {}): LiveReading => ({
  id: 1,
  sensorId: 1,
  roomId: 1,
  ts: 1000,
  temperature: 20,
  humidity: 50,
  pressure: 1000,
  ...overrides,
});

const latestReading = (overrides: Partial<LatestReading> = {}): LatestReading => ({
  roomId: 1,
  roomName: "Room",
  sensorId: 1,
  sensorName: "S1",
  ts: 1000,
  temperature: 20,
  humidity: 50,
  pressure: 1000,
  ...overrides,
});

describe("liveToChartRows", () => {
  it("sorts newest-first input ascending by ts", () => {
    const rows = liveToChartRows(
      [live({ ts: 3000 }), live({ ts: 1000 }), live({ ts: 2000 })],
      "temperature",
    );
    expect(rows.map((r) => r.ts)).toEqual([1000, 2000, 3000]);
  });

  it("builds one row per reading with the requested metric", () => {
    const rows = liveToChartRows([live({ sensorId: 7, humidity: 44 })], "humidity");
    expect(rows).toEqual([{ ts: 1000, s7: 44 }]);
  });

  it("skips readings whose metric value is null", () => {
    const rows = liveToChartRows([live({ pressure: null }), live({ ts: 2000 })], "pressure");
    expect(rows).toEqual([{ ts: 2000, s1: 1000 }]);
  });

  it("returns an empty array for empty input", () => {
    expect(liveToChartRows([], "temperature")).toEqual([]);
  });
});

describe("seriesFromLatest", () => {
  it("skips readings without a sensor", () => {
    expect(seriesFromLatest([latestReading({ sensorId: null })])).toEqual([]);
  });

  it("dedupes by sensorId and uses s<id> keys", () => {
    const result = seriesFromLatest([latestReading(), latestReading()]);
    expect(result).toEqual([{ key: "s1", sensorId: 1, roomName: "Room" }]);
  });

  it("sorts by room name, null room names last, then sensorId", () => {
    const result = seriesFromLatest([
      latestReading({ sensorId: 3, roomName: null }),
      latestReading({ sensorId: 2, roomName: "Kitchen" }),
      latestReading({ sensorId: 1, roomName: "Attic" }),
    ]);
    expect(result.map((s) => s.sensorId)).toEqual([1, 2, 3]);
  });
});
