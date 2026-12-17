import { useCallback, useEffect, useState } from "react";
import { createRequestGuard } from "@/lib/request-guard";
import { usePolling } from "./usePolling";

/**
 * Polls a fetcher function at regular intervals and returns the latest data or error.
 * @param fetcher - The function to fetch data
 * @param intervalMs - The polling interval in milliseconds
 */
export function usePolledData<T>(
  fetcher: () => Promise<T>,
  intervalMs: number,
): { data: T | null; error: unknown } {
  const [state, setState] = useState<{ data: T | null; error: unknown }>({
    data: null,
    error: null,
  });

  const [guard] = useState(createRequestGuard);

  const run = useCallback(async () => {
    const isCurrent = guard.begin();
    try {
      const data = await fetcher();
      if (isCurrent()) {
        setState({ data, error: null });
      }
    } catch (error) {
      if (isCurrent()) {
        setState((prev) => ({ data: prev.data, error }));
      }
    }
  }, [fetcher, guard]);

  const runWrapper = useCallback(() => {
    void run();
  }, [run]);

  useEffect(() => {
    return () => {
      guard.invalidate();
    };
  }, [guard]);

  usePolling(runWrapper, intervalMs);

  return state;
}
