export const dynamic = "force-dynamic";

import { auth } from "@/auth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getLocale, getTranslations } from "next-intl/server";
import { getDb } from "@/db/client";
import { getOrderForViewer } from "@/lib/orders";
import { formatDateTime, formatPrice } from "@/lib/format";
import { isLocale, DEFAULT_LOCALE } from "@/i18n/config";
import headStyles from "../../readings-head.module.css";
import styles from "../orders.module.css";
import type { Order } from "@/db/schema";

type OrderStatus = Order["status"];
const STATUS_KEYS: Record<OrderStatus, string> = {
  new: "statusNew",
  paid: "statusPaid",
  shipped: "statusShipped",
  cancelled: "statusCancelled",
};

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const userIdSchema = z.coerce.number().int().positive();
  const userIdResult = userIdSchema.safeParse(session.user.id);
  if (!userIdResult.success) {
    redirect("/login");
  }
  const userId = userIdResult.data;
  const role = session.user.role;

  const { id } = await params;
  const orderIdSchema = z.coerce.number().int().positive();
  const orderIdResult = orderIdSchema.safeParse(id);
  if (!orderIdResult.success) {
    notFound();
  }
  const orderId = orderIdResult.data;

  const order = getOrderForViewer(getDb(), orderId, { userId, role });
  if (!order) {
    notFound();
  }

  const raw = await getLocale();
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = await getTranslations("Orders");

  return (
    <main>
      <div className={headStyles.head}>
        <div className="container">
          <h1>{t("orderNumber", { id: order.id })}</h1>
        </div>
      </div>
      <div className="container">
        <p className={styles.banner} role="note">
          {t("demoBanner")}
        </p>
        <dl className={styles.meta}>
          <dt>{t("date")}</dt>
          <dd>{formatDateTime(order.createdAt, locale)}</dd>
          <dt>{t("status")}</dt>
          <dd>{t(STATUS_KEYS[order.status])}</dd>
          <dt>{t("customer")}</dt>
          <dd>
            {order.customerName} ({order.customerEmail})
          </dd>
          <dt>{t("shippingAddress")}</dt>
          <dd className={styles.address} style={{ whiteSpace: "pre-line" }}>
            {order.customerAddress}
          </dd>
        </dl>
        <table className={styles.table}>
          <caption className={styles.caption}>{t("items")}</caption>
          <thead>
            <tr>
              <th>{t("product")}</th>
              <th>{t("quantity")}</th>
              <th>{t("unitPrice")}</th>
              <th>{t("lineTotal")}</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.productId}>
                <td>{item.productName}</td>
                <td>{item.quantity}</td>
                <td>{formatPrice(item.unitPriceCents, locale)}</td>
                <td>{formatPrice(item.lineCents, locale)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3}>{t("total")}</td>
              <td>{formatPrice(order.totalCents, locale)}</td>
            </tr>
          </tfoot>
        </table>
        <Link href="/orders" className={styles.link}>
          {t("backToList")}
        </Link>
      </div>
    </main>
  );
}
