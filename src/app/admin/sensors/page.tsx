export const dynamic = "force-dynamic";

import { getTranslations, getLocale } from "next-intl/server";
import { AdminNav } from "@/components/AdminNav";
import { getDb } from "@/db/client";
import type { Locale } from "@/i18n/config";
import { formatDateTime } from "@/lib/format";
import { listRooms } from "@/lib/admin-rooms";
import {
  listSensors,
  SENSOR_NAME_MAX,
  SENSOR_TYPE_MAX,
  DEFAULT_SENSOR_TYPE,
} from "@/lib/admin-sensors";
import { createSensorAction, assignSensorRoomAction } from "../actions";
import styles from "../../form-card.module.css";

const ERROR_KEYS: Record<string, string> = {
  invalid: "errorInvalid",
  exists: "errorExists",
  notFound: "errorNotFound",
};

export default async function SensorsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const searchParamsValue = await searchParams;
  const t = await getTranslations("Admin");
  const locale = (await getLocale()) as Locale;
  const db = getDb();

  const rooms = await listRooms(db);
  const sensors = await listSensors(db);

  const rawError = searchParamsValue.error;
  const errorKey =
    rawError && Object.hasOwn(ERROR_KEYS, rawError) ? ERROR_KEYS[rawError] : undefined;

  return (
    <>
      <AdminNav />
      <main className={styles.page}>
        <div className={styles.stack}>
          <h1>{t("sensorsTitle")}</h1>
          {searchParamsValue.saved === "1" && <p role="status">{t("saved")}</p>}
          {errorKey && (
            <p role="alert" className={styles.error}>
              {t(errorKey)}
            </p>
          )}

          <form action={createSensorAction} className={styles.form}>
            <label htmlFor="name">
              {t("sensorNameLabel")}
              <input id="name" name="name" required maxLength={SENSOR_NAME_MAX} />
            </label>
            <label htmlFor="type">
              {t("sensorTypeLabel")}
              <input
                id="type"
                name="type"
                maxLength={SENSOR_TYPE_MAX}
                placeholder={DEFAULT_SENSOR_TYPE}
              />
            </label>
            <label htmlFor="roomId">
              {t("sensorRoomLabel")}
              <select id="roomId" name="roomId">
                <option value="">{t("sensorNoRoom")}</option>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={styles.button}>
              {t("sensorCreate")}
            </button>
          </form>

          {sensors.length === 0 ? (
            <p className={styles.muted}>{t("sensorsEmpty")}</p>
          ) : (
            <ul className={styles.list}>
              {sensors.map((sensor) => (
                <li key={sensor.id} className={styles.row}>
                  <strong>{sensor.name}</strong>
                  <span>{sensor.type}</span>
                  <span>
                    {t("sensorLastSeen")}:{" "}
                    {sensor.lastSeenAt === null
                      ? t("sensorNever")
                      : formatDateTime(sensor.lastSeenAt, locale)}
                  </span>
                  <form action={assignSensorRoomAction} className={styles.assignForm}>
                    <input type="hidden" name="sensorId" value={sensor.id} />
                    <select
                      name="roomId"
                      aria-label={t("sensorRoomLabel")}
                      defaultValue={sensor.roomId ?? ""}
                    >
                      <option value="">{t("sensorNoRoom")}</option>
                      {rooms.map((room) => (
                        <option key={room.id} value={room.id}>
                          {room.name}
                        </option>
                      ))}
                    </select>
                    <button type="submit">{t("sensorAssign")}</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}
