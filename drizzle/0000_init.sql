-- Masjid Project Finance — initial schema.
-- Replaces Dubbl's general-ledger migration with heads, donors, and expenses.
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS heads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  budget_paisa bigint NOT NULL DEFAULT 0,
  notes text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT heads_budget_nonnegative CHECK (budget_paisa >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS heads_name_unique ON heads (lower(name));

CREATE TABLE IF NOT EXISTS donors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  email text,
  notes text,
  pledged_paisa bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT donors_pledge_nonnegative CHECK (pledged_paisa >= 0)
);

CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  head_id uuid NOT NULL REFERENCES heads (id),
  donor_id uuid NOT NULL REFERENCES donors (id),
  amount_paisa bigint NOT NULL,
  expense_date date NOT NULL,
  description text NOT NULL,
  vendor text,
  invoice_key text,
  invoice_name text,
  invoice_content_type text,
  cleared boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT expenses_amount_positive CHECK (amount_paisa > 0)
);

CREATE INDEX IF NOT EXISTS expenses_head_idx ON expenses (head_id);
CREATE INDEX IF NOT EXISTS expenses_donor_idx ON expenses (donor_id);
CREATE INDEX IF NOT EXISTS expenses_date_idx ON expenses (expense_date);
CREATE INDEX IF NOT EXISTS expenses_cleared_idx ON expenses (cleared);
