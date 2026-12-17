"use client";

import { useLocale, useTranslations } from "next-intl";
import type { LatestReadingWithStatus } from "@/lib/sensor-health";
import styles from "./RoomTile.module.css";
import { formatMetricValue, formatDateTime } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import { METRICS, type Metric } from "@/lib/metrics";
import { EMPTY_VALUE } from "@/lib/empty-value";

interface RoomTileProps {
  reading: LatestReadingWithStatus;
}

function MetricValue({
  value,
  locale,
  metric,
}: {
  value: number | null;
  locale: Locale;
  metric: Metric;
}) {
  const t = useTranslations("Readings");
  if (value === null) return null;
  return (
    <div className={styles.value}>
      {formatMetricValue(value, metric, locale)} {t(`units.${metric}`)}
      <small>{t(`metrics.${metric}`)}</small>
    </div>
  );
}

export function RoomTile({ reading }: RoomTileProps) {
  const t = useTranslations("Readings");
  const locale = useLocale() as Locale;

  const isEmpty = reading.sensorId === null || reading.ts === null;

  return (
    <article className={`${styles.tile} ${isEmpty ? styles.empty : ""}`}>
      <div className={styles.room}>
        <span className={styles.dot} />
        {reading.roomName ?? t("noRoom")}
        {reading.sensorStatus === "offline" || reading.sensorStatus === "never" ? (
          <span className={styles.badge} role="status">
            {t(reading.sensorStatus === "offline" ? "sensorOffline" : "sensorNever")}
          </span>
        ) : null}
      </div>
      <div className={styles.time}>
        {isEmpty
          ? reading.sensorId === null
            ? t("noSensor")
            : t("noReadings", { sensor: reading.sensorName ?? "" })
          : t("updatedAt", { time: formatDateTime(reading.ts as number, locale) })}
      </div>
      <div className={styles.values}>
        {isEmpty ? (
          <div className={styles.value}>
            {EMPTY_VALUE}
            <small>{t("noData")}</small>
          </div>
        ) : (
          METRICS.map((metric) => (
            <MetricValue key={metric} value={reading[metric]} locale={locale} metric={metric} />
          ))
        )}
      </div>
    </article>
  );
}
