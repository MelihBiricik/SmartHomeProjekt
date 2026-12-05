"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { fetchJson, ApiRequestError } from "@/lib/fetch-json";
import { usePolling } from "@/hooks/usePolling";
import {
  REFRESH_MS,
  METRICS,
  METRIC_UNITS,
  DEFAULT_METRIC,
  HOUR_OPTIONS,
  DEFAULT_HOURS_OPTION,
  isHourOption,
  type Metric,
} from "@/lib/dashboard-options";
import { toChartRows, seriesFromPoints, groupTilesByRoom } from "@/lib/chart-data";
import type { LatestReading, HistoryPoint, SensorStats } from "@/lib/queries";
import { RoomTile } from "./RoomTile";
import { ReadingsChart } from "./ReadingsChart";
import { StatsRow } from "./StatsRow";
import { DbStatus, type DbState } from "./DbStatus";
import styles from "./DashboardView.module.css";

type HistoryResponse = { bucketSeconds: number; points: HistoryPoint[] };
type StatusResponse = { db: "ok" | "offline" };

type RoomOption = { roomId: number; roomName: string | null };

interface FiltersProps {
  roomId: number | null;
  hours: number;
  metric: Metric;
  roomOptions: RoomOption[];
  dbState: DbState;
  errorCode: string | null;
  onRoomChange: (id: number | null) => void;
  onHoursChange: (hours: number) => void;
  onMetricChange: (metric: Metric) => void;
}

function Filters({
  roomId,
  hours,
  metric,
  roomOptions,
  dbState,
  errorCode,
  onRoomChange,
  onHoursChange,
  onMetricChange,
}: FiltersProps) {
  const t = useTranslations("Dashboard");

  return (
    <div className={styles.filters}>
      <DbStatus state={dbState} errorCode={errorCode} />
      <select
        aria-label={t("roomLabel")}
        value={roomId ?? ""}
        onChange={(e) => onRoomChange(e.target.value === "" ? null : Number(e.target.value))}
      >
        <option value="">{t("allRooms")}</option>
        {roomOptions.map((room) => (
          <option key={room.roomId} value={room.roomId}>
            {room.roomName ?? t("noRoom")}
          </option>
        ))}
      </select>
      <select
        aria-label={t("rangeLabel")}
        value={hours}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (isHourOption(n)) onHoursChange(n);
        }}
      >
        {HOUR_OPTIONS.map((h) => (
          <option key={h} value={h}>
            {t(`ranges.${h}`)}
          </option>
        ))}
      </select>
      <div role="group" aria-label={t("metricLabel")} className={styles.metrics}>
        {METRICS.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={m === metric}
            className={m === metric ? styles.active : ""}
            onClick={() => onMetricChange(m)}
          >
            {t(`metrics.${m}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

interface UseDashboardDataResult {
  latest: LatestReading[];
  points: HistoryPoint[];
  stats: SensorStats[];
  dbState: DbState;
  errorCode: string | null;
  roomOptions: RoomOption[];
}

function useDashboardData(roomId: number | null, hours: number): UseDashboardDataResult {
  const [latest, setLatest] = useState<LatestReading[]>([]);
  const [points, setPoints] = useState<HistoryPoint[]>([]);
  const [stats, setStats] = useState<SensorStats[]>([]);
  const [dbState, setDbState] = useState<DbState>("loading");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const load = useCallback(async () => {
    requestIdRef.current++;
    const requestId = requestIdRef.current;

    const query = `?hours=${hours}${roomId !== null ? `&roomId=${roomId}` : ""}`;

    try {
      const [status, latestData, history, statsData] = await Promise.all([
        fetchJson<StatusResponse>("/api/status"),
        fetchJson<LatestReading[]>("/api/readings/latest"),
        fetchJson<HistoryResponse>(`/api/readings${query}`),
        fetchJson<SensorStats[]>(`/api/stats${query}`),
      ]);

      if (requestId !== requestIdRef.current) return;

      setLatest(latestData);
      setPoints(history.points);
      setStats(statsData);
      setDbState(status.db === "ok" ? "ok" : "offline");
      setErrorCode(null);
    } catch (error) {
      console.warn("Dashboard fetch failed:", error);
      setDbState("error");
      setErrorCode(error instanceof ApiRequestError ? error.code : "unknown");
    }
  }, [roomId, hours]);

  const poll = useCallback(() => {
    void load();
  }, [load]);

  usePolling(poll, REFRESH_MS);

  const roomOptions = useMemo(
    () =>
      groupTilesByRoom(latest)
        .filter((group) => group.roomId !== null)
        .map((group) => ({ roomId: group.roomId as number, roomName: group.roomName })),
    [latest],
  );

  return { latest, points, stats, dbState, errorCode, roomOptions };
}

export function DashboardView() {
  const [roomId, setRoomId] = useState<number | null>(null);
  const [hours, setHours] = useState<number>(DEFAULT_HOURS_OPTION);

  const [metric, setMetric] = useState<Metric>(DEFAULT_METRIC);
  const { latest, points, stats, dbState, errorCode, roomOptions } = useDashboardData(
    roomId,
    hours,
  );
  const visibleReadings = useMemo(
    () => (roomId === null ? latest : latest.filter((r) => r.roomId === roomId)),
    [roomId, latest],
  );
  const chartRows = useMemo(() => toChartRows(points, metric), [points, metric]);
  const series = useMemo(() => seriesFromPoints(points), [points]);

  const t = useTranslations("Dashboard");

  return (
    <div className="container">
      <Filters
        roomId={roomId}
        hours={hours}
        metric={metric}
        roomOptions={roomOptions}
        dbState={dbState}
        errorCode={errorCode}
        onRoomChange={setRoomId}
        onHoursChange={setHours}
        onMetricChange={setMetric}
      />
      <div className={styles.tiles}>
        {visibleReadings.length > 0 ? (
          visibleReadings.map((r) => <RoomTile key={`${r.roomId}-${r.sensorId}`} reading={r} />)
        ) : (
          <p className={styles.hint}>{t("noTiles")}</p>
        )}
      </div>
      <StatsRow stats={stats} metric={metric} />
      <section className={styles.card}>
        <h2>{t("chartTitle", { metric: t(`metrics.${metric}`) })}</h2>
        <div className={styles.unit}>{t("chartSubtitle", { unit: METRIC_UNITS[metric] })}</div>
        <ReadingsChart rows={chartRows} series={series} metric={metric} />
      </section>
    </div>
  );
}
