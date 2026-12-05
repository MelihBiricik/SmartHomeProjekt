"use client";

import { useTranslations } from "next-intl";
import styles from "./DbStatus.module.css";
import type { DbState } from "@/lib/db-state";

function errorKey(code: string | null): string {
  if (!code) return "unknown";
  const validKeys = ["invalid_input", "internal", "network", "unknown"];
  return validKeys.includes(code) ? code : "unknown";
}

export function DbStatus({ state, errorCode }: { state: DbState; errorCode?: string | null }) {
  const t = useTranslations("Readings");

  const message =
    (state === "error" || state === "offline") && errorCode ? (
      <p className={styles.message} role="alert">
        {t(`errors.${errorKey(errorCode)}`)}
      </p>
    ) : null;

  return (
    <div className={styles.wrapper}>
      <span className={`${styles.pill} ${styles[state]}`} role="status">
        ● {t(`status.${state}`)}
      </span>
      {message}
    </div>
  );
}
