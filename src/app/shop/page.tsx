export const dynamic = "force-dynamic";

import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/db/client";
import { listProducts } from "@/lib/products";
import { formatPrice } from "@/lib/format";
import { isLocale, DEFAULT_LOCALE } from "@/i18n/config";
import AddToCartButton from "@/components/AddToCartButton";
import headStyles from "../readings-head.module.css";
import styles from "./shop.module.css";

export default async function ShopPage() {
  const raw = await getLocale();
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations("Shop");
  const products = listProducts(getDb(), locale);

  return (
    <main>
      <div className={headStyles.head}>
        <div className="container">
          <span className={headStyles.eyebrow}>{t("eyebrow")}</span>
          <h1>{t("title")}</h1>
          <p>{t("subtitle")}</p>
        </div>
      </div>
      <div className="container">
        {products.length === 0 ? (
          <p>{t("empty")}</p>
        ) : (
          <ul className={styles.grid}>
            {products.map((product) => (
              <li key={product.id} className={styles.card}>
                {product.tag && <span className={styles.tag}>{product.tag}</span>}
                <h2 className={styles.name}>{product.name}</h2>
                <p className={styles.description}>{product.description}</p>
                {product.includes.length > 0 && (
                  <>
                    <h3 className={styles.includesLabel}>{t("includesLabel")}</h3>
                    <ul className={styles.includes}>
                      {product.includes.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </>
                )}
                <div className={styles.footer}>
                  <span className={styles.price}>{formatPrice(product.priceCents, locale)}</span>
                  <AddToCartButton productId={product.id} productName={product.name} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
