import { describe, it, expect } from "vitest";
import type { Metric } from "./dashboard-options";
import type { HistoryPoint, LatestReading } from "./queries";
import { seriesFromPoints, toChartRows, groupTilesByRoom } from "./chart-data";

// Helper functions for fixtures
const point = (overrides: Partial<HistoryPoint> = {}): HistoryPoint => ({
  sensorId: 1,
  roomId: 1,
  roomName: "Room",
  bucketStart: 1000,
  temperature: 20,
  humidity: 50,
  pressure: 1000,
  ...overrides,
});

const reading = (overrides: Partial<LatestReading> = {}): LatestReading => ({
  roomId: 1,
  roomName: "Test Room",
  sensorId: 1,
  sensorName: "S1",
  ts: 1000,
  temperature: 20,
  humidity: 50,
  pressure: 1000,
  ...overrides,
});

describe("seriesFromPoints", () => {
  it("returns empty array for empty input", () => {
    expect(seriesFromPoints([])).toEqual([]);
  });

  it("returns one entry per distinct sensor", () => {
    const points = [
      point({ sensorId: 1, humidity: 10 }),
      point({ sensorId: 2, humidity: 20 }),
      point({ sensorId: 1, humidity: 11 }), // Duplicate sensor, should still be one entry
    ];
    const result = seriesFromPoints(points);
    expect(result).toHaveLength(2);
    expect(result[0]?.sensorId).toBe(1);
    expect(result[1]?.sensorId).toBe(2);
  });

  it("sorts by roomName (localeCompare, null last) then sensorId", () => {
    const points = [
      point({ sensorId: 2, roomId: 2, roomName: "Bedroom" }),
      point({ sensorId: 1, roomId: 1, roomName: "Bathroom" }),
      point({ sensorId: 4, roomId: 4, roomName: null }), // Null room last
      point({ sensorId: 3, roomId: 3, roomName: "Bedroom" }),
    ];
    const result = seriesFromPoints(points);
    expect(result).toEqual([
      { key: "s1", sensorId: 1, roomName: "Bathroom" },
      { key: "s2", sensorId: 2, roomName: "Bedroom" },
      { key: "s3", sensorId: 3, roomName: "Bedroom" },
      { key: "s4", sensorId: 4, roomName: null },
    ]);
  });

  it("constructs key as 's{sensorId}'", () => {
    const points = [point({ sensorId: 42 })];
    const result = seriesFromPoints(points);
    expect(result[0]?.key).toBe("s42");
  });
});

describe("toChartRows", () => {
  const metric: Metric = "humidity";

  it("returns empty array for empty input", () => {
    expect(toChartRows([], metric)).toEqual([]);
  });

  it("rows merged by bucketStart, sorted ascending by ts", () => {
    const points = [
      point({ bucketStart: 1000, humidity: 50 }),
      point({ bucketStart: 2000, humidity: 60 }),
    ];
    const result = toChartRows(points, metric);
    expect(result).toHaveLength(2);
    expect(result[0]?.ts).toBe(1000);
    expect(result[1]?.ts).toBe(2000);
  });

  it("includes ts and one key per series key with metric value", () => {
    const points = [point({ sensorId: 1, humidity: 50 })];
    const result = toChartRows(points, metric);
    expect(result[0]).toEqual({ ts: 1000, s1: 50 });
  });

  it("null if missing/null at a bucket", () => {
    const points = [
      point({ sensorId: 1, humidity: 50 }),
      point({ sensorId: 2, bucketStart: 1000, humidity: 60 }),
    ];
    const result = toChartRows(points, metric);
    // Sensor 2 only exists at t=1000. Sensor 1 only at t=1000.
    // Both should appear.
    // Sensor 1 at t=1000: {ts: 1000, s1: 50, s2: 60}
    // Sensor 2 at t=1000: {ts: 1000, s1: null, s2: 60} (Merged)
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ ts: 1000, s1: 50, s2: 60 });
  });

  it("handles metric selection (humidity vs temperature)", () => {
    const points = [
      point({ sensorId: 1, humidity: 50, temperature: 20 }),
      point({ sensorId: 1, bucketStart: 2000, humidity: 51, temperature: 21 }),
    ];
    const humidityRows = toChartRows(points, "humidity");
    const tempRows = toChartRows(points, "temperature");

    expect(humidityRows).toEqual([
      { ts: 1000, s1: 50 },
      { ts: 2000, s1: 51 },
    ]);
    expect(tempRows).toEqual([
      { ts: 1000, s1: 20 },
      { ts: 2000, s1: 21 },
    ]);
  });
});

describe("groupTilesByRoom", () => {
  it("returns empty array for empty input", () => {
    expect(groupTilesByRoom([])).toEqual([]);
  });

  it("groups consecutive/equal roomId keeping first-seen order", () => {
    const latest: LatestReading[] = [
      reading({ sensorId: 1, roomId: 1, roomName: "Room A" }),
      reading({ sensorId: 2, roomId: 1, roomName: "Room A" }), // Same room
      reading({ sensorId: 3, roomId: 2, roomName: "Room B" }), // Different room
      reading({ sensorId: 4, roomId: 2, roomName: "Room B" }),
    ];

    const result = groupTilesByRoom(latest);

    expect(result).toHaveLength(2);
    expect(result[0]?.roomId).toBe(1);
    expect(result[0]?.roomName).toBe("Room A");
    expect(result[0]?.readings).toHaveLength(2);

    expect(result[1]?.roomId).toBe(2);
    expect(result[1]?.roomName).toBe("Room B");
    expect(result[1]?.readings).toHaveLength(2);
  });

  it("sensors without room form one group at the end in input order", () => {
    const latest: LatestReading[] = [
      reading({ sensorId: 1, roomId: 1, roomName: "Room A" }),
      reading({ sensorId: 3, roomId: 2, roomName: "Room B" }),
      reading({ sensorId: 2, roomId: null, roomName: null }), // No room
      reading({ sensorId: 4, roomId: null, roomName: null }), // No room
    ];

    const result = groupTilesByRoom(latest);

    expect(result).toHaveLength(3);
    expect(result[0]?.roomId).toBe(1);
    expect(result[1]?.roomId).toBe(2);
    expect(result[2]?.roomId).toBe(null);
    expect(result[2]?.roomName).toBe(null);
    expect(result[2]?.readings).toHaveLength(2);
  });

  it("handles mixed scenario: room with two sensors, room without sensor (roomId null), sensor without room", () => {
    const latest: LatestReading[] = [
      reading({ sensorId: 1, roomId: 1, roomName: "Living" }),
      reading({ sensorId: 2, roomId: 1, roomName: "Living" }),
      reading({ sensorId: 4, roomId: 2, roomName: "Kitchen" }),
      reading({ sensorId: 3, roomId: null, roomName: null }), // Sensor without room
    ];

    const result = groupTilesByRoom(latest);

    expect(result).toHaveLength(3);
    expect(result[0]?.roomId).toBe(1);
    expect(result[0]?.roomName).toBe("Living");
    expect(result[0]?.readings).toHaveLength(2);

    expect(result[1]?.roomId).toBe(2);
    expect(result[1]?.roomName).toBe("Kitchen");
    expect(result[1]?.readings).toHaveLength(1);

    expect(result[2]?.roomId).toBe(null);
    expect(result[2]?.roomName).toBe(null);
    expect(result[2]?.readings).toHaveLength(1);
  });
});
