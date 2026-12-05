"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useLiveData } from "@/hooks/useLiveData";
import { WINDOW_OPTIONS, DEFAULT_WINDOW, isWindowOption } from "@/lib/live-options";
import { DEFAULT_METRIC, type Metric } from "@/lib/metrics";
import { liveToChartRows, seriesFromLatest } from "@/lib/chart-data";
import { RoomTile } from "./RoomTile";
import { ReadingsChart } from "./ReadingsChart";
import { DbStatus } from "./DbStatus";
import { MetricSwitch } from "./MetricSwitch";
import { LiveTable } from "./LiveTable";

import styles from "./LiveView.module.css";

export function LiveView() {
  const [roomId, setRoomId] = useState<number | null>(null);
  const [minutes, setMinutes] = useState<number>(DEFAULT_WINDOW);
  const [metric, setMetric] = useState<Metric>(DEFAULT_METRIC);

  const { latest, readings, dbState, errorCode } = useLiveData(roomId, minutes);
  const t = useTranslations("Live");
  const tr = useTranslations("Readings");

  const roomOptions = useMemo(() => {
    const map = new Map<number, string>();
    latest.forEach((r) => {
      if (r.roomId !== null) {
        map.set(r.roomId, r.roomName ?? tr("noRoom"));
      }
    });
    return map;
  }, [latest, tr]);

  const visibleLatest = useMemo(() => {
    return roomId === null ? latest : latest.filter((r) => r.roomId === roomId);
  }, [latest, roomId]);

  const rows = useMemo(() => liveToChartRows(readings, metric), [readings, metric]);
  const series = useMemo(() => seriesFromLatest(visibleLatest), [visibleLatest]);

  return (
    <div className="container">
      <div className={styles.filters}>
        <DbStatus state={dbState} errorCode={errorCode} />
        <select
          aria-label={t("roomLabel")}
          value={roomId ?? ""}
          onChange={(e) => setRoomId(e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">{t("allRooms")}</option>
          {Array.from(roomOptions.entries()).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label={t("windowLabel")}
          value={minutes}
          onChange={(e) =>
            setMinutes(
              isWindowOption(Number(e.target.value)) ? Number(e.target.value) : DEFAULT_WINDOW,
            )
          }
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
          <p className={styles.hint}>{t("noTiles")}</p>
        ) : (
          visibleLatest.map((r) => <RoomTile key={`${r.roomId}-${r.sensorId}`} reading={r} />)
        )}
      </div>

      <section className={styles.card}>
        <h2>{t("chartTitle", { metric: tr(`metrics.${metric}`) })}</h2>
        <div className={styles.unit}>{t("chartSubtitle", { unit: tr(`units.${metric}`) })}</div>
        <ReadingsChart rows={rows} series={series} metric={metric} />
      </section>

      <LiveTable readings={readings} sensors={latest} />
    </div>
  );
}
