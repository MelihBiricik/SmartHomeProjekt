export const dynamic = "force-dynamic";

import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { AdminNav } from "@/components/AdminNav";
import { getDb } from "@/db/client";
import { ORDER_STATUSES } from "@/db/schema";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import {
  PAGE_SIZE,
  adminOrdersQuerySchema,
  allowedNextStatuses,
  buildOrdersHref,
  listAllOrders,
  type AdminOrderRow,
} from "@/lib/admin-orders";
import { formatDateTime, formatPrice } from "@/lib/format";
import { changeOrderStatusAction } from "../actions";
import styles from "./admin-orders.module.css";

const ERROR_KEYS: Record<string, string> = {
  invalid: "errorInvalid",
  notFound: "ordersErrorNotFound",
  transition: "errorTransition",
};

type OrdersQuery = ReturnType<typeof adminOrdersQuerySchema.parse>;
type Translate = Awaited<ReturnType<typeof getTranslations>>;

function StatusForm({
  order,
  query,
  t,
  tStatus,
}: {
  order: AdminOrderRow;
  query: OrdersQuery;
  t: Translate;
  tStatus: Translate;
}) {
  const next = allowedNextStatuses(order.status);
  if (next.length === 0) {
    return null;
  }
  return (
    <form action={changeOrderStatusAction} className={styles.inlineForm}>
      <input type="hidden" name="orderId" value={order.id} />
      <input type="hidden" name="filter" value={query.status} />
      <input type="hidden" name="page" value={query.page} />
      <select name="status" aria-label={t("ordersChangeTo")} defaultValue={next[0]}>
        {next.map((status) => (
          <option key={status} value={status}>
            {tStatus(status)}
          </option>
        ))}
      </select>
      <button type="submit">{t("ordersChange")}</button>
    </form>
  );
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string; updated?: string; error?: string }>;
}) {
  const params = await searchParams;
  const query = adminOrdersQuerySchema.parse({ status: params.status, page: params.page });
  const { orders, total } = listAllOrders(getDb(), query);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const rawLocale = await getLocale();
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const t = await getTranslations("Admin");
  const tStatus = await getTranslations("OrderStatus");

  const errorKey =
    params.error && Object.hasOwn(ERROR_KEYS, params.error) ? ERROR_KEYS[params.error] : undefined;
  const updatedId = params.updated && /^\d+$/.test(params.updated) ? params.updated : undefined;

  return (
    <>
      <AdminNav />
      <main className={styles.page}>
        <h1>{t("ordersTitle")}</h1>
        {updatedId && (
          <p role="status" className={styles.message}>
            {t("ordersUpdated", { id: updatedId })}
          </p>
        )}
        {errorKey && (
          <p role="alert" className={styles.error}>
            {t(errorKey)}
          </p>
        )}

        <nav className={styles.filters} aria-label={t("ordersFilterLabel")}>
          {(["all", ...ORDER_STATUSES] as const).map((status) => {
            const active = query.status === status;
            return (
              <Link
                key={status}
                href={buildOrdersHref({ status, page: 1 })}
                className={active ? styles.active : undefined}
                aria-current={active ? "page" : undefined}
              >
                {status === "all" ? t("ordersFilterAll") : tStatus(status)}
              </Link>
            );
          })}
        </nav>

        {orders.length === 0 ? (
          <p>{t("ordersEmpty")}</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{t("ordersColId")}</th>
                  <th>{t("ordersColDate")}</th>
                  <th>{t("ordersColCustomer")}</th>
                  <th>{t("ordersColUser")}</th>
                  <th>{t("ordersColItems")}</th>
                  <th>{t("ordersColTotal")}</th>
                  <th>{t("ordersColStatus")}</th>
                  <th>{t("ordersColChange")}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link href={`/orders/${order.id}`} className={styles.link}>
                        {order.id}
                      </Link>
                    </td>
                    <td>{formatDateTime(order.createdAt, locale)}</td>
                    <td>
                      {order.customerName}
                      <br />
                      <small>{order.customerEmail}</small>
                    </td>
                    <td>{order.username ?? t("ordersNoUser")}</td>
                    <td>{order.itemCount}</td>
                    <td>{formatPrice(order.totalCents, locale)}</td>
                    <td className={styles.status}>{tStatus(order.status)}</td>
                    <td>
                      <StatusForm order={order} query={query} t={t} tStatus={tStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <nav className={styles.pager}>
          {query.page > 1 && (
            <Link href={buildOrdersHref({ status: query.status, page: query.page - 1 })}>
              {t("ordersPrev")}
            </Link>
          )}
          <span>{t("ordersPageInfo", { page: query.page, pages, total })}</span>
          {query.page < pages && (
            <Link href={buildOrdersHref({ status: query.status, page: query.page + 1 })}>
              {t("ordersNext")}
            </Link>
          )}
        </nav>
      </main>
    </>
  );
}
