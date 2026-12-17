"use client";

import { useLocale, useTranslations } from "next-intl";
import { TABLE_ROWS } from "@/lib/live-options";
import { METRICS, METRIC_DIGITS } from "@/lib/metrics";
import { formatNumber, formatDateTime } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import type { LatestReading, LiveReading } from "@/lib/queries";
import styles from "./LiveTable.module.css";
import layoutStyles from "./ReadingsLayout.module.css";
import { EMPTY_VALUE } from "@/lib/empty-value";

interface LiveTableProps {
  readings: LiveReading[];
  sensors: LatestReading[];
}

export function LiveTable({ readings, sensors }: LiveTableProps) {
  const t = useTranslations("Live");
  const tr = useTranslations("Readings");
  const locale = useLocale() as Locale;

  if (readings.length === 0) {
    return <p className={layoutStyles.hint}>{t("noTableData")}</p>;
  }

  return (
    <section className={layoutStyles.card}>
      <h2>{t("tableTitle")}</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>{t("columns.time")}</th>
              <th>{t("columns.room")}</th>
              <th>{t("columns.sensor")}</th>
              {METRICS.map((m) => (
                <th key={m}>{tr(`metrics.${m}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {readings.slice(0, TABLE_ROWS).map((reading) => {
              const sensor = sensors.find((s) => s.sensorId === reading.sensorId);
              return (
                <tr key={reading.id}>
                  <td>{formatDateTime(reading.ts, locale)}</td>
                  <td>{sensor?.roomName ?? tr("noRoom")}</td>
                  <td>{sensor?.sensorName ?? t("sensorName", { id: reading.sensorId })}</td>
                  {METRICS.map((m) => {
                    const value = reading[m];
                    return (
                      <td key={m}>
                        {value === null
                          ? EMPTY_VALUE
                          : formatNumber(value, locale, METRIC_DIGITS[m]) + " " + tr(`units.${m}`)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
