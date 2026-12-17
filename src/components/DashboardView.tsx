"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useRoomFilter } from "@/hooks/useRoomFilter";
import type { RoomOption } from "@/lib/room-options";
import type { DbState } from "@/lib/db-state";
import {
  HOUR_OPTIONS,
  DEFAULT_HOURS_OPTION,
  isHourOption,
  exportHref,
} from "@/lib/dashboard-options";
import { DEFAULT_METRIC, type Metric } from "@/lib/metrics";
import { toChartRows, seriesFromPoints } from "@/lib/chart-data";
import { RoomTile } from "./RoomTile";
import { ReadingsChart } from "./ReadingsChart";
import { StatsRow } from "./StatsRow";
import { DbStatus } from "./DbStatus";
import { RoomSelect } from "./RoomSelect";
import { ChartCard } from "./ChartCard";
import { AlertBanner } from "./AlertBanner";
import { MetricSwitch } from "./MetricSwitch";
import styles from "./ReadingsLayout.module.css";

interface FiltersProps {
  roomId: number | null;
  hours: number;
  metric: Metric;
  roomOptions: RoomOption[];
  dbState: DbState;
  errorCode: string | null;
  exportUrl: string;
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
  exportUrl,
  onRoomChange,
  onHoursChange,
  onMetricChange,
}: FiltersProps) {
  const t = useTranslations("Dashboard");

  return (
    <div className={styles.filters}>
      <DbStatus state={dbState} errorCode={errorCode} />
      <RoomSelect roomId={roomId} roomOptions={roomOptions} onChange={onRoomChange} />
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
      <a
        href={exportUrl}
        download
        className={styles.exportLink}
        onClick={(e) => {
          e.currentTarget.href = exportHref(roomId, hours, Date.now());
        }}
      >
        {t("exportCsv")}
      </a>
    </div>
  );
}

export function DashboardView() {
  const [roomId, setRoomId] = useState<number | null>(null);
  const [hours, setHours] = useState<number>(DEFAULT_HOURS_OPTION);

  const [metric, setMetric] = useState<Metric>(DEFAULT_METRIC);
  const [openedAt] = useState(() => Date.now());
  const exportUrl = exportHref(roomId, hours, openedAt);
  const { latest, points, stats, dbState, errorCode } = useDashboardData(roomId, hours);
  const { roomOptions, visibleLatest } = useRoomFilter(latest, roomId);
  const chartRows = useMemo(() => toChartRows(points, metric), [points, metric]);
  const series = useMemo(() => seriesFromPoints(points), [points]);

  const t = useTranslations("Dashboard");
  const tr = useTranslations("Readings");

  return (
    <div className="container">
      <AlertBanner />
      <Filters
        roomId={roomId}
        hours={hours}
        metric={metric}
        roomOptions={roomOptions}
        dbState={dbState}
        errorCode={errorCode}
        exportUrl={exportUrl}
        onRoomChange={setRoomId}
        onHoursChange={setHours}
        onMetricChange={setMetric}
      />
      <div className={styles.tiles}>
        {visibleLatest.length > 0 ? (
          visibleLatest.map((r) => <RoomTile key={`${r.roomId}-${r.sensorId}`} reading={r} />)
        ) : (
          <p className={styles.hint}>{tr("noTiles")}</p>
        )}
      </div>
      <StatsRow stats={stats} metric={metric} />
      <ChartCard
        title={t("chartTitle", { metric: tr(`metrics.${metric}`) })}
        subtitle={t("chartSubtitle", { unit: tr(`units.${metric}`) })}
      >
        <ReadingsChart rows={chartRows} series={series} metric={metric} />
      </ChartCard>
    </div>
  );
}
