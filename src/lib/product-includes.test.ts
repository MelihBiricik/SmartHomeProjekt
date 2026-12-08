import { describe, expect, it, vi } from "vitest";
import { parseIncludes } from "./product-includes";

describe("parseIncludes", () => {
  it("valid JSON array returns the strings", () => {
    const input = '["item1", "item2", "item3"]';
    const result = parseIncludes(input);
    expect(result).toEqual(["item1", "item2", "item3"]);
  });

  it("[] returns []", () => {
    const input = "[]";
    const result = parseIncludes(input);
    expect(result).toEqual([]);
  });

  it('invalid JSON "not json" returns [] and console.error was called', () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const input = "not json";
    const result = parseIncludes(input);
    expect(result).toEqual([]);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it("non-array '{\"a\":1}' returns []", () => {
    const input = '{"a":1}';
    const result = parseIncludes(input);
    expect(result).toEqual([]);
  });

  it("array with empty string '[\"\"]' returns []", () => {
    const input = '[""]';
    const result = parseIncludes(input);
    expect(result).toEqual([]);
  });

  it("array of 11 strings returns []", () => {
    const strings = Array(11).fill("string");
    const input = JSON.stringify(strings);
    const result = parseIncludes(input);
    expect(result).toEqual([]);
  });

  it("array with a number '[1]' returns []", () => {
    const input = "[1]";
    const result = parseIncludes(input);
    expect(result).toEqual([]);
  });
});
