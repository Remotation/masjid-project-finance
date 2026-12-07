import {
  bigint,
  boolean,
  date,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Committee login. Dubbl's user table also backed OAuth, 2FA, and org
 * membership; this app keeps email and password only.
 */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .defaultNow()
    .notNull(),
});

/**
 * A budget head (Masjid, Jamaat Khana, …). Replaces Dubbl's budget +
 * budget_line + chart-of-accounts split with one assigned budget.
 */
export const heads = pgTable("heads", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  budgetPaisa: bigint("budget_paisa", { mode: "number" }).notNull().default(0),
  notes: text("notes"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .defaultNow()
    .notNull(),
});

/** A donor and the amount they have pledged. */
export const donors = pgTable("donors", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  phone: text("phone"),
  email: text("email"),
  notes: text("notes"),
  pledgedPaisa: bigint("pledged_paisa", { mode: "number" }).notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .defaultNow()
    .notNull(),
});

/**
 * One renovation expense, funded by a donor and charged to a head.
 * `cleared` is Dubbl's paid status, simplified to a single toggle.
 * Invoice columns follow Dubbl's receipt file key on expense items.
 */
export const expenses = pgTable("expenses", {
  id: uuid("id").primaryKey().defaultRandom(),
  headId: uuid("head_id")
    .notNull()
    .references(() => heads.id),
  donorId: uuid("donor_id")
    .notNull()
    .references(() => donors.id),
  amountPaisa: bigint("amount_paisa", { mode: "number" }).notNull(),
  expenseDate: date("expense_date").notNull(),
  description: text("description").notNull(),
  vendor: text("vendor"),
  invoiceKey: text("invoice_key"),
  invoiceName: text("invoice_name"),
  invoiceContentType: text("invoice_content_type"),
  cleared: boolean("cleared").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .defaultNow()
    .notNull(),
});
