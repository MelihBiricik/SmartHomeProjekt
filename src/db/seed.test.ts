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
});
