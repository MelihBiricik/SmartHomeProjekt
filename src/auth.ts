import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { getDb } from "@/db/client";
import { authorizeCredentials } from "@/lib/authorize";
import { getEnv, requireAuthSecret } from "@/lib/env";
import { checkLoginLimit } from "@/lib/login-limit";

const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;

// Lazy config function allows build without AUTH_SECRET environment variable.
export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  secret: requireAuthSecret(),
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE_SECONDS,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      credentials: {
        username: {},
        password: {},
      },
      authorize: (raw, request) =>
        authorizeCredentials(raw, request.headers, {
          db: getDb(),
          checkLimit: checkLoginLimit,
          trustProxy: getEnv().TRUST_PROXY,
        }),
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      return session;
    },
  },
}));
