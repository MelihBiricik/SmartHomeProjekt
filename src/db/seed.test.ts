import { describe, expect, it } from "vitest";
import { createDb } from "./client";
import { seedDatabase } from "./seed";
import { eq } from "drizzle-orm";
import { rooms, sensors, readings, products } from "./schema";

const now = Date.UTC(2026, 0, 15, 12, 0, 0);

describe("seedDatabase", () => {
  it("creates 5 rooms, 3 sensors, 5 products and 2019 readings on first run", () => {
    const db = createDb(":memory:");
    seedDatabase(db, now);

    const roomCount = db.select().from(rooms).all().length;
    const sensorCount = db.select().from(sensors).all().length;
    const productCount = db.select().from(products).all().length;
    const readingCount = db.select().from(readings).all().length;

    expect(roomCount).toBe(5);
    expect(sensorCount).toBe(3);
    expect(productCount).toBe(5);
    expect(readingCount).toBe(3 * 673);

    const readingsList = db.select().from(readings).all();
    const minTs = Math.min(...readingsList.map((r) => r.ts));
    const maxTs = Math.max(...readingsList.map((r) => r.ts));

    expect(minTs).toBeGreaterThanOrEqual(now - 7 * 86400000);
    expect(maxTs).toBeLessThanOrEqual(now);

    readingsList.forEach((reading) => {
      expect(reading.ts).toBeGreaterThanOrEqual(now - 7 * 86400000);
      expect(reading.ts).toBeLessThanOrEqual(now);
    });
  });

  it("does not change counts on second run", () => {
    const db = createDb(":memory:");
    seedDatabase(db, now);
    seedDatabase(db, now);

    const roomCount = db.select().from(rooms).all().length;
    const sensorCount = db.select().from(sensors).all().length;
    const productCount = db.select().from(products).all().length;
    const readingCount = db.select().from(readings).all().length;

    expect(roomCount).toBe(5);
    expect(sensorCount).toBe(3);
    expect(productCount).toBe(5);
    expect(readingCount).toBe(3 * 673);
  });

  it("rooms 'Wohnzimmer' and 'Schlafzimmer' have no sensors, others have exactly one each", () => {
    const db = createDb(":memory:");
    seedDatabase(db, now);

    const roomsList = db.select().from(rooms).all();
    const roomMap = new Map(roomsList.map((r) => [r.name, r.id]));

    const getRoomSensors = (roomName: string) => {
      const roomId = roomMap.get(roomName);
      if (!roomId) return [];
      return db.select().from(sensors).where(eq(sensors.roomId, roomId)).all();
    };

    expect(getRoomSensors("Wohnzimmer").length).toBe(0);
    expect(getRoomSensors("Schlafzimmer").length).toBe(0);
    expect(getRoomSensors("Bad").length).toBe(1);
    expect(getRoomSensors("Küche").length).toBe(1);
    expect(getRoomSensors("Kinderzimmer").length).toBe(1);
  });

  it("product prices and descriptions are correct", () => {
    const db = createDb(":memory:");
    seedDatabase(db, now);

    const seeded = db.select().from(products).all();

    const server = seeded.find((p) => p.slug === "server");
    const sensor = seeded.find((p) => p.slug === "sensor");
    const sensorAkku = seeded.find((p) => p.slug === "sensor-akku");
    const web = seeded.find((p) => p.slug === "web");
    const komplett = seeded.find((p) => p.slug === "komplett");

    expect(server?.priceCents).toBe(4999);
    expect(sensor?.priceCents).toBe(3490);
    expect(sensorAkku?.priceCents).toBe(4490);
    expect(web?.priceCents).toBe(2999);
    expect(komplett?.priceCents).toBe(12900);

    seeded.forEach((product) => {
      expect(product.nameDe).toBeTruthy();
      expect(product.nameEn).toBeTruthy();
      expect(product.descriptionDe).toBeTruthy();
      expect(product.descriptionEn).toBeTruthy();
    });
  });

  it("no product description claims to send commands to devices", () => {
    const db = createDb(":memory:");
    seedDatabase(db, now);
    for (const product of db.select().from(products).all()) {
      expect(product.descriptionDe).not.toMatch(/befehle/i);
      expect(product.descriptionEn).not.toMatch(/commands/i);
    }
  });
  it("seeds tags and includes in de and en for all 5 products", () => {
    const db = createDb(":memory:");
    seedDatabase(db, now);
    const rows = db.select().from(products).all();
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      expect(row.tagDe).not.toBe("");
      expect(row.tagEn).not.toBe("");
      const includesDe = JSON.parse(row.includesDe) as string[];
      const includesEn = JSON.parse(row.includesEn) as string[];
      expect(includesDe).toHaveLength(4);
      expect(includesEn).toHaveLength(4);
      expect(includesDe.every((s) => s !== "")).toBe(true);
      expect(includesEn.every((s) => s !== "")).toBe(true);
    }
    expect(rows.find((r) => r.slug === "komplett")?.tagDe).toBe("Bundle · Sparpreis");
  });

  it("updates tag and includes of an already seeded DB without touching other fields", () => {
    const db = createDb(":memory:");
    seedDatabase(db, now);
    db.update(products)
      .set({ tagDe: "", tagEn: "", includesDe: "[]", includesEn: "[]", nameDe: "Custom" })
      .where(eq(products.slug, "server"))
      .run();
    seedDatabase(db, now);
    const server = db.select().from(products).where(eq(products.slug, "server")).get();
    expect(server?.tagDe).toBe("Software · Download");
    expect(JSON.parse(server?.includesDe ?? "[]")).toHaveLength(4);
    expect(server?.nameDe).toBe("Custom");
  });

  it("second run changes nothing", () => {
    const db = createDb(":memory:");
    seedDatabase(db, now);
    const before = db.select().from(products).orderBy(products.id).all();
    seedDatabase(db, now);
    const after = db.select().from(products).orderBy(products.id).all();
    expect(after).toEqual(before);
    expect(after).toHaveLength(5);
  });
});
