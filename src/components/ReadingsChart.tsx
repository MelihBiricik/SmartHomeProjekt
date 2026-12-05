"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ChartRow, SeriesInfo } from "@/lib/chart-data";
import { TS_KEY } from "@/lib/chart-data";
import { Metric, METRIC_UNITS, METRIC_DIGITS } from "@/lib/dashboard-options";
import { formatNumber, formatDateTime } from "@/lib/format";
import type { Locale } from "@/i18n/config";
import styles from "./ReadingsChart.module.css";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export const SERIES_COLORS = [
  "#026773",
  "#e8a33d",
  "#024959",
  "#5aa9b2",
  "#c0708a",
  "#6b8f95",
  "#3d7d86",
];

interface ReadingsChartProps {
  rows: ChartRow[];
  series: SeriesInfo[];
  metric: Metric;
}

export function ReadingsChart({ rows, series, metric }: ReadingsChartProps) {
  const t = useTranslations("Dashboard");
  const locale = useLocale() as Locale;

  if (rows.length === 0) {
    return <p className={styles.empty}>{t("noChartData")}</p>;
  }

  return (
    <div className={styles.wrapper}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows}>
          <CartesianGrid strokeDasharray="3 3" stroke="#d8e4e5" />
          <XAxis
            dataKey={TS_KEY}
            type="number"
            scale="time"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(v: number) => formatDateTime(v, locale)}
            tick={{ fontSize: 11 }}
          />
          <YAxis
            unit={` ${METRIC_UNITS[metric]}`}
            tick={{ fontSize: 11 }}
            width={70}
            domain={["auto", "auto"]}
            tickFormatter={(v: number) => formatNumber(v, locale, METRIC_DIGITS[metric])}
          />
          <Tooltip
            labelFormatter={(label) => formatDateTime(Number(label), locale)}
            formatter={(value) =>
              typeof value === "number"
                ? `${formatNumber(value, locale, METRIC_DIGITS[metric])} ${METRIC_UNITS[metric]}`
                : String(value)
            }
          />
          <Legend />
          {series.map((s, index) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.roomName ?? t("noRoom")}
              stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
              dot={false}
              strokeWidth={2}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
