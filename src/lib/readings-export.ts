import { z } from "zod";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import type { Db } from "@/db/client";
import { rooms, sensors, readings } from "@/db/schema";
import type { CsvRow } from "./csv";
import { formatCsvTimestamp } from "./csv";
import { MS_PER_DAY } from "./time";

export const MAX_EXPORT_DAYS = 90;
export const DEFAULT_EXPORT_DAYS = 7;
export const MAX_EXPORT_ROWS = 200_000;

export const exportQuerySchema = z.object({
  roomId: z.coerce.number().int().positive().optional(),
  from: z.coerce.number().int().min(0).optional(),
  to: z.coerce.number().int().min(0).optional(),
});

export type ExportQuery = z.output<typeof exportQuerySchema>;

export type ExportRange = {
  from: number;
  to: number;
};

export function resolveExportRange(
  query: Pick<ExportQuery, "from" | "to">,
  now: number,
): ExportRange | null {
  const to = query.to ?? now;
  let from = query.from ?? to - DEFAULT_EXPORT_DAYS * MS_PER_DAY;

  if (from > to) {
    return null;
  }

  const maxFrom = to - MAX_EXPORT_DAYS * MS_PER_DAY;
  if (from < maxFrom) {
    from = maxFrom;
  }

  return { from, to };
}

export function roomExists(db: Db, roomId: number): boolean {
  return db.select().from(rooms).where(eq(rooms.id, roomId)).get() !== undefined;
}

export function getExportRows(
  db: Db,
  { roomId, from, to }: { roomId?: number } & ExportRange,
): CsvRow[] {
  return db
    .select({
      ts: readings.ts,
      roomName: rooms.name,
      sensorName: sensors.name,
      temperature: readings.temperature,
      humidity: readings.humidity,
      pressure: readings.pressure,
    })
    .from(readings)
    .innerJoin(sensors, eq(readings.sensorId, sensors.id))
    .leftJoin(rooms, eq(sensors.roomId, rooms.id))
    .where(
      and(
        gte(readings.ts, from),
        lte(readings.ts, to),
        roomId ? eq(sensors.roomId, roomId) : undefined,
      ),
    )
    .orderBy(asc(readings.ts), asc(readings.id))
    .limit(MAX_EXPORT_ROWS + 1)
    .all();
}

export function exportFilename(roomId: number | undefined, range: ExportRange): string {
  return `readings-${roomId ?? "all"}-${formatCsvTimestamp(range.from).slice(0, 10)}-${formatCsvTimestamp(range.to).slice(0, 10)}.csv`;
}
