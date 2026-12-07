import NextAuth, { type Session } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import type { AppRole } from "@/lib/access";
import { isAppRole } from "@/lib/access";
import { authConfig } from "@/lib/auth.config";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/passwords";
import { normalizeUsername } from "@/lib/usernames";

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(PASSWORD_MIN).max(PASSWORD_MAX),
});

/**
 * Username and password only. Dubbl's Google, Apple, and self-registration
 * paths are not registered. Accounts are created by an admin.
 * Session cookies stay httpOnly; secure cookies are used on HTTPS.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.username, normalizeUsername(parsed.data.username)))
          .limit(1);
        if (!user?.passwordHash || !user.active) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        if (!isAppRole(user.role)) return null;
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          username: user.username,
          role: user.role,
          active: user.active,
          donorId: user.donorId,
        };
      },
    }),
  ],
});

export type CurrentUser = {
  id: string;
  name: string;
  username: string;
  email: string | null;
  role: AppRole;
  donorId: string | null;
  active: boolean;
};

const loadUser = cache(async (id: string): Promise<CurrentUser | null> => {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!user || !isAppRole(user.role)) return null;
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    donorId: user.donorId,
    active: user.active,
  };
});

function sessionUser(session: Session | null): CurrentUser | null {
  const user = session?.user;
  if (!user?.id || !user.username || !user.role || !isAppRole(user.role)) return null;
  if (user.active === false) return null;
  return {
    id: user.id,
    name: user.name ?? "",
    username: user.username,
    email: user.email ?? null,
    role: user.role,
    donorId: user.donorId ?? null,
    active: true,
  };
}

/** One session read per request. Pages use the JWT and do not query users. */
export const readSessionUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  const fromToken = sessionUser(session);
  if (fromToken) return fromToken;
  if (!session?.user?.id) return null;
  return loadUser(session.user.id);
});

/** For API routes: missing or inactive sessions return null instead of redirecting. */
export async function getActiveUser(): Promise<CurrentUser | null> {
  const sessionUser = await readSessionUser();
  if (!sessionUser) return null;
  const fresh = await loadUser(sessionUser.id);
  if (!fresh?.active) return null;
  return fresh;
}

/** Any active account, including a future donor login. */
export async function requireActiveUser(): Promise<CurrentUser> {
  const user = await readSessionUser();
  if (!user) redirect("/login");
  return user;
}

/** Admin or data-entry. Donor logins stay on the placeholder page. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await requireActiveUser();
  if (user.role === "donor") redirect("/donor-soon");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "admin") {
    redirect("/?error=" + encodeURIComponent("Only an admin can do that."));
  }
  return user;
}

/**
 * Mutations re-read the account so a deactivated or demoted user is stopped
 * immediately, even though page navigation trusts the session.
 */
export async function requireFreshUser(): Promise<CurrentUser> {
  const current = await requireUser();
  const fresh = await loadUser(current.id);
  if (!fresh?.active) {
    await signOut({ redirectTo: "/login" });
    redirect("/login");
  }
  if (fresh.role === "donor") redirect("/donor-soon");
  return fresh;
}

export async function requireFreshAdmin(): Promise<CurrentUser> {
  const user = await requireFreshUser();
  if (user.role !== "admin") {
    redirect("/?error=" + encodeURIComponent("Only an admin can do that."));
  }
  return user;
}
