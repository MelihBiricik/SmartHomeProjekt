export const dynamic = "force-dynamic";

import { getTranslations } from "next-intl/server";
import { DashboardView } from "@/components/DashboardView";
import styles from "../readings-head.module.css";

export default async function DashboardPage() {
  const t = await getTranslations("Dashboard");

  return (
    <main>
      <div className={styles.head}>
        <div className="container">
          <span className={styles.eyebrow}>{t("eyebrow")}</span>
          <h1>{t("title")}</h1>
        </div>
      </div>
      <DashboardView />
    </main>
  );
}
