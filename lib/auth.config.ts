import type { NextAuthConfig } from "next-auth";
import { isAppRole } from "@/lib/access";

/**
 * Edge-safe auth config — no Node.js imports (no pg, bcrypt, drizzle).
 * Adapted from Dubbl's lib/auth.config.ts. OAuth, billing, and docs routes
 * are gone; only the committee login is public.
 */
export const authConfig: NextAuthConfig = {
  trustHost: true,
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const { pathname } = request.nextUrl;

      if (isLoggedIn && pathname.startsWith("/login")) {
        return Response.redirect(new URL("/", request.nextUrl));
      }

      if (
        pathname.startsWith("/login") ||
        pathname.startsWith("/api/auth") ||
        pathname === "/icon" ||
        pathname === "/apple-icon" ||
        pathname.startsWith("/opengraph-image") ||
        pathname.startsWith("/brand/") ||
        pathname.startsWith("/_next") ||
        pathname === "/favicon.ico" ||
        /\.(svg|png|ico|jpg|jpeg|webp)$/i.test(pathname)
      ) {
        return true;
      }

      return isLoggedIn;
    },
    jwt({ token, user }) {
      if (user?.id) {
        token.sub = user.id;
        if (user.username) token.username = user.username;
        if (user.role && isAppRole(user.role)) token.role = user.role;
        if (typeof user.active === "boolean") token.active = user.active;
        token.donorId = user.donorId ?? null;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.username = typeof token.username === "string" ? token.username : undefined;
        const role = token.role;
        session.user.role = typeof role === "string" && isAppRole(role) ? role : undefined;
        session.user.active = typeof token.active === "boolean" ? token.active : undefined;
        session.user.donorId = typeof token.donorId === "string" ? token.donorId : null;
      }
      return session;
    },
  },
};
