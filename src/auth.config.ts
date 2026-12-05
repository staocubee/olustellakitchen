import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe half of the Auth.js configuration (no database, no bcrypt), so it
 * can run inside middleware. The Credentials provider is added in `auth.ts`.
 */
export const authConfig = {
  // Vercel and `next dev` trust the host automatically; this makes a plain
  // `next start` (or any other Node host) work without AUTH_TRUST_HOST.
  trustHost: true,
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 14 },
  providers: [],
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      if (!nextUrl.pathname.startsWith("/admin")) return true;
      const role = auth?.user?.role;
      // Returning false sends the visitor to /login with a callbackUrl.
      return role === "ADMIN" || role === "STAFF";
    },
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.sv = user.sessionVersion ?? 0;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role = token.role as "ADMIN" | "STAFF" | undefined;
        session.user.sessionVersion = (token.sv as number | undefined) ?? 0;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
