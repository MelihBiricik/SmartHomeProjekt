import { createDb } from "../src/db/client";
import { getEnv } from "../src/lib/env";

const path = getEnv().DATABASE_PATH;
createDb(path);
console.warn(`Migrations applied to ${path}`);
