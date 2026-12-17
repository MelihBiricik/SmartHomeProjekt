import { getEnv } from "@/lib/env";
import { startSimulator } from "@/lib/simulator";
import { getDb } from "@/db/client";

export async function startNodeInstrumentation(): Promise<void> {
  // the simulator re-reads the data-source setting every round so switching needs no restart
  if (getEnv().NEXT_PHASE === "phase-production-build") {
    return;
  }

  await startSimulator({
    getDb,
    setTimer: (callback, delayMs) => setTimeout(callback, delayMs).unref(),
  });
}
