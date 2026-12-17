import { describe, it, expect } from "vitest";
import {
  historyQuerySchema,
  liveQuerySchema,
  statsQuerySchema,
  searchParamsToObject,
} from "./schemas";

describe("schemas", () => {
  describe("historyQuerySchema", () => {
    it("should have defaults for empty object (hours 24, roomId undefined)", () => {
      const result = historyQuerySchema.parse({});
      expect(result).toEqual({ hours: 24, roomId: undefined });
    });

    it("should clamp hours to minimum 1", () => {
      const result = historyQuerySchema.safeParse({ hours: "0" });
      expect(result.success).toBe(true);
      expect(result.data?.hours).toBe(1);
    });

    it("should clamp hours to maximum 720 for history", () => {
      const result = historyQuerySchema.safeParse({ hours: "99999" });
      expect(result.success).toBe(true);
      expect(result.data?.hours).toBe(720);
    });

    it("should clamp negative hours to 1", () => {
      const result = historyQuerySchema.safeParse({ hours: "-5" });
      expect(result.success).toBe(true);
      expect(result.data?.hours).toBe(1);
    });

    it("should fail safeParse for invalid hours values", () => {
      expect(historyQuerySchema.safeParse({ hours: "abc" }).success).toBe(false);
      expect(historyQuerySchema.safeParse({ hours: "12x" }).success).toBe(false);
      expect(historyQuerySchema.safeParse({ hours: "1.5" }).success).toBe(false);
      expect(historyQuerySchema.safeParse({ hours: "" }).success).toBe(false);
    });

    it("should fail safeParse for invalid roomId values", () => {
      expect(historyQuerySchema.safeParse({ roomId: "0" }).success).toBe(false);
      expect(historyQuerySchema.safeParse({ roomId: "-1" }).success).toBe(false);
      expect(historyQuerySchema.safeParse({ roomId: "abc" }).success).toBe(false);
      expect(historyQuerySchema.safeParse({ roomId: "1x" }).success).toBe(false);
    });

    it('should parse roomId "3" as number 3', () => {
      const result = historyQuerySchema.safeParse({ roomId: "3" });
      expect(result.success).toBe(true);
      expect(result.data?.roomId).toBe(3);
    });
  });

  describe("liveQuerySchema", () => {
    it("should have defaults for empty object (minutes 60, limit 1000)", () => {
      const result = liveQuerySchema.parse({});
      expect(result).toEqual({ minutes: 60, limit: 1000 });
    });

    it("should clamp minutes to minimum 5", () => {
      const result = liveQuerySchema.safeParse({ minutes: "1" });
      expect(result.success).toBe(true);
      expect(result.data?.minutes).toBe(5);
    });

    it("should clamp minutes to maximum 1440", () => {
      const result = liveQuerySchema.safeParse({ minutes: "99999" });
      expect(result.success).toBe(true);
      expect(result.data?.minutes).toBe(1440);
    });

    it("should clamp limit to minimum 1", () => {
      const result = liveQuerySchema.safeParse({ limit: "-5" });
      expect(result.success).toBe(true);
      expect(result.data?.limit).toBe(1);
    });

    it("should clamp limit to maximum 10000", () => {
      const result = liveQuerySchema.safeParse({ limit: "99999" });
      expect(result.success).toBe(true);
      expect(result.data?.limit).toBe(10000);
    });
  });

  describe("statsQuerySchema", () => {
    it("should have defaults for empty object (hours 24)", () => {
      const result = statsQuerySchema.parse({});
      expect(result).toEqual({ hours: 24 });
    });

    it("should clamp hours to minimum 1", () => {
      const result = statsQuerySchema.safeParse({ hours: "0" });
      expect(result.success).toBe(true);
      expect(result.data?.hours).toBe(1);
    });

    it("should clamp hours to maximum 2160 for stats", () => {
      const result = statsQuerySchema.safeParse({ hours: "99999" });
      expect(result.success).toBe(true);
      expect(result.data?.hours).toBe(2160);
    });

    it("should clamp negative hours to 1", () => {
      const result = statsQuerySchema.safeParse({ hours: "-5" });
      expect(result.success).toBe(true);
      expect(result.data?.hours).toBe(1);
    });
  });

  describe("searchParamsToObject", () => {
    it("should keep the first value for duplicate keys", () => {
      const result = searchParamsToObject(new URLSearchParams("a=1&a=2"));
      expect(result).toEqual({ a: "1" });
    });
  });
});
