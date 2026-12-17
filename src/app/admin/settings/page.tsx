export const dynamic = "force-dynamic";

import { getTranslations } from "next-intl/server";
import {
  getSettings,
  DATA_SOURCES,
  SIMULATOR_MIN_SECONDS,
  SIMULATOR_MAX_SECONDS,
  OFFLINE_TIMEOUT_MIN_MINUTES,
  OFFLINE_TIMEOUT_MAX_MINUTES,
} from "@/lib/settings";
import { getDb } from "@/db/client";
import { saveSettings } from "./actions";
import styles from "../../form-card.module.css";
import { AdminNav } from "@/components/AdminNav";

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const t = await getTranslations("Admin");
  const current = getSettings(getDb());

  const { saved, error } = await searchParams;

  return (
    <>
      <AdminNav />
      <main className={styles.page}>
        <h1>{t("title")}</h1>

        {saved === "1" && <p role="status">{t("saved")}</p>}

        {error === "dataSource" && (
          <p role="alert" className={styles.error}>
            {t("errorDataSource")}
          </p>
        )}

        {error === "interval" && (
          <p role="alert" className={styles.error}>
            {t("errorInterval", { min: SIMULATOR_MIN_SECONDS, max: SIMULATOR_MAX_SECONDS })}
          </p>
        )}

        {error === "offline" && (
          <p role="alert" className={styles.error}>
            {t("errorOffline", {
              min: OFFLINE_TIMEOUT_MIN_MINUTES,
              max: OFFLINE_TIMEOUT_MAX_MINUTES,
            })}
          </p>
        )}

        <form action={saveSettings} className={styles.form}>
          <label htmlFor="dataSource">{t("dataSourceLabel")}</label>
          <select id="dataSource" name="dataSource" defaultValue={current.dataSource}>
            {DATA_SOURCES.map((value) => (
              <option key={value} value={value}>
                {t(`dataSource.${value}`)}
              </option>
            ))}
          </select>

          <label htmlFor="simulatorIntervalSeconds">{t("intervalLabel")}</label>
          <input
            id="simulatorIntervalSeconds"
            name="simulatorIntervalSeconds"
            type="number"
            min={SIMULATOR_MIN_SECONDS}
            max={SIMULATOR_MAX_SECONDS}
            step={1}
            required
            defaultValue={current.simulatorIntervalSeconds}
          />
          <p>{t("intervalHint", { min: SIMULATOR_MIN_SECONDS, max: SIMULATOR_MAX_SECONDS })}</p>

          <label htmlFor="offlineTimeoutMinutes">{t("offlineLabel")}</label>
          <input
            id="offlineTimeoutMinutes"
            name="offlineTimeoutMinutes"
            type="number"
            min={OFFLINE_TIMEOUT_MIN_MINUTES}
            max={OFFLINE_TIMEOUT_MAX_MINUTES}
            step={1}
            required
            defaultValue={current.offlineTimeoutMinutes}
          />
          <p>
            {t("offlineHint", {
              min: OFFLINE_TIMEOUT_MIN_MINUTES,
              max: OFFLINE_TIMEOUT_MAX_MINUTES,
            })}
          </p>

          <button type="submit" className={styles.button}>
            {t("save")}
          </button>
        </form>
      </main>
    </>
  );
}
