import type { Metric } from "./metrics";
import type { HistoryPoint, LatestReading, LiveReading } from "./queries";

export type SeriesInfo = { key: string; sensorId: number; roomName: string | null };

export function seriesKey(sensorId: number): string {
  return `s${sensorId}`;
}

function compareSeries(a: SeriesInfo, b: SeriesInfo): number {
  if (a.roomName === b.roomName) return a.sensorId - b.sensorId;
  // rooms without a name come last
  if (a.roomName === null) return 1;
  if (b.roomName === null) return -1;
  return a.roomName.localeCompare(b.roomName);
}

export function seriesFromPoints(points: HistoryPoint[]): SeriesInfo[] {
  const sensorMap = new Map<number, SeriesInfo>();

  for (const point of points) {
    if (!sensorMap.has(point.sensorId)) {
      sensorMap.set(point.sensorId, {
        key: seriesKey(point.sensorId),
        sensorId: point.sensorId,
        roomName: point.roomName,
      });
    }
  }

  const result = Array.from(sensorMap.values());
  result.sort(compareSeries);

  return result;
}

export function seriesFromLatest(latest: LatestReading[]): SeriesInfo[] {
  const sensorMap = new Map<number, SeriesInfo>();

  for (const reading of latest) {
    if (reading.sensorId === null || sensorMap.has(reading.sensorId)) continue;
    sensorMap.set(reading.sensorId, {
      key: seriesKey(reading.sensorId),
      sensorId: reading.sensorId,
      roomName: reading.roomName,
    });
  }

  return Array.from(sensorMap.values()).sort(compareSeries);
}

export type ChartRow = Record<string, number | null>;

export const TS_KEY = "ts";

export function toChartRows(points: HistoryPoint[], metric: Metric): ChartRow[] {
  const seriesKeys = seriesFromPoints(points).map((s) => s.key);
  const bucketMap = new Map<number, Map<string, number | null>>();

  for (const point of points) {
    const bucketStart = point.bucketStart;
    const key = seriesKey(point.sensorId);

    if (!bucketMap.has(bucketStart)) {
      bucketMap.set(bucketStart, new Map());
    }

    const bucket = bucketMap.get(bucketStart);
    if (!bucket) continue;

    const value = point[metric];
    bucket.set(key, value ?? null);
  }

  const sortedBuckets = Array.from(bucketMap.keys()).sort((a, b) => a - b);
  const result: ChartRow[] = [];

  for (const bucketStart of sortedBuckets) {
    const bucket = bucketMap.get(bucketStart);
    if (!bucket) continue;

    const row: ChartRow = { [TS_KEY]: bucketStart };

    for (const key of seriesKeys) {
      row[key] = bucket.get(key) ?? null;
    }

    result.push(row);
  }

  return result;
}

export function liveToChartRows(readings: LiveReading[], metric: Metric): ChartRow[] {
  const result: ChartRow[] = [];

  for (const reading of readings) {
    const value = reading[metric];
    if (value === null) continue;

    const row: ChartRow = {
      [TS_KEY]: reading.ts,
      [seriesKey(reading.sensorId)]: value,
    };

    result.push(row);
  }

  result.sort((a, b) => (a[TS_KEY] ?? 0) - (b[TS_KEY] ?? 0));

  return result;
}

export type RoomGroup = {
  roomId: number | null;
  roomName: string | null;
  readings: LatestReading[];
};

export function groupTilesByRoom(latest: LatestReading[]): RoomGroup[] {
  const roomMap = new Map<number | null, RoomGroup>();

  for (const reading of latest) {
    const roomId = reading.roomId;

    let room = roomMap.get(roomId);
    if (!room) {
      room = {
        roomId,
        roomName: reading.roomName,
        readings: [],
      };
      roomMap.set(roomId, room);
    }
    room.readings.push(reading);
  }

  return Array.from(roomMap.values());
}
