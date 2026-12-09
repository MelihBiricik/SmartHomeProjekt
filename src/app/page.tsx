import React from "react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import styles from "./home.module.css";

const MeasureIcon = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 3v10" />
    <circle cx="12" cy="17" r="4" />
  </svg>
);

const StoreIcon = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <ellipse cx="12" cy="5" rx="8" ry="3" />
    <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
    <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
  </svg>
);

const EvaluateIcon = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 3v18h18" />
    <path d="M7 15l4-5 3 3 5-7" />
  </svg>
);

const cards = [
  { key: "measure", icon: <MeasureIcon /> },
  { key: "store", icon: <StoreIcon /> },
  { key: "evaluate", icon: <EvaluateIcon /> },
];

export default async function HomePage() {
  const t = await getTranslations("Home");

  return (
    <main>
      <section className={styles.hero}>
        <div className={styles.heroInner}>
          <span className={styles.badge}>{t("badge")}</span>
          <h1>
            {t("titleLead")}
            <br />
            <em>{t("titleAccent")}</em> {t("titleRest")}
          </h1>
          <p className={styles.intro}>{t("intro")}</p>
          <div className={styles.actions}>
            <Link href="/shop" className={styles.buttonPrimary}>
              {t("ctaShop")}
            </Link>
            <Link href="/dashboard" className={styles.buttonOutline}>
              {t("ctaDashboard")}
            </Link>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionInner}>
          <header className={styles.sectionHead}>
            <span className={styles.eyebrow}>{t("overviewEyebrow")}</span>
            <h2>{t("overviewTitle")}</h2>
            <p>{t("overviewText")}</p>
          </header>
          <div className={styles.cards}>
            {cards.map((card) => (
              <div key={card.key} className={styles.card}>
                <span className={styles.icon}>{card.icon}</span>
                <h3>{t(`${card.key}Title`)}</h3>
                <p>{t(`${card.key}Text`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionInner}>
          <header className={styles.sectionHead}>
            <span className={styles.eyebrow}>{t("teaserEyebrow")}</span>
            <h2>{t("teaserTitle")}</h2>
            <p>{t("teaserText")}</p>
          </header>
          <Link href="/shop" className={styles.buttonPrimary}>
            {t("teaserCta")}
          </Link>
        </div>
      </section>
    </main>
  );
}
