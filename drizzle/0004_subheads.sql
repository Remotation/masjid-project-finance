-- Shared construction expense types. Existing expenses keep a null subhead.
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS subheads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS subheads_name_unique ON subheads (lower(btrim(name)));

ALTER TABLE expenses ADD COLUMN IF NOT EXISTS subhead_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'expenses_subhead_id_fkey'
  ) THEN
    ALTER TABLE expenses
      ADD CONSTRAINT expenses_subhead_id_fkey
      FOREIGN KEY (subhead_id) REFERENCES subheads (id) ON DELETE RESTRICT;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS expenses_subhead_idx ON expenses (subhead_id);
CREATE INDEX IF NOT EXISTS expenses_subhead_date_idx ON expenses (subhead_id, expense_date);
CREATE INDEX IF NOT EXISTS expenses_head_subhead_idx ON expenses (head_id, subhead_id);

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS subheads_name_trgm ON subheads USING gin (name gin_trgm_ops);
