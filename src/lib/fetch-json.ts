const NETWORK_CODE = "network";
const UNKNOWN_CODE = "unknown";

class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(`Request failed (${status}, ${code})`);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch {
    throw new ApiRequestError(0, NETWORK_CODE);
  }

  if (!res.ok) {
    const code = await readErrorCode(res);
    throw new ApiRequestError(res.status, code);
  }

  return (await res.json()) as T;
}

async function readErrorCode(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "code" in body &&
      typeof body.code === "string"
    ) {
      return body.code;
    }
    return UNKNOWN_CODE;
  } catch {
    return UNKNOWN_CODE;
  }
}

export { ApiRequestError, fetchJson, NETWORK_CODE, UNKNOWN_CODE };
