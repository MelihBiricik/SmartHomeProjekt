"use client";

import { useCart } from "@/hooks/useCart";
import { useTranslations } from "next-intl";
import Link from "next/link";
import styles from "./CartLink.module.css";

export const CartLink = () => {
  const { count } = useCart();
  const t = useTranslations("Header");

  return (
    <Link href="/cart" className={styles.link} aria-label={t("cartCount", { count })}>
      <svg
        width={18}
        height={18}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        aria-hidden
      >
        <circle cx="9" cy="21" r="1.5" />
        <circle cx="19" cy="21" r="1.5" />
        <path d="M2 3h3l3 13h11l2.5-9H7" />
      </svg>
      <span>{t("cart")}</span>
      {count > 0 && <span className={styles.badge}>{count}</span>}
    </Link>
  );
};
