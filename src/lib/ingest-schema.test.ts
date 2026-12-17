import { describe, it, expect } from "vitest";
import { createIngestSchema, TS_MAX_AGE_MS, TS_MAX_FUTURE_MS } from "./ingest-schema";

describe("createIngestSchema", () => {
  const NOW = 1_700_000_000_000;
  const schema = createIngestSchema(NOW);

  it("valid full body", () => {
    const input = {
      sensorId: 1,
      temperature: 21.5,
      humidity: 50,
      pressure: 1013,
      ts: NOW,
    };
    expect(schema.safeParse(input).success).toBe(true);
  });

  it("only one value is valid (each of three)", () => {
    expect(
      schema.safeParse({ sensorId: 1, temperature: 21.5, humidity: 50, pressure: 1013, ts: NOW })
        .success,
    ).toBe(true);
    expect(
      schema.safeParse({ sensorId: 1, temperature: 21.5, humidity: 50, ts: NOW }).success,
    ).toBe(true);
    expect(
      schema.safeParse({ sensorId: 1, temperature: 21.5, pressure: 1013, ts: NOW }).success,
    ).toBe(true);
    expect(schema.safeParse({ sensorId: 1, humidity: 50, pressure: 1013, ts: NOW }).success).toBe(
      true,
    );
  });

  it("nulls plus one value valid", () => {
    expect(
      schema.safeParse({
        sensorId: 1,
        temperature: 21.5,
        humidity: null,
        pressure: null,
        ts: NOW,
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        sensorId: 1,
        temperature: null,
        humidity: 50,
        pressure: null,
        ts: NOW,
      }).success,
    ).toBe(true);
    expect(
      schema.safeParse({
        sensorId: 1,
        temperature: null,
        humidity: null,
        pressure: 1013,
        ts: NOW,
      }).success,
    ).toBe(true);
  });

  it("no values -> invalid", () => {
    expect(schema.safeParse({}).success).toBe(false);
  });

  it("all null -> invalid", () => {
    expect(
      schema.safeParse({
        sensorId: 1,
        temperature: null,
        humidity: null,
        pressure: null,
        ts: NOW,
      }).success,
    ).toBe(false);
  });

  it.each([
    [0, false],
    [-1, false],
    [1.5, false],
    ["1", false],
  ])("sensorId %s is invalid", (sensorId, expected) => {
    const input = { sensorId, temperature: 21.5, humidity: 50, pressure: 1013, ts: NOW };
    expect(schema.safeParse(input).success).toBe(expected);
  });

  it.each([
    [-40.1, false],
    [85.1, false],
    [-40, true],
    [85, true],
  ])("temperature %s is %s", (temperature, expected) => {
    const input = { sensorId: 1, temperature, humidity: 50, pressure: 1013, ts: NOW };
    expect(schema.safeParse(input).success).toBe(expected);
  });

  it.each([
    [-1, false],
    [100.1, false],
    [0, true],
    [100, true],
  ])("humidity %s is %s", (humidity, expected) => {
    const input = { sensorId: 1, temperature: 21.5, humidity, pressure: 1013, ts: NOW };
    expect(schema.safeParse(input).success).toBe(expected);
  });

  it.each([
    [299.9, false],
    [1100.1, false],
    [300, true],
    [1100, true],
  ])("pressure %s is %s", (pressure, expected) => {
    const input = { sensorId: 1, temperature: 21.5, humidity: 50, pressure, ts: NOW };
    expect(schema.safeParse(input).success).toBe(expected);
  });

  it.each([
    [NOW - TS_MAX_AGE_MS - 1, false],
    [NOW - TS_MAX_AGE_MS, true],
    [NOW + TS_MAX_FUTURE_MS, true],
    [NOW + TS_MAX_FUTURE_MS + 1, false],
    [undefined, true],
  ])("ts %s is %s", (ts, expected) => {
    const input = { sensorId: 1, temperature: 21.5, humidity: 50, pressure: 1013, ts };
    expect(schema.safeParse(input).success).toBe(expected);
  });

  it("out-of-range values are NOT clamped", () => {
    const validInput = { sensorId: 1, temperature: 21.5, humidity: 50, pressure: 1013, ts: NOW };
    const result = schema.safeParse(validInput);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(validInput);
    }
  });
});
