export const dynamic = "force-dynamic";

import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/db/client";
import { listProducts } from "@/lib/products";
import { isLocale, DEFAULT_LOCALE } from "@/i18n/config";
import { CheckoutView } from "@/components/CheckoutView";
import headStyles from "../readings-head.module.css";

export default async function CheckoutPage() {
  const raw = await getLocale();
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations("Checkout");
  const products = listProducts(getDb(), locale);

  return (
    <main>
      <div className={headStyles.head}>
        <div className="container">
          <h1>{t("title")}</h1>
        </div>
      </div>
      <div className="container">
        <CheckoutView products={products} />
      </div>
    </main>
  );
}
