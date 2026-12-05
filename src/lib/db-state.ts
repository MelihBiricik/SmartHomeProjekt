import { ApiRequestError } from "./fetch-json";

export type DbState = "loading" | "ok" | "offline" | "error";

export type StatusResponse = {
  db: "ok" | "offline";
};

/**
 * Derives the current database state from a status response and an optional error.
 * @param status - The status response from the API.
 * @param error - An optional error object.
 * @returns An object containing the derived database state and an error code if applicable.
 */
export function deriveDbState(
  status: StatusResponse | null,
  error: unknown,
): { dbState: DbState; errorCode: string | null } {
  if (error != null) {
    return {
      dbState: "error",
      errorCode: error instanceof ApiRequestError ? error.code : "unknown",
    };
  }

  if (status == null) {
    return { dbState: "loading", errorCode: null };
  }

  if (status.db === "ok") {
    return { dbState: "ok", errorCode: null };
  }

  return { dbState: "offline", errorCode: null };
}
