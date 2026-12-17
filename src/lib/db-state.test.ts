import { describe, it, expect } from "vitest";
import { deriveDbState } from "./db-state";
import { ApiRequestError } from "./fetch-json";

describe("deriveDbState", () => {
  it("returns loading state when both status and error are null", () => {
    const result = deriveDbState(null, null);
    expect(result).toEqual({ dbState: "loading", errorCode: null });
  });

  it("returns ok state when status is ok and error is null", () => {
    const result = deriveDbState({ db: "ok" }, null);
    expect(result).toEqual({ dbState: "ok", errorCode: null });
  });

  it("returns offline state when status is offline and error is null", () => {
    const result = deriveDbState({ db: "offline" }, null);
    expect(result).toEqual({ dbState: "offline", errorCode: null });
  });

  it("returns error state with specific code when error is ApiRequestError", () => {
    const error = new ApiRequestError(400, "invalid_input");
    const result = deriveDbState(null, error);
    expect(result).toEqual({ dbState: "error", errorCode: "invalid_input" });
  });

  it("returns error state with unknown code when error is generic Error", () => {
    const error = new Error("x");
    const result = deriveDbState(null, error);
    expect(result).toEqual({ dbState: "error", errorCode: "unknown" });
  });

  it("returns error state when error exists even if status is ok", () => {
    const error = new ApiRequestError(0, "network");
    const result = deriveDbState({ db: "ok" }, error);
    expect(result).toEqual({ dbState: "error", errorCode: "network" });
  });
});
