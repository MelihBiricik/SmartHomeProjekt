import type { Metric } from "./dashboard-options";
import type { HistoryPoint, LatestReading } from "./queries";

export type SeriesInfo = { key: string; sensorId: number; roomName: string | null };

export function seriesKey(sensorId: number): string {
  return `s${sensorId}`;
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
  result.sort((a, b) => {
    const aName = a.roomName;
    const bName = b.roomName;

    if (aName === bName) {
      return a.sensorId - b.sensorId;
    }

    // null LAST means non-null comes first
    if (aName === null) return 1;
    if (bName === null) return -1;

    return aName.localeCompare(bName);
  });

  return result;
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
