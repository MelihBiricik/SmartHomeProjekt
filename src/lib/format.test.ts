import { describe, expect, it } from "vitest";
import { formatPrice, formatNumber, formatDateTime } from "./format";

describe("formatPrice", () => {
  it("formats amounts in German euro notation", () => {
    expect(formatPrice(123450, "de")).toBe("1.234,50 €");
  });

  it("formats amounts in English euro notation", () => {
    expect(formatPrice(123450, "en")).toBe("€1,234.50");
  });
});

describe("formatNumber", () => {
  it("formats numbers in German with 1 decimal place", () => {
    expect(formatNumber(21.55, "de")).toBe("21,6");
  });

  it("formats numbers in English with 1 decimal place", () => {
    expect(formatNumber(21.55, "en")).toBe("21.6");
  });

  it("formats numbers with 1 decimal place in German", () => {
    expect(formatNumber(21.5, "de")).toBe("21,5");
  });

  it("formats numbers with 1 decimal place in English", () => {
    expect(formatNumber(21.5, "en")).toBe("21.5");
  });

  it("formats integers in German with 0 decimal places", () => {
    expect(formatNumber(3, "de", 0)).toBe("3");
  });

  it("formats integers in English with 0 decimal places", () => {
    expect(formatNumber(3, "en", 0)).toBe("3");
  });

  it("formats numbers with 2 decimal places in German", () => {
    expect(formatNumber(21.55, "de", 2)).toBe("21,55");
  });

  it("formats numbers with 2 decimal places in English", () => {
    expect(formatNumber(21.55, "en", 2)).toBe("21.55");
  });
});

describe("formatDateTime", () => {
  it("formats winter date in German (UTC+1)", () => {
    const result = formatDateTime(Date.UTC(2026, 11, 3, 13, 5), "de");
    expect(result).toBe("03.12.2026, 14:05");
  });

  it("formats winter date in English (UTC+1)", () => {
    const result = formatDateTime(Date.UTC(2026, 11, 3, 13, 5), "en");
    // Replace narrow no-break space with regular space for comparison
    expect(result.replace(/\u202F/g, " ")).toBe("12/03/2026, 2:05 PM");
  });

  it("formats summer date in German (UTC+2)", () => {
    const result = formatDateTime(Date.UTC(2026, 6, 1, 12, 0), "de");
    expect(result).toBe("01.07.2026, 14:00");
  });

  it("formats summer date in English (UTC+2)", () => {
    const result = formatDateTime(Date.UTC(2026, 6, 1, 12, 0), "en");
    // Replace narrow no-break space with regular space for comparison
    expect(result.replace(/\u202F/g, " ")).toBe("07/01/2026, 2:00 PM");
  });

  it("formats midnight date in German", () => {
    const result = formatDateTime(Date.UTC(2026, 11, 3, 0, 0), "de");
    expect(result).toBe("03.12.2026, 01:00");
  });

  it("formats midnight date in English", () => {
    const result = formatDateTime(Date.UTC(2026, 11, 3, 0, 0), "en");
    expect(result.replace(/\u202F/g, " ")).toBe("12/03/2026, 1:00 AM");
  });
});
