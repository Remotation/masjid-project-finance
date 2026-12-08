"use server";

import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveUser, requireFreshAdmin, signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { users } from "@/lib/db/schema";
import { isUuid } from "@/lib/filters";
import { validateNewPassword, validatePasswordChange } from "@/lib/passwords";
import type { ActionState } from "@/lib/actions";
import { normalizeUsername, usernameError } from "@/lib/usernames";

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

async function activeAdminCount(exceptId?: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<string>`count(*)::text` })
    .from(users)
    .where(sql`${users.role} = 'admin' and ${users.active} = true and ${users.id} <> ${exceptId ?? "00000000-0000-0000-0000-000000000000"}`);
  return Number(row?.count ?? 0);
}

function optionalEmail(value: string): { email: string | null } | { error: string } {
  if (!value) return { email: null };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return { error: "Enter a valid email, or leave it blank." };
  }
  return { email: value.toLowerCase() };
}

export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const current = await requireActiveUser();
  const [row] = await db
    .select({ passwordHash: users.passwordHash, active: users.active })
    .from(users)
    .where(eq(users.id, current.id))
    .limit(1);
  if (!row?.active) {
    await signOut({ redirectTo: "/login" });
    redirect("/login");
  }
  const currentPassword = text(formData, "currentPassword");
  const next = text(formData, "newPassword");
  const confirm = text(formData, "confirmPassword");
  const matches = row ? await bcrypt.compare(currentPassword, row.passwordHash) : false;
  const problem = validatePasswordChange({
    current: currentPassword,
    next,
    confirm,
    currentMatches: matches,
  });
  if (problem) return { error: problem };
  await db
    .update(users)
    .set({ passwordHash: await bcrypt.hash(next, 12), updatedAt: new Date() })
    .where(eq(users.id, current.id));
  revalidatePath("/account");
  redirect("/account?saved=password");
}

export async function createUser(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireFreshAdmin();
  const name = text(formData, "name");
  const username = normalizeUsername(text(formData, "username"));
  const email = optionalEmail(text(formData, "email"));
  const role = text(formData, "role") === "admin" ? "admin" : text(formData, "role") === "user" ? "user" : "";
  const password = text(formData, "password");
  if (!name || name.length > 120) return { error: "Enter a name." };
  const usernameProblem = usernameError(username);
  if (usernameProblem) return { error: usernameProblem };
  if ("error" in email) return { error: email.error };
  if (!role) return { error: "Choose Admin or Data entry." };
  const passwordProblem = validateNewPassword(password);
  if (passwordProblem) return { error: passwordProblem };
  try {
    await db.insert(users).values({
      name,
      username,
      email: email.email,
      passwordHash: await bcrypt.hash(password, 12),
      role,
      active: true,
    });
  } catch (error) {
    if (isUniqueViolation(error)) return { error: "That username or email is already in use." };
    throw error;
  }
  revalidatePath("/users");
  redirect("/users?saved=user");
}

export async function updateUser(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireFreshAdmin();
  const id = text(formData, "id");
  if (!isUuid(id)) return { error: "That account was not found." };
  const [existing] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!existing) return { error: "That account was not found." };
  const name = text(formData, "name");
  const username = normalizeUsername(text(formData, "username"));
  const email = optionalEmail(text(formData, "email"));
  const role = text(formData, "role") === "admin" ? "admin" : text(formData, "role") === "user" ? "user" : "";
  const active = formData.get("active") === "on";
  const password = text(formData, "newPassword");
  if (!name || name.length > 120) return { error: "Enter a name." };
  const usernameProblem = usernameError(username);
  if (usernameProblem) return { error: usernameProblem };
  if ("error" in email) return { error: email.error };
  if (!role) return { error: "Choose Admin or Data entry." };
  if (password) {
    const passwordProblem = validateNewPassword(password);
    if (passwordProblem) return { error: passwordProblem };
  }
  if (actor.id === id && (!active || role !== "admin")) {
    return { error: "You cannot remove your own admin access." };
  }
  if (existing.role === "admin" && existing.active && (role !== "admin" || !active)) {
    if ((await activeAdminCount(id)) === 0) return { error: "The committee needs at least one active admin." };
  }
  try {
    await db
      .update(users)
      .set({
        name,
        username,
        email: email.email,
        role,
        active,
        passwordHash: password ? await bcrypt.hash(password, 12) : existing.passwordHash,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id));
  } catch (error) {
    if (isUniqueViolation(error)) return { error: "That username or email is already in use." };
    throw error;
  }
  revalidatePath("/users");
  redirect(password ? "/users?saved=password" : "/users?saved=user");
}
