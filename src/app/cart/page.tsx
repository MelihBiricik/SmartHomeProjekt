export const dynamic = "force-dynamic";

import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/db/client";
import { listProducts } from "@/lib/products";
import { isLocale, DEFAULT_LOCALE } from "@/i18n/config";
import { CartView } from "@/components/CartView";
import headStyles from "../readings-head.module.css";

export default async function CartPage() {
  const raw = await getLocale();
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations("Cart");
  const products = listProducts(getDb(), locale);

  return (
    <main>
      <div className={headStyles.head}>
        <div className="container">
          <h1>{t("title")}</h1>
        </div>
      </div>
      <div className="container">
        <CartView products={products} />
      </div>
    </main>
  );
}
