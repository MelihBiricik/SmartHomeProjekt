import { beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/auth";
import { createDb, type Db } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import { orderItems, orders, products, users } from "@/db/schema";
import { placeOrderAction } from "./actions";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "de" }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error("REDIRECT:" + url);
  },
}));

const holder = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("@/db/client", async (orig) => ({
  ...(await orig<typeof import("@/db/client")>()),
  getDb: () => holder.db,
}));

describe("placeOrderAction", () => {
  let db: Db;
  let userId: number;
  let productId: number;

  function form(overrides: Record<string, string> = {}): FormData {
    const fields = {
      customerName: "Ada",
      customerAddress: "Main Street 1",
      customerEmail: "ada@example.com",
      cart: JSON.stringify([{ productId, quantity: 2 }]),
      ...overrides,
    };
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      data.set(key, value);
    }
    return data;
  }

  const orderCount = () => db.select().from(orders).all().length;

  beforeEach(() => {
    db = createDb(":memory:");
    holder.db = db;
    seedDatabase(db);
    userId = db
      .insert(users)
      .values({ username: "ada", passwordHash: "x", role: "user", createdAt: 0 })
      .returning()
      .get().id;
    productId = db.select().from(products).all()[0]!.id;
    vi.mocked(auth).mockReset();
    vi.mocked(auth).mockResolvedValue({ user: { id: String(userId), role: "user" } } as never);
  });

  it("redirects a guest to login and writes nothing", async () => {
    vi.mocked(auth).mockResolvedValue(null as never);
    await expect(placeOrderAction(null, form())).rejects.toThrow(
      "REDIRECT:/login?redirectTo=/checkout",
    );
    expect(orderCount()).toBe(0);
  });

  it("creates the order for the session user and returns its id", async () => {
    const result = await placeOrderAction(null, form());
    const order = db.select().from(orders).all()[0];
    const items = db.select().from(orderItems).all();

    expect(order?.userId).toBe(userId);
    expect(result).toEqual({ ok: true, orderId: order?.id });
    expect(items).toHaveLength(1);
    expect(items[0]?.quantity).toBe(2);
  });

  it("returns invalid for a bad email and writes nothing", async () => {
    const result = await placeOrderAction(null, form({ customerEmail: "nope" }));
    expect(result).toEqual({ ok: false, error: "invalid" });
    expect(orderCount()).toBe(0);
  });

  it.each(["[]", "xyz"])("returns emptyCart for the cart %s", async (cart) => {
    const result = await placeOrderAction(null, form({ cart }));
    expect(result).toEqual({ ok: false, error: "emptyCart" });
    expect(orderCount()).toBe(0);
  });

  it("returns unknownProduct for an unknown product and writes nothing", async () => {
    const cart = JSON.stringify([{ productId: 9999, quantity: 1 }]);
    const result = await placeOrderAction(null, form({ cart }));
    expect(result).toEqual({ ok: false, error: "unknownProduct" });
    expect(orderCount()).toBe(0);
  });
});
