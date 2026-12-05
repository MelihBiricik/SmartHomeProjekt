import { describe, it, expect, vi, afterEach } from "vitest";
import { fetchJson, ApiRequestError } from "./fetch-json";

async function catchError(promise: Promise<unknown>): Promise<ApiRequestError> {
  try {
    await promise;
  } catch (error) {
    return error as ApiRequestError;
  }
  throw new Error("expected the promise to reject");
}

describe("fetchJson", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns parsed JSON when res.ok", async () => {
    const mockData = { id: 1, name: "Test" };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(mockData), { status: 200 })),
    );

    const result = await fetchJson<{ id: number; name: string }>("http://example.com/api");

    expect(result).toEqual(mockData);
    expect(fetch).toHaveBeenCalledWith("http://example.com/api", { cache: "no-store" });
  });

  it("throws ApiRequestError for 400 with code", async () => {
    const mockErrorBody = { code: "invalid_input", message: "Bad request" };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(mockErrorBody), { status: 400 })),
    );

    const error = await catchError(fetchJson("http://example.com/api"));
    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error.status).toBe(400);
    expect(error.code).toBe("invalid_input");
  });

  it("throws ApiRequestError with code 'unknown' for 500 non-JSON body", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(new Response("Not JSON", { status: 500 })),
    );

    const error = await catchError(fetchJson("http://example.com/api"));
    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error.status).toBe(500);
    expect(error.code).toBe("unknown");
  });

  it("throws ApiRequestError with status 0 and code 'network' on network error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new Error("Network error")));

    const error = await catchError(fetchJson("http://example.com/api"));
    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error.status).toBe(0);
    expect(error.code).toBe("network");
  });

  it("ApiRequestError instanceof Error", () => {
    const error = new ApiRequestError(404, "not_found");
    expect(error).toBeInstanceOf(Error);
  });
});
