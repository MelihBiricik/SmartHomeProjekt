"use client";

import type { ShopProduct } from "@/lib/products";
import { useCart } from "@/hooks/useCart";
import { cartLines, type DetailedCartLine } from "@/lib/cart";
import { useLocale, useTranslations } from "next-intl";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/i18n/config";
import { formatPrice } from "@/lib/format";
import Link from "next/link";
import styles from "./CartView.module.css";

type CartViewProps = {
  products: ShopProduct[];
};

type ShopCartLine = DetailedCartLine<ShopProduct>;

function useAppLocale(): Locale {
  const locale = useLocale();
  return isLocale(locale) ? locale : DEFAULT_LOCALE;
}

function CartLineRow({ product, quantity, lineCents }: ShopCartLine) {
  const { setQuantity, remove } = useCart();
  const t = useTranslations("Cart");
  const locale = useAppLocale();

  return (
    <li className={styles.line}>
      <div className={styles.info}>
        <b>{product.name}</b>
        <span>{formatPrice(product.priceCents, locale)}</span>
      </div>
      <div className={styles.qty}>
        <button
          type="button"
          aria-label={t("decrease")}
          onClick={() => setQuantity(product.id, quantity - 1)}
        >
          −
        </button>
        <span aria-live="polite">{quantity}</span>
        <button
          type="button"
          aria-label={t("increase")}
          onClick={() => setQuantity(product.id, quantity + 1)}
        >
          +
        </button>
      </div>
      <span className={styles.lineTotal}>{formatPrice(lineCents, locale)}</span>
      <button type="button" className={styles.remove} onClick={() => remove(product.id)}>
        {t("remove")}
      </button>
    </li>
  );
}

export function CartView({ products }: CartViewProps) {
  const { cart } = useCart();
  const locale = useAppLocale();
  const t = useTranslations("Cart");
  const { lines, totalCents } = cartLines(cart, products);

  if (lines.length === 0) {
    return (
      <div className={styles.empty}>
        <p>{t("empty")}</p>
        <Link href="/shop" className={styles.primary}>
          {t("toShop")}
        </Link>
      </div>
    );
  }

  return (
    <>
      <ul className={styles.list}>
        {lines.map(({ product, quantity, lineCents }) => (
          <CartLineRow
            key={product.id}
            product={product}
            quantity={quantity}
            lineCents={lineCents}
          />
        ))}
      </ul>
      <div className={styles.summary}>
        <div className={styles.total}>
          <span>{t("total")}</span>
          <span>{formatPrice(totalCents, locale)}</span>
        </div>
        <p className={styles.note}>{t("vatNote")}</p>
        <Link href="/checkout" className={styles.primary}>
          {t("checkout")}
        </Link>
      </div>
    </>
  );
}
