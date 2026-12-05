"use client";

import { useTranslations, useLocale } from "next-intl";
import type { SensorStats } from "@/lib/queries";
import type { Metric } from "@/lib/dashboard-options";
import { METRIC_UNITS, METRIC_DIGITS } from "@/lib/dashboard-options";
import { formatNumber } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import styles from "./StatsRow.module.css";

interface StatsRowProps {
  stats: SensorStats[];
  metric: Metric;
}

function formatStat(value: number | null, locale: Locale, metric: Metric): string {
  if (value === null) return "–";
  return formatNumber(value, locale, METRIC_DIGITS[metric]);
}

export function StatsRow({ stats, metric }: StatsRowProps) {
  const t = useTranslations("Dashboard");
  const locale = useLocale() as Locale;

  if (stats.length === 0) {
    return null;
  }

  const unit = METRIC_UNITS[metric];

  return (
    <div className={styles.row}>
      {stats.map((s) => (
        <div key={s.sensorId} className={styles.stat}>
          <span className={styles.label}>{s.roomName ?? t("noRoom")}</span>
          <span className={styles.values}>
            {t("stats.min")} <b>{formatStat(s[metric].min, locale, metric)}</b> · {t("stats.avg")}{" "}
            <b>{formatStat(s[metric].avg, locale, metric)}</b> · {t("stats.max")}{" "}
            <b>{formatStat(s[metric].max, locale, metric)}</b> {unit}
          </span>
          <span className={styles.count}>{t("stats.count", { count: s.count })}</span>
        </div>
      ))}
    </div>
  );
}
