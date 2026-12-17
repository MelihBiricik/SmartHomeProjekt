import { getDb } from "../src/db/client";
import { seedDatabase } from "../src/db/seed";

seedDatabase(getDb());
console.warn("Seed finished.");
