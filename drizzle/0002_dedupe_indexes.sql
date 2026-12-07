-- Merge duplicate donors, then lock names and expense idempotency keys.
-- Safe to run more than once. RAISE NOTICE lines are the merge log.

DO $$
DECLARE
  grp record;
  keeper uuid;
  drop_ids uuid[];
BEGIN
  FOR grp IN
    SELECT lower(btrim(name)) AS lname,
           (array_agg(id ORDER BY created_at ASC, id ASC))[1] AS keep_id,
           array_agg(id ORDER BY created_at ASC, id ASC) AS ids
    FROM donors
    GROUP BY lower(btrim(name))
    HAVING count(*) > 1
  LOOP
    keeper := grp.keep_id;
    drop_ids := grp.ids[2:array_length(grp.ids, 1)];
    RAISE NOTICE 'donor merge name=% keeper=% removed=%', grp.lname, keeper, drop_ids;
    UPDATE expenses SET donor_id = keeper WHERE donor_id = ANY (drop_ids);
    UPDATE users SET donor_id = keeper WHERE donor_id = ANY (drop_ids);
    DELETE FROM donors WHERE id = ANY (drop_ids);
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS donors_name_unique ON donors (lower(btrim(name)));
CREATE UNIQUE INDEX IF NOT EXISTS heads_name_unique ON heads (lower(name));

ALTER TABLE expenses ADD COLUMN IF NOT EXISTS client_request_id text;
CREATE UNIQUE INDEX IF NOT EXISTS expenses_client_request_unique ON expenses (client_request_id);

CREATE INDEX IF NOT EXISTS expenses_head_idx ON expenses (head_id);
CREATE INDEX IF NOT EXISTS expenses_donor_idx ON expenses (donor_id);
CREATE INDEX IF NOT EXISTS expenses_date_idx ON expenses (expense_date);
CREATE INDEX IF NOT EXISTS expenses_cleared_idx ON expenses (cleared);
