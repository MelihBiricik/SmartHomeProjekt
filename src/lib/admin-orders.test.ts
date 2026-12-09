import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createDb, type Db } from "@/db/client";
import { orderItems, orders, products, users, ORDER_STATUSES, type Order } from "@/db/schema";
import {
  InvalidStatusTransitionError,
  MAX_PAGE,
  ORDER_TRANSITIONS,
  OrderNotFoundError,
  PAGE_SIZE,
  adminOrdersQuerySchema,
  allowedNextStatuses,
  buildOrdersHref,
  changeOrderStatus,
  listAllOrders,
} from "./admin-orders";

const NOW = 1_700_000_000_000;

describe("admin-orders", () => {
  let db: Db;

  const insertUser = (username: string) =>
    db
      .insert(users)
      .values({ username, passwordHash: "x", role: "user", createdAt: NOW })
      .returning()
      .get().id;

  const insertProduct = (slug: string) =>
    db
      .insert(products)
      .values({
        slug,
        nameDe: "P",
        nameEn: "P",
        descriptionDe: "d",
        descriptionEn: "d",
        priceCents: 100,
      })
      .returning()
      .get().id;

  const insertOrder = (data: { userId?: number; status?: Order["status"]; createdAt?: number }) =>
    db
      .insert(orders)
      .values({
        userId: data.userId ?? null,
        customerName: "Ada",
        customerEmail: "ada@example.com",
        status: data.status ?? "new",
        totalCents: 500,
        createdAt: data.createdAt ?? NOW,
      })
      .returning()
      .get().id;

  const statusOf = (id: number) => db.select().from(orders).where(eq(orders.id, id)).get()?.status;

  beforeEach(() => {
    db = createDb(":memory:");
  });

  describe("allowedNextStatuses", () => {
    it("derives from the transition map", () => {
      expect(allowedNextStatuses("new")).toEqual(["paid", "shipped", "cancelled"]);
      expect(allowedNextStatuses("paid")).toEqual(["shipped", "cancelled"]);
      expect(allowedNextStatuses("shipped")).toEqual([]);
      expect(allowedNextStatuses("cancelled")).toEqual([]);
    });
  });

  describe("changeOrderStatus", () => {
    const allowed = ORDER_STATUSES.flatMap((from) =>
      ORDER_TRANSITIONS[from].map((to) => [from, to] as const),
    );

    it.each(allowed)("allows %s -> %s", (from, to) => {
      const id = insertOrder({ status: from });
      changeOrderStatus(db, id, to);
      expect(statusOf(id)).toBe(to);
    });

    it.each([
      ["shipped", "new"],
      ["cancelled", "shipped"],
      ["new", "new"],
      ["paid", "new"],
    ] as const)("rejects %s -> %s and leaves the row unchanged", (from, to) => {
      const id = insertOrder({ status: from });
      expect(() => changeOrderStatus(db, id, to)).toThrow(InvalidStatusTransitionError);
      expect(statusOf(id)).toBe(from);
    });

    it("throws OrderNotFoundError for an unknown id", () => {
      expect(() => changeOrderStatus(db, 9999, "paid")).toThrow(OrderNotFoundError);
    });
  });

  describe("adminOrdersQuerySchema", () => {
    it("parses status and page", () => {
      expect(adminOrdersQuerySchema.parse({ status: "paid", page: "7" })).toEqual({
        status: "paid",
        page: 7,
      });
    });

    it("defaults and falls back on invalid input", () => {
      expect(adminOrdersQuerySchema.parse({})).toEqual({ status: "all", page: 1 });
      expect(adminOrdersQuerySchema.parse({ status: "bogus", page: "abc" })).toEqual({
        status: "all",
        page: 1,
      });
    });
  });

  describe("listAllOrders", () => {
    it("lists newest first and breaks ties by id", () => {
      const oldest = insertOrder({ createdAt: NOW });
      const tieA = insertOrder({ createdAt: NOW + 10 });
      const tieB = insertOrder({ createdAt: NOW + 10 });
      const ids = listAllOrders(db, {}).orders.map((o) => o.id);
      expect(ids).toEqual([tieB, tieA, oldest]);
    });

    it("filters by status and counts only the filtered orders", () => {
      insertOrder({ status: "new" });
      insertOrder({ status: "new" });
      insertOrder({ status: "paid" });
      const result = listAllOrders(db, { status: "paid" });
      expect(result.total).toBe(1);
      expect(result.orders.map((o) => o.status)).toEqual(["paid"]);
      expect(listAllOrders(db, {}).total).toBe(3);
      expect(listAllOrders(db, { status: "bogus" }).total).toBe(3);
    });

    it("pages and clamps the page number", () => {
      for (let i = 0; i < PAGE_SIZE + 10; i++) {
        insertOrder({ createdAt: NOW + i });
      }
      const page1 = listAllOrders(db, { page: "1" });
      const page2 = listAllOrders(db, { page: "2" });
      expect(page1.orders).toHaveLength(PAGE_SIZE);
      expect(page2.orders).toHaveLength(10);
      expect(page1.orders[0]?.createdAt).toBe(NOW + PAGE_SIZE + 9);
      expect(page1.total).toBe(PAGE_SIZE + 10);
      for (const bad of ["0", "abc", "-3"]) {
        expect(listAllOrders(db, { page: bad }).orders.map((o) => o.id)).toEqual(
          page1.orders.map((o) => o.id),
        );
      }
      const beyond = listAllOrders(db, { page: String(MAX_PAGE + 4000) });
      expect(beyond.orders).toEqual([]);
      expect(beyond.total).toBe(PAGE_SIZE + 10);
    });

    it("sums item quantities and returns the order total", () => {
      const withItems = insertOrder({ createdAt: NOW + 1 });
      const withoutItems = insertOrder({ createdAt: NOW });
      const a = insertProduct("a");
      const b = insertProduct("b");
      db.insert(orderItems)
        .values([
          { orderId: withItems, productId: a, quantity: 2, unitPriceCents: 100 },
          { orderId: withItems, productId: b, quantity: 3, unitPriceCents: 100 },
        ])
        .run();
      const rows = listAllOrders(db, {}).orders;
      expect(rows.map((o) => [o.id, o.itemCount, o.totalCents])).toEqual([
        [withItems, 5, 500],
        [withoutItems, 0, 500],
      ]);
    });

    it("shows username null after the user is deleted", () => {
      const userId = insertUser("ada");
      const id = insertOrder({ userId });
      expect(listAllOrders(db, {}).orders[0]?.username).toBe("ada");
      db.delete(users).where(eq(users.id, userId)).run();
      const row = listAllOrders(db, {}).orders[0];
      expect(row?.id).toBe(id);
      expect(row?.username).toBeNull();
    });
  });

  describe("buildOrdersHref", () => {
    it("omits defaults", () => {
      expect(buildOrdersHref({ status: "all", page: 1 })).toBe("/admin/orders");
    });

    it("keeps filter, page, updated and error", () => {
      expect(buildOrdersHref({ status: "paid", page: 3, updated: 7 })).toBe(
        "/admin/orders?status=paid&page=3&updated=7",
      );
      expect(buildOrdersHref({ status: "all", page: 1, error: "transition" })).toBe(
        "/admin/orders?error=transition",
      );
    });
  });
});
