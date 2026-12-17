import { z } from "zod";

/**
 * Schema for validating product includes array.
 * Must contain 1-10 non-empty strings.
 */
const includesSchema = z.array(z.string().min(1)).max(10);

/**
 * Parses and validates a JSON string of product includes.
 *
 * @param raw - JSON string to parse
 * @returns Parsed array of includes on success, empty array on failure
 */
export function parseIncludes(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return includesSchema.parse(parsed);
  } catch (error) {
    console.error("Invalid product includes", error);
    return [];
  }
}
