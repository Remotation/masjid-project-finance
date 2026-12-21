import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { SEEDED_HEADS, SEEDED_SUBHEADS } from "../lib/constants";
import { databaseUrl, loadEnvFile } from "../lib/database-url";
import { db } from "../lib/db";
import { donorTypes, heads, subheads, users } from "../lib/db/schema";
import { PAISA_PER_RUPEE } from "../lib/money";
import { normalizeUsername, usernameError } from "../lib/usernames";

loadEnvFile();

const name = process.env.ADMIN_NAME?.trim() || "Qutbi Committee";

function requiredEnv(value: string | undefined, message: string): string {
  if (!value) {
    console.error(message);
    process.exit(1);
  }
  return value;
}

if (!databaseUrl()) {
  console.error(
    "A pooled Postgres URL is required. Set DATABASE_URL, or MPF_DATABASE_URL / MPF_POSTGRES_URL (Neon on Vercel), or POSTGRES_URL."
  );
  process.exit(1);
}

const adminUsername = normalizeUsername(
  requiredEnv(process.env.ADMIN_USERNAME, "ADMIN_USERNAME must be set. Use hussainbotad for this committee.")
);
const usernameProblem = usernameError(adminUsername);
if (usernameProblem) {
  console.error(usernameProblem);
  process.exit(1);
}

const adminPassword = requiredEnv(process.env.ADMIN_PASSWORD, "ADMIN_PASSWORD must be set.");
if (adminPassword.length < 8) {
  console.error("ADMIN_PASSWORD must be at least 8 characters.");
  process.exit(1);
}

const rawEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
let adminEmail: string | null = null;
if (rawEmail) {
  if (!rawEmail.includes("@")) {
    console.error("ADMIN_EMAIL is optional, but the value set is not an email address.");
    process.exit(1);
  }
  adminEmail = rawEmail;
}

const DONOR_TYPES = [
  { name: "In-kind donor", sortOrder: 1 },
  { name: "Asmaullah donor", sortOrder: 2 },
];

async function main() {
  for (const type of DONOR_TYPES) {
    const [existing] = await db.select({ id: donorTypes.id }).from(donorTypes).where(eq(donorTypes.name, type.name)).limit(1);
    if (!existing) {
      await db.insert(donorTypes).values(type);
      console.log(`Seeded donor type "${type.name}".`);
    }
  }

  const [byUsername] = await db.select({ id: users.id }).from(users).where(eq(users.username, adminUsername)).limit(1);
  const [byEmail] = adminEmail
    ? await db.select({ id: users.id }).from(users).where(eq(users.email, adminEmail)).limit(1)
    : [];
  const existing = byUsername ?? byEmail;
  if (!existing) {
    await db.insert(users).values({
      name,
      username: adminUsername,
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, 12),
      role: "admin",
      active: true,
    });
    console.log(`Created admin ${adminUsername}. Password came from ADMIN_PASSWORD and is not stored in the repo.`);
  } else {
    await db
      .update(users)
      .set({ username: adminUsername, role: "admin", active: true, updatedAt: new Date() })
      .where(eq(users.id, existing.id));
    console.log(`Admin ${adminUsername} is active. Password was left unchanged.`);
  }

  const current = await db.select({ name: heads.name }).from(heads);
  const known = new Set(current.map((row) => row.name.toLowerCase()));

  for (const head of SEEDED_HEADS) {
    if (known.has(head.name.toLowerCase())) {
      console.log(`Head "${head.name}" already exists. Budget was left unchanged.`);
      continue;
    }
    await db.insert(heads).values({
      name: head.name,
      budgetPaisa: head.budgetRupees * PAISA_PER_RUPEE,
      sortOrder: head.sortOrder,
    });
    console.log(`Seeded head "${head.name}".`);
  }

  const [{ count }] = await db.select({ count: sql<string>`count(*)::text` }).from(heads);
  console.log(`Heads in the ledger: ${count}.`);

  const existingSubheads = await db.select({ name: subheads.name }).from(subheads);
  const knownSubheads = new Set(existingSubheads.map((row) => row.name.trim().toLowerCase()));
  for (const name of SEEDED_SUBHEADS) {
    if (knownSubheads.has(name.toLowerCase())) {
      console.log(`Subhead "${name}" already exists. Name was left unchanged.`);
      continue;
    }
    await db.insert(subheads).values({ name }).onConflictDoNothing();
    console.log(`Seeded subhead "${name}".`);
  }

  const [{ count: subheadCount }] = await db.select({ count: sql<string>`count(*)::text` }).from(subheads);
  console.log(`Subheads in the ledger: ${subheadCount}.`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
