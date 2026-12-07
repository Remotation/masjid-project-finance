-- Composite indexes for period reports and paged lists.
-- Single-column indexes from 0000 stay in place.

CREATE INDEX IF NOT EXISTS expenses_head_date_idx ON expenses (head_id, expense_date);
CREATE INDEX IF NOT EXISTS expenses_donor_date_idx ON expenses (donor_id, expense_date);
CREATE INDEX IF NOT EXISTS expenses_date_head_idx ON expenses (expense_date, head_id);
CREATE INDEX IF NOT EXISTS expenses_cleared_date_idx ON expenses (cleared, expense_date);
CREATE INDEX IF NOT EXISTS donors_type_name_idx ON donors (donor_type_id, name);
CREATE INDEX IF NOT EXISTS users_username_idx ON users (username);

-- Speeds name and description search (ILIKE '%term%').
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS donors_name_trgm ON donors USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS expenses_description_trgm ON expenses USING gin (description gin_trgm_ops);
CREATE INDEX IF NOT EXISTS heads_name_trgm ON heads USING gin (name gin_trgm_ops);
