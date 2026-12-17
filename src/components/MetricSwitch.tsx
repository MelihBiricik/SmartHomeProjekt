"use client";

import { useTranslations } from "next-intl";
import { METRICS, type Metric } from "@/lib/metrics";
import styles from "./MetricSwitch.module.css";

interface MetricSwitchProps {
  metric: Metric;
  onChange: (metric: Metric) => void;
}

export function MetricSwitch({ metric, onChange }: MetricSwitchProps) {
  const tr = useTranslations("Readings");

  return (
    <div role="group" aria-label={tr("metricLabel")} className={styles.metrics}>
      {METRICS.map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={m === metric}
          className={m === metric ? styles.active : ""}
          onClick={() => onChange(m)}
        >
          {tr(`metrics.${m}`)}
        </button>
      ))}
    </div>
  );
}
