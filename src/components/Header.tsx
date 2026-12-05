import { getTranslations } from "next-intl/server";
import Link from "next/link";
import LanguageSwitch from "./LanguageSwitch";
import styles from "./Header.module.css";

export async function Header() {
  const t = await getTranslations("Header");

  const NAV_ITEMS = [
    { href: "/", key: "home" },
    { href: "/shop", key: "shop" },
    { href: "/dashboard", key: "dashboard" },
    { href: "/live", key: "live" },
  ];

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.logo}>
          <span className={styles.logoText}>
            <b>{t("brand")}</b>
            <span>{t("tagline")}</span>
          </span>
        </Link>
        <nav className={styles.nav} aria-label={t("navLabel")}>
          {NAV_ITEMS.map((item) => (
            <Link key={item.key} href={item.href} className={styles.navLink}>
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <LanguageSwitch />
      </div>
    </header>
  );
}
