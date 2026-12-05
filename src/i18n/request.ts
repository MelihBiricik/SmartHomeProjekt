import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";

// Import constants and validation function from the config file
import { LOCALE_COOKIE, DEFAULT_LOCALE, isLocale } from "./config";

export default getRequestConfig(async () => {
  // Get the cookie value for the locale
  const cookieValue = (await cookies()).get(LOCALE_COOKIE)?.value;

  // Determine the locale: use the cookie value if it's valid, otherwise default
  const locale = isLocale(cookieValue) ? cookieValue : DEFAULT_LOCALE;

  // Import the messages for the determined locale
  const messages = (await import(`../../messages/${locale}.json`)).default;

  return { locale, messages };
});
