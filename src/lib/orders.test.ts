import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createDb, type Db } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import { orderItems, orders, products, users } from "@/db/schema";
import {
  EmptyCartError,
  UnknownProductError,
  checkoutSchema,
  createOrder,
  getOrderForViewer,
  listOrdersForUser,
} from "./orders";

const NOW = 1_700_000_000_000;
const CUSTOMER = { name: "Ada", address: "Main Street 1", email: "ada@example.com" };

describe("orders", () => {
  let db: Db;
  let userId: number;
  let otherUserId: number;
  let p1: number;
  let p2: number;
  let p3: number;

  const insertUser = (username: string, role: "admin" | "user" = "user") =>
    db.insert(users).values({ username, passwordHash: "x", role, createdAt: NOW }).returning().get()
      .id;

  const place = (
    cart: { productId: number; quantity: number }[],
    owner = userId,
    locale: "de" | "en" = "de",
    now = NOW,
  ) => createOrder(db, { userId: owner, customer: CUSTOMER, cart, locale }, now);

  const productRow = (id: number) => db.select().from(products).where(eq(products.id, id)).get()!;
  const orderCount = () => db.select().from(orders).all().length;
  const itemCount = () => db.select().from(orderItems).all().length;

  beforeEach(() => {
    db = createDb(":memory:");
    seedDatabase(db);
    userId = insertUser("ada");
    otherUserId = insertUser("bob");
    const ids = db
      .select()
      .from(products)
      .all()
      .map((p) => p.id);
    p1 = ids[0]!;
    p2 = ids[1]!;
    p3 = ids[2]!;
  });

  describe("createOrder", () => {
    it("stores the order with snapshots and a total from the products table", () => {
      const { id } = place([
        { productId: p1, quantity: 2 },
        { productId: p2, quantity: 1 },
      ]);
      const order = db.select().from(orders).where(eq(orders.id, id)).get()!;
      const items = db.select().from(orderItems).where(eq(orderItems.orderId, id)).all();

      expect(order).toMatchObject({
        userId,
        customerName: "Ada",
        customerEmail: "ada@example.com",
        customerAddress: "Main Street 1",
        status: "new",
        createdAt: NOW,
        totalCents: productRow(p1).priceCents * 2 + productRow(p2).priceCents,
      });
      expect(items).toHaveLength(2);
      expect(items[0]).toMatchObject({
        productId: p1,
        quantity: 2,
        unitPriceCents: productRow(p1).priceCents,
        productName: productRow(p1).nameDe,
      });
    });

    it("snapshots the English name for locale en", () => {
      const { id } = place([{ productId: p1, quantity: 1 }], userId, "en");
      const item = db.select().from(orderItems).where(eq(orderItems.orderId, id)).get()!;
      expect(item.productName).toBe(productRow(p1).nameEn);
    });

    it("ignores a manipulated price field in the cart", () => {
      const tampered = [{ productId: p1, quantity: 1, priceCents: 1 }] as never;
      const { id } = place(tampered);
      const order = db.select().from(orders).where(eq(orders.id, id)).get()!;
      expect(order.totalCents).toBe(productRow(p1).priceCents);
    });

    it("clamps quantities to 1..99 and merges duplicates", () => {
      const { id } = place([
        { productId: p1, quantity: 0 },
        { productId: p2, quantity: 150 },
        { productId: p3, quantity: 2 },
        { productId: p3, quantity: 3 },
      ]);
      const items = db.select().from(orderItems).where(eq(orderItems.orderId, id)).all();
      expect(items.map((i) => [i.productId, i.quantity])).toEqual([
        [p1, 1],
        [p2, 99],
        [p3, 5],
      ]);
    });

    it("rejects an unknown product and writes nothing", () => {
      const cart = [
        { productId: p1, quantity: 1 },
        { productId: 9999, quantity: 1 },
      ];
      expect(() => place(cart)).toThrow(UnknownProductError);
      expect(orderCount()).toBe(0);
      expect(itemCount()).toBe(0);
    });

    it("rejects an inactive product and writes nothing", () => {
      db.update(products).set({ active: false }).where(eq(products.id, p1)).run();
      expect(() => place([{ productId: p1, quantity: 1 }])).toThrow(UnknownProductError);
      expect(orderCount()).toBe(0);
      expect(itemCount()).toBe(0);
    });

    it("rejects an empty cart and writes nothing", () => {
      expect(() => place([])).toThrow(EmptyCartError);
      expect(orderCount()).toBe(0);
    });
  });

  describe("checkoutSchema", () => {
    const valid = {
      customerName: "  Ada  ",
      customerAddress: " Main Street 1 ",
      customerEmail: "  Ada@Example.COM ",
      cart: JSON.stringify([{ productId: 1, quantity: 150, priceCents: 1 }]),
    };

    it("trims, lowercases the email and parses the cart", () => {
      expect(checkoutSchema.parse(valid)).toEqual({
        customerName: "Ada",
        customerAddress: "Main Street 1",
        customerEmail: "ada@example.com",
        cart: [{ productId: 1, quantity: 99 }],
      });
    });

    it.each([
      ["bad email", { customerEmail: "not-an-email" }],
      ["blank name", { customerName: "   " }],
      ["too long name", { customerName: "a".repeat(101) }],
      ["too long address", { customerAddress: "a".repeat(301) }],
    ])("rejects %s", (_label, override) => {
      expect(checkoutSchema.safeParse({ ...valid, ...override }).success).toBe(false);
    });

    it("turns an unparsable cart into an empty cart", () => {
      expect(checkoutSchema.parse({ ...valid, cart: "not json" }).cart).toEqual([]);
    });
  });

  describe("getOrderForViewer", () => {
    it("returns the order with line totals to its owner", () => {
      const { id } = place([{ productId: p1, quantity: 3 }]);
      const order = getOrderForViewer(db, id, { userId, role: "user" });
      expect(order?.items).toEqual([
        {
          productId: p1,
          productName: productRow(p1).nameDe,
          quantity: 3,
          unitPriceCents: productRow(p1).priceCents,
          lineCents: productRow(p1).priceCents * 3,
        },
      ]);
      expect(order?.totalCents).toBe(productRow(p1).priceCents * 3);
    });

    it("returns null for another user's order", () => {
      const { id } = place([{ productId: p1, quantity: 1 }]);
      expect(getOrderForViewer(db, id, { userId: otherUserId, role: "user" })).toBeNull();
    });

    it("returns another user's order to an admin", () => {
      const { id } = place([{ productId: p1, quantity: 1 }]);
      const adminId = insertUser("root", "admin");
      expect(getOrderForViewer(db, id, { userId: adminId, role: "admin" })?.id).toBe(id);
    });

    it("returns null for a missing order", () => {
      expect(getOrderForViewer(db, 4242, { userId, role: "admin" })).toBeNull();
    });

    it("keeps the snapshot after the product changes", () => {
      const { id } = place([{ productId: p1, quantity: 1 }]);
      const before = productRow(p1);
      db.update(products)
        .set({ nameDe: "Renamed", priceCents: before.priceCents + 500 })
        .where(eq(products.id, p1))
        .run();
      const item = getOrderForViewer(db, id, { userId, role: "user" })?.items[0];
      expect(item?.productName).toBe(before.nameDe);
      expect(item?.unitPriceCents).toBe(before.priceCents);
    });
  });

  describe("listOrdersForUser", () => {
    it("lists only own orders, newest first, with the item count", () => {
      const older = place([{ productId: p1, quantity: 2 }], userId, "de", NOW).id;
      const newer = place(
        [
          { productId: p1, quantity: 1 },
          { productId: p2, quantity: 1 },
        ],
        userId,
        "de",
        NOW + 1000,
      ).id;
      place([{ productId: p1, quantity: 1 }], otherUserId);

      const list = listOrdersForUser(db, userId);
      expect(list.map((o) => o.id)).toEqual([newer, older]);
      expect(list.map((o) => o.itemCount)).toEqual([2, 2]);
      expect(list[1]).toMatchObject({ status: "new", createdAt: NOW });
    });

    it("returns an empty list for a user without orders", () => {
      expect(listOrdersForUser(db, userId)).toEqual([]);
    });
  });
});
