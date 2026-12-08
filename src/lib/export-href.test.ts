import { describe, it, expect } from "vitest";
import { exportHref } from "./dashboard-options";

describe("exportHref", () => {
  it("should generate URL with roomId, hours, and now", () => {
    const roomId = 3;
    const hours = 24;
    const now = 1_700_000_000_000;

    const result = exportHref(roomId, hours, now);

    expect(result).toBe("/api/readings/export.csv?roomId=3&from=1699913600000&to=1700000000000");
  });

  it("should omit roomId when null", () => {
    const roomId = null;
    const hours = 24;
    const now = 1_700_000_000_000;

    const result = exportHref(roomId, hours, now);

    expect(result).toBe("/api/readings/export.csv?from=1699913600000&to=1700000000000");
  });

  it("should calculate from correctly for hours 168", () => {
    const roomId = 5;
    const hours = 168;
    const now = 1_700_000_000_000;

    const result = exportHref(roomId, hours, now);

    // 168 hours * 3600000 ms/hour = 604800000 ms
    const expectedFrom = now - 604800000;
    expect(result).toBe(`/api/readings/export.csv?roomId=${roomId}&from=${expectedFrom}&to=${now}`);
  });
});
