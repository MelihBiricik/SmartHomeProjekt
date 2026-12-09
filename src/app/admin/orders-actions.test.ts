import { beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/auth";
import { createDb, type Db } from "@/db/client";
import { orders, type Order } from "@/db/schema";
import { changeOrderStatusAction } from "./actions";
import { eq } from "drizzle-orm";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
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

function form(entries: Record<string, string>): FormData {
  const formData = new FormData();
  for (const [key, value] of Object.entries(entries)) {
    formData.append(key, value);
  }
  return formData;
}

function asAdmin(): void {
  vi.mocked(auth).mockResolvedValue({ user: { id: "1", role: "admin" } } as never);
}

const LIST = "/admin/orders";
let db: Db;

beforeEach(() => {
  db = createDb(":memory:");
  holder.db = db;
  vi.mocked(auth).mockReset();
});

function insertOrder(status: Order["status"]): string {
  const row = db
    .insert(orders)
    .values({
      customerName: "Ada",
      customerEmail: "a@b.de",
      status,
      totalCents: 100,
      createdAt: 1_700_000_000_000,
    })
    .returning()
    .get();
  return String(row.id);
}

function statusOf(id: string): string | undefined {
  return db
    .select()
    .from(orders)
    .where(eq(orders.id, Number(id)))
    .get()?.status;
}

describe("changeOrderStatusAction", () => {
  it.each([
    ["no session", null],
    ["a non-admin session", { user: { id: "2", role: "user" } }],
  ])("rejects %s and leaves the order unchanged", async (_name, session) => {
    vi.mocked(auth).mockResolvedValue(session as never);
    const orderId = insertOrder("new");
    await expect(changeOrderStatusAction(form({ orderId, status: "shipped" }))).rejects.toThrow(
      "REDIRECT:/login",
    );
    expect(statusOf(orderId)).toBe("new");
  });

  it("changes the status and keeps filter and page in the redirect", async () => {
    asAdmin();
    const orderId = insertOrder("new");
    await expect(
      changeOrderStatusAction(form({ orderId, status: "shipped", filter: "new", page: "2" })),
    ).rejects.toThrow(`REDIRECT:${LIST}?status=new&page=2&updated=${orderId}`);
    expect(statusOf(orderId)).toBe("shipped");
  });

  it.each([
    { orderId: "abc", status: "shipped" },
    { orderId: "0", status: "shipped" },
    { orderId: "1", status: "bogus" },
  ])("rejects invalid input %j", async (input) => {
    asAdmin();
    const orderId = insertOrder("new");
    await expect(changeOrderStatusAction(form(input))).rejects.toThrow(
      `REDIRECT:${LIST}?error=invalid`,
    );
    expect(statusOf(orderId)).toBe("new");
  });

  it("reports an unknown order", async () => {
    asAdmin();
    await expect(
      changeOrderStatusAction(form({ orderId: "9999", status: "shipped" })),
    ).rejects.toThrow(`REDIRECT:${LIST}?error=notFound`);
  });

  it("reports a forbidden transition and keeps the status", async () => {
    asAdmin();
    const orderId = insertOrder("shipped");
    await expect(changeOrderStatusAction(form({ orderId, status: "new" }))).rejects.toThrow(
      `REDIRECT:${LIST}?error=transition`,
    );
    expect(statusOf(orderId)).toBe("shipped");
  });

  it("falls back to the default filter and page for junk values", async () => {
    asAdmin();
    const orderId = insertOrder("new");
    await expect(
      changeOrderStatusAction(form({ orderId, status: "shipped", filter: "x", page: "-1" })),
    ).rejects.toThrow(`REDIRECT:${LIST}?updated=${orderId}`);
  });
});
