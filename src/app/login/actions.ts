"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { credentialsSchema } from "@/lib/users";
import { DEFAULT_REDIRECT, sanitizeRedirect } from "@/lib/redirect";
import { RATE_LIMITED_CODE } from "@/lib/authorize";

export async function login(formData: FormData): Promise<void> {
  const rawUsername = String(formData.get("username") ?? "");
  const rawPassword = String(formData.get("password") ?? "");
  const rawRedirectTo = String(formData.get("redirectTo") ?? "");

  const redirectTo = sanitizeRedirect(rawRedirectTo);
  const parsed = credentialsSchema.safeParse({ username: rawUsername, password: rawPassword });

  if (!parsed.success) {
    redirect(loginErrorUrl(redirectTo));
  }

  try {
    await signIn("credentials", {
      username: parsed.data.username,
      password: parsed.data.password,
      redirectTo,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect(loginErrorUrl(redirectTo, isRateLimited(error) ? "rate" : "invalid"));
    }
    throw error;
  }
}

function isRateLimited(error: AuthError): boolean {
  return error instanceof CredentialsSignin && error.code === RATE_LIMITED_CODE;
}

function loginErrorUrl(redirectTo: string, reason = "invalid"): string {
  const base = `/login?error=${reason}`;
  if (redirectTo === DEFAULT_REDIRECT) {
    return base;
  }
  return `${base}&redirectTo=${encodeURIComponent(redirectTo)}`;
}

export async function logout(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
