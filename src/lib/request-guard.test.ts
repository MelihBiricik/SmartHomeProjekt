import { describe, it, expect } from "vitest";
import { createRequestGuard } from "./request-guard";

describe("createRequestGuard", () => {
  it("returns a function that is true for a fresh begin()", () => {
    const guard = createRequestGuard();
    const isCurrent = guard.begin();
    expect(isCurrent()).toBe(true);
  });

  it("an older begin() becomes outdated after a newer begin()", () => {
    const guard = createRequestGuard();
    const oldIsCurrent = guard.begin();
    const newIsCurrent = guard.begin();
    expect(oldIsCurrent()).toBe(false);
    expect(newIsCurrent()).toBe(true);
  });

  it("invalidate() outdates all outstanding", () => {
    const guard = createRequestGuard();
    const isCurrent1 = guard.begin();
    const isCurrent2 = guard.begin();
    guard.invalidate();
    expect(isCurrent1()).toBe(false);
    expect(isCurrent2()).toBe(false);
  });

  it("begin() after invalidate() is current again", () => {
    const guard = createRequestGuard();
    const isCurrent = guard.begin();
    guard.invalidate();
    const newIsCurrent = guard.begin();
    expect(isCurrent()).toBe(false);
    expect(newIsCurrent()).toBe(true);
  });
});
