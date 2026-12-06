import type { ReadingProfile } from "@/db/seed-data";
import { DEFAULT_PROFILE } from "@/db/seed-data";

// Named constants for simulation parameters
const TEMPERATURE_SWING = 2.5;
const TEMPERATURE_NOISE = 0.8;
const HUMIDITY_SWING = 5;
const HUMIDITY_NOISE = 4;
const PRESSURE_SWING = 6;
const PRESSURE_NOISE = 1.5;
const PRESSURE_PERIOD_MS = 8.64e7;
const CYCLE_PHASE_HOURS = 6;

// Type for reading values
export type ReadingValues = {
  temperature: number;
  humidity: number;
  pressure: number;
};

// Helper function to round to 2 decimal places
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

// Simulate environmental readings based on timestamp
export function simulateValues(
  ts: number,
  random: () => number = Math.random,
  profile: ReadingProfile = DEFAULT_PROFILE,
): ReadingValues {
  const date = new Date(ts);
  const hour = date.getHours() + date.getMinutes() / 60;
  const dailyCycle = Math.sin(((hour - CYCLE_PHASE_HOURS) / 24) * 2 * Math.PI);

  const temperature = round2(
    profile.temperature + dailyCycle * TEMPERATURE_SWING + (random() - 0.5) * TEMPERATURE_NOISE,
  );
  const humidity = round2(
    profile.humidity - dailyCycle * HUMIDITY_SWING + (random() - 0.5) * HUMIDITY_NOISE,
  );
  const pressure = round2(
    profile.pressure +
      Math.sin(ts / PRESSURE_PERIOD_MS) * PRESSURE_SWING +
      (random() - 0.5) * PRESSURE_NOISE,
  );

  return { temperature, humidity, pressure };
}
