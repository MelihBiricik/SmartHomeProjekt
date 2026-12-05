"use client";

import { useCallback, useMemo } from "react";
import { fetchJson } from "@/lib/fetch-json";
import { usePolledData } from "./usePolledData";
import { REFRESH_MS } from "@/lib/dashboard-options";
import { groupTilesByRoom } from "@/lib/chart-data";
import { deriveDbState, StatusResponse } from "@/lib/db-state";
import type { LatestReading, HistoryPoint, SensorStats } from "@/lib/queries";

export type RoomOption = { roomId: number; roomName: string | null };

const EMPTY_LATEST: LatestReading[] = [];
const EMPTY_POINTS: HistoryPoint[] = [];
const EMPTY_STATS: SensorStats[] = [];

type DashboardPayload = {
  status: StatusResponse;
  latest: LatestReading[];
  points: HistoryPoint[];
  stats: SensorStats[];
};

export function useDashboardData(roomId: number | null, hours: number) {
  const fetcher = useCallback(async (): Promise<DashboardPayload> => {
    const query = "?hours=" + hours + (roomId !== null ? "&roomId=" + roomId : "");
    const [status, latest, history, stats] = await Promise.all([
      fetchJson<StatusResponse>("/api/status"),
      fetchJson<LatestReading[]>("/api/readings/latest"),
      fetchJson<{ bucketSeconds: number; points: HistoryPoint[] }>("/api/readings" + query),
      fetchJson<SensorStats[]>("/api/stats" + query),
    ]);
    return { status, latest, points: history.points, stats };
  }, [roomId, hours]);

  const { data, error } = usePolledData(fetcher, REFRESH_MS);
  const { dbState, errorCode } = deriveDbState(data?.status ?? null, error);

  const latest = data?.latest ?? EMPTY_LATEST;
  const roomOptions = useMemo<RoomOption[]>(() => {
    const options: RoomOption[] = [];
    const groups = groupTilesByRoom(latest);
    for (const group of groups) {
      if (group.roomId !== null) {
        options.push({ roomId: group.roomId, roomName: group.roomName });
      }
    }
    return options;
  }, [latest]);

  return {
    latest,
    points: data?.points ?? EMPTY_POINTS,
    stats: data?.stats ?? EMPTY_STATS,
    dbState,
    errorCode,
    roomOptions,
  };
}
