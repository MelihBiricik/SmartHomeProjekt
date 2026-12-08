export const dynamic = "force-dynamic";

import { getTranslations } from "next-intl/server";
import { AdminNav } from "@/components/AdminNav";
import { getDb } from "@/db/client";
import { METRICS } from "@/db/schema";
import { listRooms } from "@/lib/admin-rooms";
import { listThresholds } from "@/lib/thresholds";
import { saveThresholdAction, deleteThresholdAction } from "./actions";
import styles from "../../form-card.module.css";

interface AdminThresholdsPageProps {
  searchParams: Promise<{ error?: string; saved?: string }>;
}

const ERROR_KEYS: Record<string, string> = {
  invalid: "errorThresholdInvalid",
  notFound: "errorThresholdNotFound",
  confirm: "errorConfirm",
};

export default async function AdminThresholdsPage({ searchParams }: AdminThresholdsPageProps) {
  const params = await searchParams;
  const raw = params.error;
  const errorKey = raw && Object.hasOwn(ERROR_KEYS, raw) ? ERROR_KEYS[raw] : undefined;
  const saved = params.saved;

  const t = await getTranslations("Admin");
  const tr = await getTranslations("Readings");

  const db = getDb();
  const thresholds = listThresholds(db);
  const rooms = listRooms(db);

  return (
    <>
      <AdminNav />
      <main className={styles.page}>
        <div className={styles.stack}>
          <h1>{t("thresholdsTitle")}</h1>
          <p className={styles.muted}>{t("thresholdsHint")}</p>
          {saved === "1" && <p role="status">{t("saved")}</p>}
          {errorKey && (
            <p role="alert" className={styles.error}>
              {t(errorKey)}
            </p>
          )}

          <form action={saveThresholdAction} className={styles.form}>
            <div className={styles.stack}>
              <label htmlFor="metric">
                {t("thresholdMetricLabel")}
                <select id="metric" name="metric" required>
                  {METRICS.map((m) => (
                    <option key={m} value={m}>
                      {tr(`metrics.${m}`)}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="roomId">
                {t("thresholdRoomLabel")}
                <select id="roomId" name="roomId" required>
                  <option value="">{t("thresholdGlobal")}</option>
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor="min">
                {t("thresholdMinLabel")}
                <input id="min" name="min" type="number" step="any" />
              </label>

              <label htmlFor="max">
                {t("thresholdMaxLabel")}
                <input id="max" name="max" type="number" step="any" />
              </label>

              <button type="submit" className={styles.button}>
                {t("thresholdSave")}
              </button>
            </div>
          </form>

          {thresholds.length === 0 ? (
            <p className={styles.muted}>{t("thresholdsEmpty")}</p>
          ) : (
            <ul className={styles.list}>
              {thresholds.map((row) => {
                const unit = tr(`units.${row.metric}`);
                return (
                  <li key={row.id} className={styles.row}>
                    <strong>{row.roomName ?? t("thresholdGlobal")}</strong>
                    <span>{tr(`metrics.${row.metric}`)}</span>
                    <span>{row.min === null ? t("thresholdNoMin") : `${row.min} ${unit}`}</span>
                    <span>{row.max === null ? t("thresholdNoMax") : `${row.max} ${unit}`}</span>
                    <form action={deleteThresholdAction}>
                      <input type="hidden" name="id" value={row.id} />
                      <label htmlFor={`confirm-${row.id}`}>
                        <input id={`confirm-${row.id}`} type="checkbox" name="confirm" required />
                        {t("thresholdDeleteConfirm")}
                      </label>
                      <button type="submit">{t("thresholdDelete")}</button>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}
