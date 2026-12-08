"use client";

import { useCallback } from "react";
import { fetchJson } from "@/lib/fetch-json";
import { usePolledData } from "./usePolledData";
import { DASHBOARD_REFRESH_MS } from "@/lib/dashboard-options";
import { deriveDbState, StatusResponse } from "@/lib/db-state";
import type { HistoryPoint, SensorStats } from "@/lib/queries";
import type { LatestReadingWithStatus } from "@/lib/sensor-health";

const EMPTY_LATEST: LatestReadingWithStatus[] = [];
const EMPTY_POINTS: HistoryPoint[] = [];
const EMPTY_STATS: SensorStats[] = [];

type DashboardPayload = {
  status: StatusResponse;
  latest: LatestReadingWithStatus[];
  points: HistoryPoint[];
  stats: SensorStats[];
};

export function useDashboardData(roomId: number | null, hours: number) {
  const fetcher = useCallback(async (): Promise<DashboardPayload> => {
    const query = "?hours=" + hours + (roomId !== null ? "&roomId=" + roomId : "");
    const [status, latest, history, stats] = await Promise.all([
      fetchJson<StatusResponse>("/api/status"),
      fetchJson<LatestReadingWithStatus[]>("/api/readings/latest"),
      fetchJson<{ bucketSeconds: number; points: HistoryPoint[] }>("/api/readings" + query),
      fetchJson<SensorStats[]>("/api/stats" + query),
    ]);
    return { status, latest, points: history.points, stats };
  }, [roomId, hours]);

  const { data, error } = usePolledData(fetcher, DASHBOARD_REFRESH_MS);
  const { dbState, errorCode } = deriveDbState(data?.status ?? null, error);

  const latest = data?.latest ?? EMPTY_LATEST;

  return {
    latest,
    points: data?.points ?? EMPTY_POINTS,
    stats: data?.stats ?? EMPTY_STATS,
    dbState,
    errorCode,
  };
}
