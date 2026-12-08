import { describe, it, expect } from "vitest";
import { DEFAULT_PROFILE, type ReadingProfile } from "@/db/seed-data";
import { simulateValues, round2 } from "./reading-model";

// Fixed time so the daily cycle term is the same on every run.
const FIXED_TS = Date.UTC(2026, 0, 15, 12, 0, 0);
// round2 may move a value by up to half a hundredth, plus float error.
const ROUNDING = 0.005 + 1e-9;

describe("reading-model", () => {
  describe("simulateValues", () => {
    it("with random=0.5 stays within 2.5 of default temperature baseline (noise zero)", () => {
      const result = simulateValues(FIXED_TS, () => 0.5);

      // With random=0.5, the noise term (random() - 0.5) is 0.
      // The max deviation is the daily cycle swing: TEMPERATURE_SWING (2.5).
      const deviation = Math.abs(result.temperature - DEFAULT_PROFILE.temperature);
      expect(deviation).toBeLessThanOrEqual(2.5 + ROUNDING);
    });

    it("with random=0 stays within default profile +-(swing+noise) per metric", () => {
      const result = simulateValues(FIXED_TS, () => 0);

      // Temperature: swing (2.5) + noise (0.8 * 0.5) = 2.9
      expect(Math.abs(result.temperature - DEFAULT_PROFILE.temperature)).toBeLessThanOrEqual(
        2.9 + ROUNDING,
      );

      // Humidity: swing (5) + noise (4 * 0.5) = 7
      expect(Math.abs(result.humidity - DEFAULT_PROFILE.humidity)).toBeLessThanOrEqual(
        7 + ROUNDING,
      );

      // Pressure: swing (6) + noise (1.5 * 0.5) = 6.75
      expect(Math.abs(result.pressure - DEFAULT_PROFILE.pressure)).toBeLessThanOrEqual(
        6.75 + ROUNDING,
      );
    });

    it("with random=0.99 stays within default profile +-(swing+noise) per metric", () => {
      const result = simulateValues(FIXED_TS, () => 0.99);

      // Temperature: swing (2.5) + noise (0.8 * 0.49) = 2.892
      expect(Math.abs(result.temperature - DEFAULT_PROFILE.temperature)).toBeLessThanOrEqual(
        2.892 + ROUNDING,
      );

      // Humidity: swing (5) + noise (4 * 0.49) = 6.96
      expect(Math.abs(result.humidity - DEFAULT_PROFILE.humidity)).toBeLessThanOrEqual(
        6.96 + ROUNDING,
      );

      // Pressure: swing (6) + noise (1.5 * 0.49) = 6.735
      expect(Math.abs(result.pressure - DEFAULT_PROFILE.pressure)).toBeLessThanOrEqual(
        6.735 + ROUNDING,
      );
    });

    it("results have at most 2 decimals (round2 idempotent)", () => {
      const result = simulateValues(FIXED_TS);

      // Check that values are numbers
      expect(typeof result.temperature).toBe("number");
      expect(typeof result.humidity).toBe("number");
      expect(typeof result.pressure).toBe("number");

      // Check that they have at most 2 decimal places
      const hasMaxTwoDecimals = (val: number) => {
        const str = val.toString();
        const match = str.match(/^-?\d+(\.\d{1,2})?$/);
        return match !== null;
      };

      expect(hasMaxTwoDecimals(result.temperature)).toBe(true);
      expect(hasMaxTwoDecimals(result.humidity)).toBe(true);
      expect(hasMaxTwoDecimals(result.pressure)).toBe(true);

      // Check idempotency: round2(round2(x)) === round2(x)
      expect(round2(round2(result.temperature))).toBe(result.temperature);
      expect(round2(round2(result.humidity))).toBe(result.humidity);
      expect(round2(round2(result.pressure))).toBe(result.pressure);
    });

    it("default random returns finite numbers", () => {
      const result = simulateValues(FIXED_TS);

      expect(isFinite(result.temperature)).toBe(true);
      expect(isFinite(result.humidity)).toBe(true);
      expect(isFinite(result.pressure)).toBe(true);
    });

    it("a custom profile shifts values by its difference", () => {
      const customProfile: ReadingProfile = {
        temperature: 20,
        humidity: 50,
        pressure: 1013,
      };

      const defaultResult = simulateValues(FIXED_TS, () => 0.5, DEFAULT_PROFILE);
      const customResult = simulateValues(FIXED_TS, () => 0.5, customProfile);

      // Calculate the difference between custom and default profiles
      const diff = {
        temperature: customProfile.temperature - DEFAULT_PROFILE.temperature,
        humidity: customProfile.humidity - DEFAULT_PROFILE.humidity,
        pressure: customProfile.pressure - DEFAULT_PROFILE.pressure,
      };

      // The result with the custom profile should be the default result + the diff
      expect(customResult.temperature).toBeCloseTo(defaultResult.temperature + diff.temperature);
      expect(customResult.humidity).toBeCloseTo(defaultResult.humidity + diff.humidity);
      expect(customResult.pressure).toBeCloseTo(defaultResult.pressure + diff.pressure);
    });
  });

  describe("round2", () => {
    it("rounds to 2 decimal places", () => {
      expect(round2(1.234)).toBe(1.23);
      expect(round2(1.235)).toBe(1.24);
      expect(round2(1.239)).toBe(1.24);
      expect(round2(1.2)).toBe(1.2);
      expect(round2(1)).toBe(1);
    });

    it("is idempotent", () => {
      expect(round2(round2(1.234567))).toBe(round2(1.234567));
    });
  });
});
