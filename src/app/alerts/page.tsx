import { getTranslations, getLocale } from "next-intl/server";
import { getDb } from "@/db/client";
import { ALERT_STATUSES, DEFAULT_ALERT_LIMIT, alertsQuerySchema, listAlerts } from "@/lib/alerts";
import { formatMetricValue, formatDateTime } from "@/lib/format";
import { acknowledgeAlertAction } from "./actions";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import styles from "./alerts.module.css";
import headStyles from "../readings-head.module.css";

export const dynamic = "force-dynamic";

const ERROR_KEYS: Record<string, string> = {
  invalid: "errorInvalid",
  notFound: "errorNotFound",
};

export default async function AlertsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; error?: string; acknowledged?: string }>;
}) {
  const params = await searchParams;
  const t = await getTranslations("Alerts");
  const tr = await getTranslations("Readings");
  const locale = (await getLocale()) as Locale;

  const parsed = alertsQuerySchema.safeParse({ status: params.status });
  const { status, limit } = parsed.success
    ? parsed.data
    : { status: "open" as const, limit: DEFAULT_ALERT_LIMIT };
  const errorKey =
    params.error && Object.hasOwn(ERROR_KEYS, params.error) ? ERROR_KEYS[params.error] : undefined;

  const rows = listAlerts(getDb(), { status, limit });
  const noMinLabel = t("noMin");
  const noMaxLabel = t("noMax");

  return (
    <main>
      <div className={headStyles.head}>
        <div className="container">
          <h1>{t("title")}</h1>
          <p>{t("hint")}</p>
        </div>
      </div>
      <div className="container">
        {errorKey && (
          <p role="alert" className={styles.error}>
            {t(errorKey)}
          </p>
        )}
        {params.acknowledged === "1" && (
          <p role="status" className={styles.notice}>
            {t("acknowledgedDone")}
          </p>
        )}

        <nav aria-label={t("filterLabel")} className={styles.filters}>
          {ALERT_STATUSES.map((s) => (
            <Link
              key={s}
              href={`/alerts?status=${s}`}
              className={`${styles.tab} ${s === status ? styles.tabActive : ""}`}
              aria-current={s === status ? "page" : undefined}
            >
              {t(`status.${s}`)}
            </Link>
          ))}
        </nav>

        {rows.length === 0 ? (
          <p className={styles.empty}>{t("empty")}</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{t("cols.time")}</th>
                <th>{t("cols.room")}</th>
                <th>{t("cols.sensor")}</th>
                <th>{t("cols.metric")}</th>
                <th>{t("cols.value")}</th>
                <th>{t("cols.range")}</th>
                <th>{t("cols.state")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const unit = tr(`units.${row.metric}`);
                const bound = (value: number | null, emptyLabel: string) =>
                  value === null
                    ? emptyLabel
                    : `${formatMetricValue(value, row.metric, locale)} ${unit}`;

                return (
                  <tr key={row.id}>
                    <td>{formatDateTime(row.ts, locale)}</td>
                    <td>{row.roomName ?? tr("noRoom")}</td>
                    <td>{row.sensorName}</td>
                    <td>{tr(`metrics.${row.metric}`)}</td>
                    <td>{`${formatMetricValue(row.value, row.metric, locale)} ${unit}`}</td>
                    <td>{`${bound(row.min, noMinLabel)} / ${bound(row.max, noMaxLabel)}`}</td>
                    <td>
                      {row.acknowledgedAt === null ? (
                        <form action={acknowledgeAlertAction} className={styles.ackForm}>
                          <input type="hidden" name="id" value={row.id} />
                          <span>{t("stateOpen")}</span>{" "}
                          <button type="submit">{t("acknowledge")}</button>
                        </form>
                      ) : (
                        t("stateAcknowledged", { time: formatDateTime(row.acknowledgedAt, locale) })
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}
