import { beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { createDb, type Db } from "@/db/client";
import { seedDatabase } from "@/db/seed";
import { products } from "@/db/schema";
import { listProducts } from "./products";

describe("listProducts", () => {
  let db: Db;

  beforeEach(() => {
    db = createDb(":memory:");
    seedDatabase(db);
  });

  it("returns the 5 seeded products in German ordered by id", () => {
    const result = listProducts(db, "de");
    const rows = db.select().from(products).all();

    expect(result).toHaveLength(5);
    expect(result.map((p) => p.id)).toEqual(rows.map((r) => r.id).sort((a, b) => a - b));
    for (const product of result) {
      const row = rows.find((r) => r.id === product.id);
      expect(product.name).toBe(row?.nameDe);
      expect(product.description).toBe(row?.descriptionDe);
      expect(product.tag).toBe(row?.tagDe);
      expect(product.tag).not.toBe("");
      expect(product.includes).toEqual(JSON.parse(row?.includesDe ?? "[]"));
      expect(product.includes.length).toBeGreaterThan(0);
      expect(Number.isInteger(product.priceCents)).toBe(true);
      expect(product.priceCents).toBeGreaterThan(0);
    }
  });

  it("returns the English columns for locale en", () => {
    const result = listProducts(db, "en");
    const rows = db.select().from(products).all();

    for (const product of result) {
      const row = rows.find((r) => r.id === product.id);
      expect(product.name).toBe(row?.nameEn);
      expect(product.description).toBe(row?.descriptionEn);
      expect(product.tag).toBe(row?.tagEn);
      expect(product.includes).toEqual(JSON.parse(row?.includesEn ?? "[]"));
    }
    expect(
      result.some((p, i) => p.includes.join() !== listProducts(db, "de")[i]?.includes.join()),
    ).toBe(true);
  });

  it("excludes inactive products", () => {
    db.update(products).set({ active: false }).where(eq(products.id, 1)).run();
    const result = listProducts(db, "de");

    expect(result).toHaveLength(4);
    expect(result.find((p) => p.id === 1)).toBeUndefined();
  });

  it("returns an empty includes list for corrupt stored JSON", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    db.update(products).set({ includesDe: "not json" }).where(eq(products.id, 1)).run();

    const first = listProducts(db, "de").find((p) => p.id === 1);

    expect(first?.includes).toEqual([]);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("returns an empty list for an empty database", () => {
    expect(listProducts(createDb(":memory:"), "de")).toEqual([]);
  });
});
