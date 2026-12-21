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
 * Committee login. There is no public registration.
 * `role` includes `donor` so a later donor portal can link `donorId`
 * without a migration. Email is optional; people sign in with `username`.
 */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  username: text("username").notNull().unique(),
  email: text("email").unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("user"),
  active: boolean("active").notNull().default(true),
  /** Set when a future donor login should see only this donor's pledge. */
  donorId: uuid("donor_id"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .defaultNow()
    .notNull(),
});

/** Lookup of donor types. More rows can be added without a schema change. */
export const donorTypes = pgTable("donor_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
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

/**
 * A construction expense type (Cement, Paint, Plumbing, …).
 * Shared across every head so sponsors can see what kind of work was paid for.
 */
export const subheads = pgTable("subheads", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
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
  donorTypeId: uuid("donor_type_id")
    .notNull()
    .references(() => donorTypes.id),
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
  /** Optional so expenses recorded before subheads stay valid. */
  subheadId: uuid("subhead_id").references(() => subheads.id),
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
  /** Stops a double-clicked save from inserting the expense twice. */
  clientRequestId: text("client_request_id").unique(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .defaultNow()
    .notNull(),
});
