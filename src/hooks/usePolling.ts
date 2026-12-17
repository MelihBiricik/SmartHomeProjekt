"use client";

import { useEffect } from "react";

/**
 * Runs a callback immediately and then at regular intervals.
 * Callers should pass a memoized (useCallback) callback; a new callback identity restarts the polling and triggers an immediate run.
 * @param callback - The function to run
 * @param intervalMs - The interval in milliseconds
 */
export function usePolling(callback: () => void, intervalMs: number): void {
  useEffect(() => {
    // Run immediately
    callback();

    // Set up the interval
    const intervalId = setInterval(callback, intervalMs);

    // Clean up on unmount
    return () => clearInterval(intervalId);
  }, [callback, intervalMs]);
}
