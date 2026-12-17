import { z } from "zod";

const envSchema = z.object({
  DATABASE_PATH: z.string().min(1).default("./data/smarthome.db"),
  AUTH_SECRET: z.preprocess((val) => (val === "" ? undefined : val), z.string().min(32).optional()),
  INGEST_API_KEY: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z.string().min(16).optional(),
  ),
  NODE_ENV: z.enum(["development", "production", "test"]).default("production"),
  NEXT_PHASE: z.preprocess((val) => (val === "" ? undefined : val), z.string().optional()),
  TRUST_PROXY: z.preprocess((v) => v === "true" || v === "1", z.boolean()),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function parseEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const issues = result.error.issues.map((issue) => issue.path.join("."));
    const uniqueIssues = Array.from(new Set(issues));
    throw new Error("Invalid environment: " + uniqueIssues.join(", "));
  }

  return result.data;
}

export function getEnv(): Env {
  if (cachedEnv === null) {
    cachedEnv = parseEnv();
  }
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}

export function requireAuthSecret(): string {
  const authSecret = getEnv().AUTH_SECRET;
  if (authSecret === undefined) {
    throw new Error("AUTH_SECRET is not set");
  }
  return authSecret;
}

export function isDevelopment(): boolean {
  return getEnv().NODE_ENV === "development";
}
