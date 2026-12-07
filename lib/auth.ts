import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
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

        return { id: user.id, name: user.name, email: user.email };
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

async function loadUser(id: string): Promise<CurrentUser | null> {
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
}

/** For API routes: missing or inactive sessions return null instead of redirecting. */
export async function getActiveUser(): Promise<CurrentUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await loadUser(session.user.id);
  if (!user?.active) return null;
  return user;
}

/** Any active account, including a future donor login. */
export async function requireActiveUser(): Promise<CurrentUser> {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await loadUser(session.user.id);
  if (!user?.active) {
    await signOut({ redirectTo: "/login" });
    redirect("/login");
  }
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
