import type { Locale } from "@/i18n/config";
import type { Db } from "@/db/client";
import { products } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { parseIncludes } from "./product-includes";

export type ShopProduct = {
  id: number;
  slug: string;
  name: string;
  description: string;
  priceCents: number;
  tag: string;
  includes: string[];
};

type ProductRow = typeof products.$inferSelect;

function toShopProduct(row: ProductRow, locale: Locale): ShopProduct {
  const isGerman = locale === "de";
  return {
    id: row.id,
    slug: row.slug,
    name: isGerman ? row.nameDe : row.nameEn,
    description: isGerman ? row.descriptionDe : row.descriptionEn,
    priceCents: row.priceCents,
    tag: isGerman ? row.tagDe : row.tagEn,
    includes: parseIncludes(isGerman ? row.includesDe : row.includesEn),
  };
}

/** Lists the active products in the given locale, ordered by id. */
export function listProducts(db: Db, locale: Locale): ShopProduct[] {
  const rows = db
    .select()
    .from(products)
    .where(eq(products.active, true))
    .orderBy(asc(products.id))
    .all();
  return rows.map((row) => toShopProduct(row, locale));
}
