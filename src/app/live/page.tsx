export const dynamic = "force-dynamic";

import { getTranslations } from "next-intl/server";
import { LiveView } from "@/components/LiveView";
import styles from "../readings-head.module.css";

export default async function LivePage() {
  const t = await getTranslations("Live");

  return (
    <main>
      <div className={styles.head}>
        <div className="container">
          <span className={styles.eyebrow}>{t("eyebrow")}</span>
          <h1>{t("title")}</h1>
        </div>
      </div>
      <LiveView />
    </main>
  );
}
