import { getTranslations } from "next-intl/server";
import Link from "next/link";
import styles from "./AdminNav.module.css";

const ADMIN_NAV_ITEMS = [
  { href: "/admin/settings", labelKey: "navSettings" },
  { href: "/admin/rooms", labelKey: "navRooms" },
  { href: "/admin/sensors", labelKey: "navSensors" },
  { href: "/admin/thresholds", labelKey: "navThresholds" },
  { href: "/admin/orders", labelKey: "navOrders" },
] as const;

export async function AdminNav() {
  const t = await getTranslations("Admin");

  return (
    <nav className={styles.nav} aria-label={t("navLabel")}>
      <ul>
        {ADMIN_NAV_ITEMS.map((item) => (
          <li key={item.href}>
            <Link href={item.href}>{t(item.labelKey)}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
