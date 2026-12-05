"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useDashboardData, type RoomOption } from "@/hooks/useDashboardData";
import { HOUR_OPTIONS, DEFAULT_HOURS_OPTION, isHourOption } from "@/lib/dashboard-options";
import { DEFAULT_METRIC, type Metric } from "@/lib/metrics";
import { toChartRows, seriesFromPoints } from "@/lib/chart-data";
import { RoomTile } from "./RoomTile";
import { ReadingsChart } from "./ReadingsChart";
import { StatsRow } from "./StatsRow";
import { DbStatus, type DbState } from "./DbStatus";
import { MetricSwitch } from "./MetricSwitch";
import styles from "./DashboardView.module.css";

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
  const tr = useTranslations("Readings");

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
            {room.roomName ?? tr("noRoom")}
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
      <MetricSwitch metric={metric} onChange={onMetricChange} />
    </div>
  );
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
  const tr = useTranslations("Readings");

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
        <h2>{t("chartTitle", { metric: tr(`metrics.${metric}`) })}</h2>
        <div className={styles.unit}>{t("chartSubtitle", { unit: tr(`units.${metric}`) })}</div>
        <ReadingsChart rows={chartRows} series={series} metric={metric} />
      </section>
    </div>
  );
}
