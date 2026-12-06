import { getTranslations } from "next-intl/server";
import { login } from "./actions";
import { sanitizeRedirect } from "@/lib/redirect";
import styles from "../form-card.module.css";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; redirectTo?: string }>;
}) {
  const t = await getTranslations("Auth");
  const params = await searchParams;
  const redirectTo = sanitizeRedirect(params.redirectTo);

  return (
    <main className={styles.page}>
      <form action={login} className={styles.form}>
        <h1>{t("title")}</h1>
        {params.error ? (
          <p role="alert" className={styles.error}>
            {params.error === "rate" ? t("tooManyAttempts") : t("invalidCredentials")}
          </p>
        ) : null}
        <input type="hidden" name="redirectTo" value={redirectTo} />
        <label htmlFor="username">{t("username")}</label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          required
          minLength={3}
          maxLength={50}
        />
        <label htmlFor="password">{t("password")}</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={200}
        />
        <button type="submit" className={styles.button}>
          {t("submit")}
        </button>
      </form>
    </main>
  );
}
