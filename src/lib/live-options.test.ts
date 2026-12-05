import { describe, it, expect } from "vitest";
import {
  WINDOW_OPTIONS,
  DEFAULT_WINDOW,
  isWindowOption,
  LIVE_REFRESH_MS,
  TABLE_ROWS,
} from "./live-options";

describe("./live-options", () => {
  it("WINDOW_OPTIONS equals [5, 15, 60, 360, 1440]", () => {
    expect(WINDOW_OPTIONS).toEqual([5, 15, 60, 360, 1440]);
  });

  it("DEFAULT_WINDOW is contained in WINDOW_OPTIONS", () => {
    expect(WINDOW_OPTIONS).toContain(DEFAULT_WINDOW);
  });

  it("isWindowOption true for 360, false for 30 and 0", () => {
    expect(isWindowOption(360)).toBe(true);
    expect(isWindowOption(30)).toBe(false);
    expect(isWindowOption(0)).toBe(false);
  });

  it("LIVE_REFRESH_MS is 5000", () => {
    expect(LIVE_REFRESH_MS).toBe(5000);
  });

  it("TABLE_ROWS is 20", () => {
    expect(TABLE_ROWS).toBe(20);
  });
});
