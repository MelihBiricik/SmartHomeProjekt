/**
 * the literal process.env.NEXT_RUNTIME check is required so the bundler removes the Node-only import (better-sqlite3) from the edge bundle; all other env access goes through env.ts.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startNodeInstrumentation } = await import("./instrumentation-node");
    await startNodeInstrumentation();
  }
}
