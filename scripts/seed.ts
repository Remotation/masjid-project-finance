import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { SEEDED_HEADS } from "../lib/constants";
import { db } from "../lib/db";
import { heads, users } from "../lib/db/schema";
import { PAISA_PER_RUPEE } from "../lib/money";

const name = process.env.ADMIN_NAME?.trim() || "Qutbi Committee";

function requiredEnv(value: string | undefined, message: string): string {
  if (!value) {
    console.error(message);
    process.exit(1);
  }
  return value;
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required.");
  process.exit(1);
}

const adminEmail = requiredEnv(
  process.env.ADMIN_EMAIL?.trim().toLowerCase(),
  "ADMIN_EMAIL must be set."
);
if (!adminEmail.includes("@")) {
  console.error("ADMIN_EMAIL must be a valid email address.");
  process.exit(1);
}
const adminPassword = requiredEnv(process.env.ADMIN_PASSWORD, "ADMIN_PASSWORD must be set.");
if (adminPassword.length < 8) {
  console.error("ADMIN_PASSWORD must be at least 8 characters.");
  process.exit(1);
}

async function main() {
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, adminEmail))
    .limit(1);
  if (!existing) {
    await db.insert(users).values({
      name,
      email: adminEmail,
      passwordHash: await bcrypt.hash(adminPassword, 12),
    });
    console.log(`Created admin ${adminEmail}.`);
  } else {
    console.log(`Admin ${adminEmail} already exists. Password was left unchanged.`);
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
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
