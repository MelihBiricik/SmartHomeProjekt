import { getTranslations } from "next-intl/server";
import styles from "./Footer.module.css";

export async function Footer() {
  const t = await getTranslations("Footer");

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>{t("text")}</div>
    </footer>
  );
}
