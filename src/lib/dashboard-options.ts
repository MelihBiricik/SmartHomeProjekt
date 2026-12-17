import { MS_PER_HOUR } from "./time";

export const DASHBOARD_REFRESH_MS = 30_000;

export const HOUR_OPTIONS = [6, 24, 168, 720] as const;
export type HourOption = (typeof HOUR_OPTIONS)[number];
export const DEFAULT_HOURS_OPTION: HourOption = 168;

export function isHourOption(value: number): value is HourOption {
  return (HOUR_OPTIONS as readonly number[]).includes(value);
}

export function exportHref(roomId: number | null, hours: number, now: number): string {
  const params = new URLSearchParams();
  if (roomId !== null) params.set("roomId", String(roomId));
  params.set("from", String(now - hours * MS_PER_HOUR));
  params.set("to", String(now));
  return `/api/readings/export.csv?${params.toString()}`;
}
