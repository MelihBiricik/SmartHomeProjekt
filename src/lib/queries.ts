import { and, asc, desc, eq, gte, isNull, max, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { readings, rooms, sensors } from "@/db/schema";

export type LatestReading = {
  roomId: number | null;
  roomName: string | null;
  sensorId: number | null;
  sensorName: string | null;
  ts: number | null;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
};

export function listRooms(db: Db) {
  return db.select({ id: rooms.id, name: rooms.name }).from(rooms).orderBy(asc(rooms.id)).all();
}

export function listSensors(db: Db) {
  return db
    .select({
      id: sensors.id,
      name: sensors.name,
      type: sensors.type,
      roomId: sensors.roomId,
      roomName: rooms.name,
      lastSeenAt: sensors.lastSeenAt,
    })
    .from(sensors)
    .leftJoin(rooms, eq(sensors.roomId, rooms.id))
    .orderBy(asc(sensors.id))
    .all();
}

function latestReadingIds(db: Db) {
  const maxTs = db
    .select({
      sensorId: readings.sensorId,
      maxTs: max(readings.ts).as("max_ts"),
    })
    .from(readings)
    .groupBy(readings.sensorId)
    .as("max_ts");

  return db
    .select({
      sensorId: readings.sensorId,
      latestId: max(readings.id).as("latest_id"),
    })
    .from(readings)
    .innerJoin(maxTs, and(eq(readings.sensorId, maxTs.sensorId), eq(readings.ts, maxTs.maxTs)))
    .groupBy(readings.sensorId)
    .as("latest");
}

export function getLatestReadings(db: Db): LatestReading[] {
  const latest = latestReadingIds(db);

  const queryA = db
    .select({
      roomId: rooms.id,
      roomName: rooms.name,
      sensorId: sensors.id,
      sensorName: sensors.name,
      ts: readings.ts,
      temperature: readings.temperature,
      humidity: readings.humidity,
      pressure: readings.pressure,
    })
    .from(rooms)
    .leftJoin(sensors, eq(sensors.roomId, rooms.id))
    .leftJoin(latest, eq(latest.sensorId, sensors.id))
    .leftJoin(readings, eq(readings.id, latest.latestId))
    .orderBy(asc(rooms.id), asc(sensors.id));

  const queryB = db
    .select({
      sensorId: sensors.id,
      sensorName: sensors.name,
      ts: readings.ts,
      temperature: readings.temperature,
      humidity: readings.humidity,
      pressure: readings.pressure,
    })
    .from(sensors)
    .leftJoin(latest, eq(latest.sensorId, sensors.id))
    .leftJoin(readings, eq(readings.id, latest.latestId))
    .where(isNull(sensors.roomId))
    .orderBy(asc(sensors.id));

  const withoutRoom = queryB.all().map((row) => ({ roomId: null, roomName: null, ...row }));
  return [...queryA.all(), ...withoutRoom];
}

export const MIN_BUCKET_SECONDS = 900;
export const MAX_POINTS_PER_SENSOR = 400;

export function bucketSeconds(hours: number): number {
  return Math.max(MIN_BUCKET_SECONDS, Math.ceil((hours * 3600) / MAX_POINTS_PER_SENSOR));
}

export type HistoryPoint = {
  sensorId: number;
  roomId: number | null;
  roomName: string | null;
  bucketStart: number;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
};

export type LiveReading = {
  id: number;
  sensorId: number;
  roomId: number | null;
  ts: number;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
};

export type MetricStats = {
  min: number | null;
  max: number | null;
  avg: number | null;
};

export type SensorStats = {
  sensorId: number;
  roomId: number | null;
  roomName: string | null;
  count: number;
  temperature: MetricStats;
  humidity: MetricStats;
  pressure: MetricStats;
};

function windowFilter(start: number, roomId?: number) {
  return and(
    gte(readings.ts, start),
    roomId === undefined ? undefined : eq(sensors.roomId, roomId),
  );
}

function roundAvg(value: number | null): number | null {
  if (value === null) return null;
  return Math.round(value * 100) / 100;
}

function metricStats(min: number | null, max: number | null, avg: number | null): MetricStats {
  return {
    min,
    max,
    avg: roundAvg(avg),
  };
}

export function getHistory(
  db: Db,
  input: { hours: number; roomId?: number; now: number },
): { bucketSeconds: number; points: HistoryPoint[] } {
  const bucketMs = bucketSeconds(input.hours) * 1000;
  const start = input.now - input.hours * 3600000;
  const bucket = sql<number>`cast(${readings.ts} / ${bucketMs} as integer) * ${bucketMs}`;

  const query = db
    .select({
      sensorId: sensors.id,
      roomId: sensors.roomId,
      roomName: rooms.name,
      bucketStart: bucket,
      temperature: sql<number | null>`avg(${readings.temperature})`,
      humidity: sql<number | null>`avg(${readings.humidity})`,
      pressure: sql<number | null>`avg(${readings.pressure})`,
    })
    .from(readings)
    .innerJoin(sensors, eq(readings.sensorId, sensors.id))
    .leftJoin(rooms, eq(sensors.roomId, rooms.id))
    .where(windowFilter(start, input.roomId))
    .groupBy(sensors.id, bucket)
    .orderBy(asc(sensors.id), asc(bucket));

  return { bucketSeconds: bucketSeconds(input.hours), points: query.all() };
}

export function getLiveReadings(
  db: Db,
  input: { minutes: number; limit: number; roomId?: number; now: number },
): LiveReading[] {
  const start = input.now - input.minutes * 60000;

  const query = db
    .select({
      id: readings.id,
      sensorId: sensors.id,
      roomId: sensors.roomId,
      ts: readings.ts,
      temperature: readings.temperature,
      humidity: readings.humidity,
      pressure: readings.pressure,
    })
    .from(readings)
    .innerJoin(sensors, eq(readings.sensorId, sensors.id))
    .where(windowFilter(start, input.roomId))
    .orderBy(desc(readings.ts), desc(readings.id))
    .limit(input.limit);

  return query.all();
}

export function getStats(
  db: Db,
  input: { hours: number; roomId?: number; now: number },
): SensorStats[] {
  const start = input.now - input.hours * 3600000;

  const query = db
    .select({
      sensorId: sensors.id,
      roomId: sensors.roomId,
      roomName: rooms.name,
      count: sql<number>`count(*)`,
      minTemp: sql<number | null>`min(${readings.temperature})`,
      maxTemp: sql<number | null>`max(${readings.temperature})`,
      avgTemp: sql<number | null>`avg(${readings.temperature})`,
      minHum: sql<number | null>`min(${readings.humidity})`,
      maxHum: sql<number | null>`max(${readings.humidity})`,
      avgHum: sql<number | null>`avg(${readings.humidity})`,
      minPres: sql<number | null>`min(${readings.pressure})`,
      maxPres: sql<number | null>`max(${readings.pressure})`,
      avgPres: sql<number | null>`avg(${readings.pressure})`,
    })
    .from(readings)
    .innerJoin(sensors, eq(readings.sensorId, sensors.id))
    .leftJoin(rooms, eq(sensors.roomId, rooms.id))
    .where(windowFilter(start, input.roomId))
    .groupBy(sensors.id)
    .orderBy(asc(sensors.id));

  const result = query.all();

  return result.map((row) => ({
    sensorId: row.sensorId,
    roomId: row.roomId,
    roomName: row.roomName,
    count: row.count,
    temperature: metricStats(row.minTemp, row.maxTemp, row.avgTemp),
    humidity: metricStats(row.minHum, row.maxHum, row.avgHum),
    pressure: metricStats(row.minPres, row.maxPres, row.avgPres),
  }));
}
