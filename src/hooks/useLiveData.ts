"use client";

import { useCallback, useMemo } from "react";
import { fetchJson } from "@/lib/fetch-json";
import { usePolledData } from "./usePolledData";
import { LIVE_REFRESH_MS, LIVE_LIMIT } from "@/lib/live-options";
import { deriveDbState, StatusResponse } from "@/lib/db-state";
import type { LiveReading } from "@/lib/queries";
import type { LatestReadingWithStatus } from "@/lib/sensor-health";

// Module-level fallbacks
const EMPTY_LATEST: LatestReadingWithStatus[] = [];
const EMPTY_READINGS: LiveReading[] = [];

/**
 * Hook to fetch and poll live data for a specific room.
 * Returns latest readings, live readings, and database state.
 */
export function useLiveData(roomId: number | null, minutes: number) {
  const fetcher = useCallback(async () => {
    const query =
      "?minutes=" + minutes + "&limit=" + LIVE_LIMIT + (roomId !== null ? "&roomId=" + roomId : "");
    const [status, latest, readings] = await Promise.all([
      fetchJson<StatusResponse>("/api/status"),
      fetchJson<LatestReadingWithStatus[]>("/api/readings/latest"),
      fetchJson<LiveReading[]>("/api/readings/live" + query),
    ]);
    return { status, latest, readings };
  }, [roomId, minutes]);

  const { data, error } = usePolledData(fetcher, LIVE_REFRESH_MS);

  const { dbState, errorCode } = deriveDbState(data?.status ?? null, error);

  return useMemo(
    () => ({
      latest: data?.latest ?? EMPTY_LATEST,
      readings: data?.readings ?? EMPTY_READINGS,
      dbState,
      errorCode,
    }),
    [data, dbState, errorCode],
  );
}
