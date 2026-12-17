export const dynamic = "force-dynamic";

import { getTranslations } from "next-intl/server";
import { AdminNav } from "@/components/AdminNav";
import { getDb } from "@/db/client";
import { listRooms, ROOM_NAME_MAX } from "@/lib/admin-rooms";
import { createRoomAction, renameRoomAction, deleteRoomAction } from "../actions";
import styles from "../../form-card.module.css";

const ERROR_KEYS: Record<string, string> = {
  invalid: "errorInvalid",
  exists: "errorExists",
  notFound: "errorNotFound",
  confirm: "errorConfirm",
};

export default async function AdminRoomsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const t = await getTranslations("Admin");
  const db = getDb();
  const rooms = await listRooms(db);

  const error = params.error;
  const saved = params.saved;

  const rawError = error;
  const errorKey =
    rawError && Object.hasOwn(ERROR_KEYS, rawError) ? ERROR_KEYS[rawError] : undefined;

  return (
    <>
      <AdminNav />
      <main className={styles.page}>
        <div className={styles.stack}>
          <h1>{t("roomsTitle")}</h1>
          {saved === "1" && <p role="status">{t("saved")}</p>}
          {errorKey && (
            <p role="alert" className={styles.error}>
              {t(errorKey)}
            </p>
          )}
          <form action={createRoomAction} className={styles.form}>
            <label htmlFor="roomName">{t("roomNameLabel")}</label>
            <input id="roomName" name="name" required maxLength={ROOM_NAME_MAX} />
            <button type="submit" className={styles.button}>
              {t("roomCreate")}
            </button>
          </form>
          {!rooms.length ? (
            <p className={styles.muted}>{t("roomsEmpty")}</p>
          ) : (
            <ul className={styles.list}>
              {rooms.map((room) => (
                <li key={room.id} className={styles.row}>
                  <form action={renameRoomAction}>
                    <input type="hidden" name="id" value={room.id} />
                    <input
                      name="name"
                      defaultValue={room.name}
                      required
                      maxLength={ROOM_NAME_MAX}
                      aria-label={t("roomNameLabel")}
                    />
                    <button type="submit">{t("roomRename")}</button>
                  </form>
                  <span>{t("roomSensorCount", { count: room.sensorCount })}</span>
                  <form action={deleteRoomAction}>
                    <input type="hidden" name="id" value={room.id} />
                    <label>
                      <input type="checkbox" name="confirm" required /> {t("roomDeleteConfirm")}
                    </label>
                    <button type="submit">{t("roomDelete")}</button>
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
