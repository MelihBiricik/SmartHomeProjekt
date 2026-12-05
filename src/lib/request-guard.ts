/**
 * Creates a guard to track the validity of request lifecycles.
 * Useful for preventing stale updates after component unmounts.
 */
export function createRequestGuard() {
  let counter = 0;

  return {
    /**
     * Starts a new request context.
     * Increments the internal counter and returns a function that checks
     * if the request context is still valid.
     */
    begin(): () => boolean {
      const currentCounter = ++counter;
      return () => currentCounter === counter;
    },

    /**
     * Invalidates all outstanding request contexts.
     * Increments the internal counter, causing all previously returned
     * `isCurrent` functions to return false.
     */
    invalidate(): void {
      ++counter;
    },
  };
}
