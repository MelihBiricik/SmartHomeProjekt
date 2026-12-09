import { getTranslations } from "next-intl/server";
import Link from "next/link";
import LanguageSwitch from "./LanguageSwitch";
import { CartLink } from "./CartLink";
import styles from "./Header.module.css";
import { auth } from "@/auth";
import { logout } from "@/app/login/actions";

export async function Header() {
  const t = await getTranslations("Header");
  const session = await auth();
  const tAuth = await getTranslations("Auth");

  const NAV_ITEMS = [
    { href: "/", key: "home" },
    { href: "/shop", key: "shop" },
    { href: "/dashboard", key: "dashboard" },
    { href: "/live", key: "live" },
    { href: "/alerts", key: "alerts" },
  ];
  const navItems = session?.user ? [...NAV_ITEMS, { href: "/orders", key: "orders" }] : NAV_ITEMS;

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
          {navItems.map((item) => (
            <Link key={item.key} href={item.href} className={styles.navLink}>
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <LanguageSwitch />
        <CartLink />
        <div className={styles.account}>
          {session?.user ? (
            <>
              <span className={styles.user}>
                {tAuth("loggedInAs", { username: session.user.name ?? "" })}
              </span>
              <form action={logout}>
                <button type="submit" className={styles.logout}>
                  {tAuth("logout")}
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className={styles.loginLink}>
              {tAuth("login")}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
