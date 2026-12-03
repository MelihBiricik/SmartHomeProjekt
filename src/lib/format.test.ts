import { describe, expect, it } from "vitest";
import { formatEuro } from "./format";

describe("formatEuro", () => {
  it("formats amounts in German euro notation", () => {
    expect(formatEuro(1234.5)).toBe("1.234,50 €");
  });
});
