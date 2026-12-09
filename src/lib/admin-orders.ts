import { and, count, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/db/client";
import { orders, orderItems, users, ORDER_STATUSES, type Order } from "@/db/schema";

export type OrderStatus = Order["status"];

export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  new: ["paid", "shipped", "cancelled"],
  paid: ["shipped", "cancelled"],
  shipped: [],
  cancelled: [],
};

export function allowedNextStatuses(status: OrderStatus): readonly OrderStatus[] {
  return ORDER_TRANSITIONS[status];
}

export const PAGE_SIZE = 50;
export const MAX_PAGE = 1000;

export const adminOrdersQuerySchema = z.object({
  status: z.enum(["all", ...ORDER_STATUSES]).catch("all"),
  page: z.coerce
    .number()
    .int()
    .min(1)
    .transform((p) => Math.min(p, MAX_PAGE))
    .catch(1),
});

export type AdminOrdersQuery = z.input<typeof adminOrdersQuerySchema>;

export class OrderNotFoundError extends Error {
  constructor() {
    super("Order not found");
    this.name = "OrderNotFoundError";
  }
}

export class InvalidStatusTransitionError extends Error {
  constructor() {
    super("Invalid status transition");
    this.name = "InvalidStatusTransitionError";
  }
}

export type AdminOrderRow = {
  id: number;
  createdAt: number;
  customerName: string;
  customerEmail: string;
  username: string | null;
  status: OrderStatus;
  totalCents: number;
  itemCount: number;
};

export function listAllOrders(
  db: Db,
  query: unknown,
): {
  orders: AdminOrderRow[];
  total: number;
} {
  const parsedQuery = adminOrdersQuerySchema.parse(query ?? {});
  const { status, page } = parsedQuery;

  const where = status === "all" ? undefined : eq(orders.status, status);

  const total = db.select({ count: count() }).from(orders).where(where).get();

  const rows = db
    .select({
      id: orders.id,
      createdAt: orders.createdAt,
      customerName: orders.customerName,
      customerEmail: orders.customerEmail,
      username: users.username,
      status: orders.status,
      totalCents: orders.totalCents,
      itemCount: sql<number>`coalesce(sum(${orderItems.quantity}), 0)`,
    })
    .from(orders)
    .leftJoin(users, eq(orders.userId, users.id))
    .leftJoin(orderItems, eq(orders.id, orderItems.orderId))
    .where(where)
    .groupBy(orders.id, users.username)
    .orderBy(desc(orders.createdAt), desc(orders.id))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE)
    .all();

  return { orders: rows, total: total?.count ?? 0 };
}

export function changeOrderStatus(db: Db, orderId: number, nextStatus: OrderStatus): void {
  const currentOrder = db
    .select({ status: orders.status })
    .from(orders)
    .where(eq(orders.id, orderId))
    .get();

  if (!currentOrder) {
    throw new OrderNotFoundError();
  }

  const currentStatus = currentOrder.status;
  if (!allowedNextStatuses(currentStatus).includes(nextStatus)) {
    throw new InvalidStatusTransitionError();
  }

  const result = db
    .update(orders)
    .set({ status: nextStatus })
    .where(and(eq(orders.id, orderId), eq(orders.status, currentStatus)))
    .run();

  if (result.changes === 0) {
    const recheckedOrder = db
      .select({ status: orders.status })
      .from(orders)
      .where(eq(orders.id, orderId))
      .get();

    if (!recheckedOrder) {
      throw new OrderNotFoundError();
    }

    throw new InvalidStatusTransitionError();
  }
}

export type OrdersHrefParams = {
  status: "all" | OrderStatus;
  page: number;
  updated?: number;
  error?: "invalid" | "notFound" | "transition";
};
export function buildOrdersHref(params: OrdersHrefParams): string {
  const searchParams = new URLSearchParams();

  if (params.status !== "all") {
    searchParams.set("status", params.status);
  }

  if (params.page > 1) {
    searchParams.set("page", params.page.toString());
  }

  if (params.updated !== undefined) {
    searchParams.set("updated", params.updated.toString());
  }

  if (params.error !== undefined) {
    searchParams.set("error", params.error);
  }

  const queryString = searchParams.toString();
  return queryString ? `/admin/orders?${queryString}` : "/admin/orders";
}
