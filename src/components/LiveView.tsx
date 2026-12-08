"use client";

import { useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useLiveData } from "@/hooks/useLiveData";
import { useRoomFilter } from "@/hooks/useRoomFilter";
import { WINDOW_OPTIONS, DEFAULT_WINDOW, isWindowOption } from "@/lib/live-options";
import { DEFAULT_METRIC, type Metric } from "@/lib/metrics";
import { liveToChartRows, seriesFromLatest } from "@/lib/chart-data";
import { RoomTile } from "./RoomTile";
import { ReadingsChart } from "./ReadingsChart";
import { DbStatus } from "./DbStatus";
import { MetricSwitch } from "./MetricSwitch";
import { LiveTable } from "./LiveTable";
import { RoomSelect } from "./RoomSelect";
import { ChartCard } from "./ChartCard";
import { AlertBanner } from "./AlertBanner";
import styles from "./ReadingsLayout.module.css";

export function LiveView() {
  const [roomId, setRoomId] = useState<number | null>(null);
  const [minutes, setMinutes] = useState<number>(DEFAULT_WINDOW);
  const [metric, setMetric] = useState<Metric>(DEFAULT_METRIC);

  const { latest, readings, dbState, errorCode } = useLiveData(roomId, minutes);
  const { roomOptions, visibleLatest } = useRoomFilter(latest, roomId);

  const rows = useMemo(() => liveToChartRows(readings, metric), [readings, metric]);
  const series = useMemo(() => seriesFromLatest(visibleLatest), [visibleLatest]);

  const t = useTranslations("Live");
  const tr = useTranslations("Readings");

  return (
    <div className="container">
      <AlertBanner />
      <div className={styles.filters}>
        <DbStatus state={dbState} errorCode={errorCode} />
        <RoomSelect roomId={roomId} roomOptions={roomOptions} onChange={setRoomId} />
        <select
          aria-label={t("windowLabel")}
          value={minutes}
          onChange={(e) => {
            const val = Number(e.target.value);
            setMinutes(isWindowOption(val) ? val : DEFAULT_WINDOW);
          }}
        >
          {WINDOW_OPTIONS.map((m) => (
            <option key={m} value={m}>
              {t(`windows.${m}`)}
            </option>
          ))}
        </select>
        <MetricSwitch metric={metric} onChange={setMetric} />
      </div>

      <div className={styles.tiles}>
        {visibleLatest.length === 0 ? (
          <p className={styles.hint}>{tr("noTiles")}</p>
        ) : (
          visibleLatest.map((r) => <RoomTile key={`${r.roomId}-${r.sensorId}`} reading={r} />)
        )}
      </div>

      <ChartCard
        title={t("chartTitle", { metric: tr(`metrics.${metric}`) })}
        subtitle={t("chartSubtitle", { unit: tr(`units.${metric}`) })}
      >
        <ReadingsChart rows={rows} series={series} metric={metric} />
      </ChartCard>

      <LiveTable readings={readings} sensors={latest} />
    </div>
  );
}
