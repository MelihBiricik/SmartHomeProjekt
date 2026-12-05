"use client";

import { useLocale, useTranslations } from "next-intl";
import type { LatestReading } from "@/lib/queries";
import styles from "./RoomTile.module.css";
import { formatNumber, formatDateTime } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import { METRIC_DIGITS, METRICS, type Metric } from "@/lib/metrics";
import { EMPTY_VALUE } from "@/lib/empty-value";

interface RoomTileProps {
  reading: LatestReading;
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
      {formatNumber(value, locale, METRIC_DIGITS[metric])} {t(`units.${metric}`)}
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
