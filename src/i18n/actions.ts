"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { LOCALES, LOCALE_COOKIE } from "./config";

// Define the schema for validating the locale input
const localeSchema = z.enum(LOCALES);

// Define the constant for one year in seconds
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * Sets the locale cookie based on the provided input.
 * @param input - The locale value to set.
 */
export async function setLocale(input: unknown): Promise<void> {
  // Parse the input to ensure it is a valid locale
  const locale = localeSchema.parse(input);

  // Get the cookies store and set the locale cookie
  (await cookies()).set(LOCALE_COOKIE, locale, {
    maxAge: ONE_YEAR_SECONDS,
    sameSite: "lax",
    path: "/",
  });
}
