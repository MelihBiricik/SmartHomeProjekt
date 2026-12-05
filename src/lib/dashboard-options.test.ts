import { describe, expect, it } from "vitest";
import {
  HOUR_OPTIONS,
  DEFAULT_HOURS_OPTION,
  isHourOption,
  METRICS,
  METRIC_UNITS,
  METRIC_DIGITS,
  REFRESH_MS,
} from "./dashboard-options";

describe("dashboard-options", () => {
  describe("HOUR_OPTIONS", () => {
    it("equals [6, 24, 168, 720]", () => {
      expect(HOUR_OPTIONS).toEqual([6, 24, 168, 720]);
    });
  });

  describe("DEFAULT_HOURS_OPTION", () => {
    it("is in HOUR_OPTIONS", () => {
      expect(HOUR_OPTIONS).toContain(DEFAULT_HOURS_OPTION);
    });
  });

  describe("isHourOption", () => {
    it("is true for 24", () => {
      expect(isHourOption(24)).toBe(true);
    });

    it("is false for 5", () => {
      expect(isHourOption(5)).toBe(false);
    });

    it("is false for 0", () => {
      expect(isHourOption(0)).toBe(false);
    });
  });

  describe("METRICS", () => {
    it("every METRIC has a unit and digits entry", () => {
      for (const metric of METRICS) {
        expect(METRIC_UNITS[metric]).toBeDefined();
        expect(METRIC_DIGITS[metric]).toBeDefined();
      }
    });
  });

  describe("REFRESH_MS", () => {
    it("is 30000", () => {
      expect(REFRESH_MS).toBe(30000);
    });
  });
});
