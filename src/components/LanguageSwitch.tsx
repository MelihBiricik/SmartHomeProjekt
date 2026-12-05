"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import { LOCALES } from "@/i18n/config";
import styles from "./LanguageSwitch.module.css";

export default function LanguageSwitch() {
  const currentLocale = useLocale();
  const router = useRouter();
  const t = useTranslations("LanguageSwitch");
  const [isPending, startTransition] = useTransition();

  return (
    <div className={styles.switch} role="group" aria-label={t("label")}>
      {LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          disabled={isPending}
          className={currentLocale === locale ? `${styles.button} ${styles.active}` : styles.button}
          title={t(locale)}
          aria-pressed={currentLocale === locale}
          onClick={() =>
            startTransition(async () => {
              await setLocale(locale);
              router.refresh();
            })
          }
        >
          {locale.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
