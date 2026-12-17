"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { ShopProduct } from "@/lib/products";
import { placeOrderAction, type CheckoutError } from "@/app/checkout/actions";
import { useCart } from "@/hooks/useCart";
import { cartLines } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import styles from "./CheckoutView.module.css";

type CheckoutViewProps = {
  products: ShopProduct[];
};

const ERROR_KEYS: Record<CheckoutError, string> = {
  invalid: "errorInvalid",
  emptyCart: "errorEmptyCart",
  unknownProduct: "errorUnknownProduct",
  unexpected: "errorUnexpected",
};

export function CheckoutView({ products }: CheckoutViewProps) {
  const { cart, clear } = useCart();
  const { lines, totalCents } = cartLines(cart, products);
  const rawLocale = useLocale();
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const t = useTranslations("Checkout");
  const router = useRouter();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [email, setEmail] = useState("");
  const [state, formAction, pending] = useActionState(placeOrderAction, null);

  useEffect(() => {
    if (state?.ok === true) {
      clear();
      router.push(`/orders/${state.orderId}`);
    }
  }, [state, clear, router]);

  if (lines.length === 0 && state?.ok !== true) {
    return (
      <>
        <p className={styles.banner} role="note">
          {t("demoBanner")}
        </p>
        <div className={styles.empty}>
          <p>{t("empty")}</p>
          <Link href="/shop" className={styles.link}>
            {t("toShop")}
          </Link>
        </div>
      </>
    );
  }

  return (
    <div className={styles.layout}>
      <section className={styles.summary} aria-labelledby="checkout-summary">
        <h2 id="checkout-summary">{t("summary")}</h2>
        <ul className={styles.lines}>
          {lines.map(({ product, quantity, lineCents }) => (
            <li key={product.id} className={styles.line}>
              <span>{product.name}</span>
              <span>{t("quantityTimes", { quantity })}</span>
              <span>{formatPrice(lineCents, locale)}</span>
            </li>
          ))}
        </ul>
        <div className={styles.total}>
          <span>{t("total")}</span>
          <span>{formatPrice(totalCents, locale)}</span>
        </div>
        <Link href="/cart" className={styles.link}>
          {t("backToCart")}
        </Link>
      </section>

      <form action={formAction} className={styles.form}>
        <h2>{t("detailsTitle")}</h2>
        <input type="hidden" name="cart" value={JSON.stringify(cart)} />
        <div className={styles.field}>
          <label htmlFor="customerName">{t("name")}</label>
          <input
            id="customerName"
            name="customerName"
            type="text"
            required
            maxLength={100}
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="customerAddress">{t("address")}</label>
          <textarea
            id="customerAddress"
            name="customerAddress"
            required
            maxLength={300}
            rows={3}
            autoComplete="street-address"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
          />
        </div>
        <div className={styles.field}>
          <label htmlFor="customerEmail">{t("email")}</label>
          <input
            id="customerEmail"
            name="customerEmail"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        {state?.ok === false && (
          <p role="alert" className={styles.error}>
            {t(ERROR_KEYS[state.error])}
          </p>
        )}
        <button type="submit" className={styles.submit} disabled={pending}>
          {pending ? t("submitting") : t("submit")}
        </button>
      </form>
    </div>
  );
}
