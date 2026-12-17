"use client";

import { usePolledData } from "@/hooks/usePolledData";
import { fetchJson } from "@/lib/fetch-json";
import { useTranslations } from "next-intl";
import Link from "next/link";
import styles from "./AlertBanner.module.css";

const ALERT_REFRESH_MS = 30_000;

type AlertsSummary = { openCount: number };

const fetchSummary = () => fetchJson<AlertsSummary>("/api/alerts?status=open&limit=1");

export function AlertBanner() {
  const { data, error } = usePolledData(fetchSummary, ALERT_REFRESH_MS);
  const t = useTranslations("Alerts");

  if (error !== null && data === null) {
    return (
      <p role="alert" className={styles.error}>
        {t("bannerError")}
      </p>
    );
  }

  if (data === null || data.openCount === 0) {
    return null;
  }

  return (
    <div role="status" className={styles.banner}>
      <span>{t("banner", { count: data.openCount })}</span>{" "}
      <Link href="/alerts">{t("bannerLink")}</Link>
    </div>
  );
}
