-- Roles, usernames, donor types, and the future donor-login link.
-- Safe to run more than once on a database created by 0000_init.sql.

ALTER TABLE users ADD COLUMN IF NOT EXISTS username text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS role text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS active boolean;
ALTER TABLE users ADD COLUMN IF NOT EXISTS donor_id uuid;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at timestamptz;

UPDATE users SET role = 'user' WHERE role IS NULL;
UPDATE users SET active = true WHERE active IS NULL;
UPDATE users SET updated_at = now() WHERE updated_at IS NULL;

ALTER TABLE users ALTER COLUMN role SET DEFAULT 'user';
ALTER TABLE users ALTER COLUMN active SET DEFAULT true;
ALTER TABLE users ALTER COLUMN updated_at SET DEFAULT now();
ALTER TABLE users ALTER COLUMN role SET NOT NULL;
ALTER TABLE users ALTER COLUMN active SET NOT NULL;
ALTER TABLE users ALTER COLUMN updated_at SET NOT NULL;
ALTER TABLE users ALTER COLUMN email DROP NOT NULL;

UPDATE users
SET username = lower(split_part(email, '@', 1))
WHERE (username IS NULL OR btrim(username) = '')
  AND email IS NOT NULL;

UPDATE users
SET username = 'user_' || substr(replace(id::text, '-', ''), 1, 12)
WHERE username IS NULL OR btrim(username) = '';

UPDATE users SET username = lower(username);

ALTER TABLE users ALTER COLUMN username SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (username);

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'user', 'donor'));

CREATE TABLE IF NOT EXISTS donor_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0
);

INSERT INTO donor_types (name, sort_order) VALUES
  ('In-kind donor', 1),
  ('Asmaullah donor', 2)
ON CONFLICT (name) DO NOTHING;

ALTER TABLE donors ADD COLUMN IF NOT EXISTS donor_type_id uuid;

UPDATE donors
SET donor_type_id = (SELECT id FROM donor_types WHERE name = 'Asmaullah donor')
WHERE donor_type_id IS NULL;

ALTER TABLE donors ALTER COLUMN donor_type_id SET NOT NULL;

ALTER TABLE donors DROP CONSTRAINT IF EXISTS donors_donor_type_id_fkey;
ALTER TABLE donors
  ADD CONSTRAINT donors_donor_type_id_fkey
  FOREIGN KEY (donor_type_id) REFERENCES donor_types (id);

CREATE INDEX IF NOT EXISTS donors_type_idx ON donors (donor_type_id);

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_donor_id_fkey;
ALTER TABLE users
  ADD CONSTRAINT users_donor_id_fkey
  FOREIGN KEY (donor_id) REFERENCES donors (id);
