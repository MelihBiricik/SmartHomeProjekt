import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/db/client";
import { listOrdersForUser } from "@/lib/orders";
import { isLocale, DEFAULT_LOCALE } from "@/i18n/config";
import { formatDateTime, formatPrice } from "@/lib/format";
import Link from "next/link";
import type { Order } from "@/db/schema";
import headStyles from "../readings-head.module.css";
import styles from "./orders.module.css";
import { z } from "zod";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const userIdResult = z.coerce.number().int().positive().safeParse(session.user.id);
  if (!userIdResult.success) {
    redirect("/login");
  }
  const userId = userIdResult.data;

  const raw = await getLocale();
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations("Orders");
  const list = listOrdersForUser(getDb(), userId);

  const STATUS_KEYS: Record<Order["status"], string> = {
    new: "statusNew",
    paid: "statusPaid",
    shipped: "statusShipped",
    cancelled: "statusCancelled",
  };

  return (
    <main>
      <div className={headStyles.head}>
        <div className="container">
          <h1>{t("title")}</h1>
        </div>
      </div>
      <div className="container">
        {list.length === 0 ? (
          <div className={styles.empty}>
            <p>{t("empty")}</p>
            <Link href="/shop" className={styles.link}>
              {t("toShop")}
            </Link>
          </div>
        ) : (
          <ul className={styles.orderList}>
            {list.map((order) => (
              <li key={order.id} className={styles.orderRow}>
                <Link href={`/orders/${order.id}`} className={styles.link}>
                  {t("orderNumber", { id: order.id })}
                </Link>
                <span>{formatDateTime(order.createdAt, locale)}</span>
                <span>{t("itemCount", { count: order.itemCount })}</span>
                <span>{t(STATUS_KEYS[order.status])}</span>
                <b>{formatPrice(order.totalCents, locale)}</b>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
