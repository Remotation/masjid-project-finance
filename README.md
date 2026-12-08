# Masjid Project Finance

Finance and accounting for the **Qutbi Masjid** renovation. Committee members sign in, set a budget on each head, record donor pledges, and book expenses against both. Amounts are Pakistani rupees, grouped in lakhs and crores.

This is accounting software: heads, pledges, invoices, and balances. It is not a project-management tool.

## Base project

The app is a focused fork of **[Dubbl](https://github.com/dubbl-org/dubbl)** (`dubbl-org/dubbl`), an open-source Next.js accounting system in the Xero / QuickBooks line.

**License: Apache License 2.0.** The full text is in [`LICENSE`](LICENSE). Attribution and a list of what changed are in [`NOTICE`](NOTICE).

Dubbl was chosen because it already is a real accounting system and it deploys as a Next.js app:

| Candidate | License | Why it was not the base |
| --- | --- | --- |
| [Dubbl](https://github.com/dubbl-org/dubbl) | Apache-2.0 | **Selected.** Next.js App Router, Postgres, Drizzle, Auth.js, expense claims, budgets, receipt files, budget progress. |
| [Firefly III](https://github.com/firefly-iii/firefly-iii), Akaunting, Invoice Ninja | Various | PHP / Laravel. A poor fit for Vercel. |
| [Actual Budget](https://github.com/actualbudget/actual) | MIT | Strong budget app, but a sync server and SQLite, not a Next.js deployment. |
| [Maybe / Sure](https://github.com/we-promise/sure) | AGPL | Rails, not Node-on-Vercel. |
| [Nentaf](https://github.com/kirill-markin/expense-budget-tracker) | MIT | Expense and budget tracker, but a multi-service Docker / AWS stack rather than one Next.js app. |

What stayed from Dubbl: the Next.js 16 app shell, the edge-safe Auth.js credentials split (`lib/auth.config.ts`, `proxy.ts`), the Postgres pool, integer minor-unit money helpers, the S3 document client, the budget progress bar, and the shadcn/ui components (button, card, dialog, table, and the rest under `components/ui`).

What was removed: payroll, inventory, CRM, tax, invoicing, banking, projects, billing, multi-organization tenancy, OAuth, background jobs, and the docs site. The general ledger is replaced by three books the committee actually keeps: **heads**, **donors**, and **expenses**.

The database layer is **Drizzle**, which is Dubbl's ORM (the same role as Prisma). Point a pooled Postgres URL at Neon, Supabase, or any other host. The app reads the first non-empty value of `DATABASE_URL`, `MPF_DATABASE_URL`, `MPF_POSTGRES_URL`, or `POSTGRES_URL`. Unpooled URLs are ignored.

## What the committee can do

- **Heads** — Masjid, Masjid Extension, Jamaat Khana, Complex, Smart Kitchen, and Offices are seeded. Masjid starts at Rs 2 crore and Jamaat Khana at Rs 3 crore; those figures are placeholders. Other heads start at zero. The list is read-only. Edit opens a form, and saving asks for confirmation because the name and budget appear in reports. Head names are unique, ignoring case.
- **Donors** — name, a required type (`In-kind donor` or `Asmaullah donor`), phone, email, notes, and a pledged amount. Each donor shows pledged, donated (expenses funded by them), and remaining. Lists filter by type. Names are unique, ignoring case and surrounding spaces. Edit works the same way as heads: a form, then a confirmation. More types can be added later by inserting a row in `donor_types`; the screen and the importer read that table.
- **Expenses** — head, donor, amount, date, description, vendor, invoice upload (PDF or image), and whether the invoice is cleared (paid). Edit, delete, and toggle cleared. View or download the invoice.
- **Balances** — a head's remaining budget is its budget minus its expenses. The overview shows totals, pledge totals, and cleared versus not-cleared amounts, with a progress bar and an over-budget warning.
- **Reports** — two statements under Reports, for admins and data-entry users (read-only). Head-wise is a budget-versus-actual by head: assigned budget, spent in the period, cleared and not cleared, remaining, then the expense lines with a subtotal and a grand total. Donor-wise is a pledge statement: category (In-kind or Asmaullah), pledged, donated in the period, cleared and not cleared, remaining pledge, then the lines. Filters (date presets, from/to, head, donor, status, and donor category on the donor report) stay in the URL. Each report shows the Qutbi Masjid name, the title, the filters, and the time it was generated in Asia/Karachi. Export is CSV and Excel. Print / PDF uses the browser print dialog.
- **Lists** — expenses, donors, heads, and users are paged on the server (50 rows at a time) and can be searched. Expense filters still take a head, a donor, cleared status, and a date range. Donor names are searched rather than loaded into one long menu. Filter donors by type and users by role and status.
- **Bulk files** — CSV and Excel export for heads, donors, expenses, and users. Exports use the filters currently on the page. CSV and Excel import, with a downloadable template, a row-by-row error report, and a preview before anything is saved. Expense rows match the head and the donor by name. Admins can import every list. Data-entry users can import expenses only.
- **Access** — username and password. There is no sign-up page, link, or registration API. An admin creates every account. The first admin is seeded from `ADMIN_USERNAME` and `ADMIN_PASSWORD` (for this committee, `ADMIN_USERNAME=hussainbotad`). Email is optional and is not the login. Each person can change their own password from My account (the current password is required). An admin can reset anyone's password from Users. Users are a read-only list; edit opens a form and asks for confirmation. Passwords are hashed. The session cookie is httpOnly, and it is marked secure when the site is served over HTTPS. The session carries the username and role, so moving between pages does not look the account up again. Saving still checks the database, so a deactivated account cannot keep changing records. Sign in again after this update so the session picks up those fields.

An expense counts against the head and the pledge as soon as it is saved. Clearing the invoice records that it has been paid; it does not remove the expense from the totals.

## Local setup

Requirements: Node.js 20 or newer, and PostgreSQL 14 or newer.

```bash
cp .env.example .env
# Edit DATABASE_URL, AUTH_SECRET, ADMIN_USERNAME, and ADMIN_PASSWORD.
# Do not commit .env. The password stays out of the repository.

npm install
npm run db:setup   # migrate, then seed heads, donor types, and the admin user
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with `ADMIN_USERNAME` / `ADMIN_PASSWORD`.

A local Postgres database is enough for development:

```bash
createuser masjid --pwprompt
createdb masjid_finance --owner=masjid
```

Then set:

```bash
DATABASE_URL="postgresql://masjid:YOUR_PASSWORD@localhost:5432/masjid_finance"
# On Vercel with the Neon integration, MPF_DATABASE_URL or MPF_POSTGRES_URL
# is enough. POSTGRES_URL is also accepted. Do not use an unpooled URL.
```

Invoice uploads use the local disk (`LOCAL_UPLOAD_DIR`, default `./data/invoices`) until Blob or S3 credentials are set. That directory is gitignored.

### Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Next.js development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run db:migrate` | Apply `drizzle/*.sql` in order (safe to re-run) |
| `npm run db:seed` | Create the admin if missing, and insert any missing heads and donor types |
| `npm run db:setup` | Migrate, then seed |
| `npm test` | Rupee formatting, roles, passwords, and import checks |

Seeding does not overwrite an existing admin password or an existing head budget. It does keep the env username as an active admin. People change passwords from My account. An admin can reset a password from Users.

## Environment variables

Every variable is listed in [`.env.example`](.env.example).

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | One pooled URL | Preferred Postgres connection string. Pooled Neon or Supabase URL. |
| `MPF_DATABASE_URL` | One pooled URL | Fallback. Injected by the Vercel Neon integration for this project. |
| `MPF_POSTGRES_URL` | One pooled URL | Fallback. Also injected by that Neon integration. |
| `POSTGRES_URL` | One pooled URL | Fallback pooled URL. `*_UNPOOLED` names are ignored. |
| `AUTH_SECRET` | Yes | Random secret for the session cookie. `openssl rand -base64 32` |
| `ADMIN_USERNAME` | Yes, for seed | Login name. Use `hussainbotad` for this committee. |
| `ADMIN_PASSWORD` | Yes, for seed | At least 8 characters. Used only when that username does not exist yet. Never commit it. |
| `ADMIN_NAME` | No | Display name. Defaults to `Qutbi Committee`. |
| `ADMIN_EMAIL` | No | Optional contact email. Not used to sign in. |
| `BLOB_READ_WRITE_TOKEN` | Production, one of the storage options | Vercel Blob read/write token. Used first if set. |
| `S3_REGION` | With S3 | Region. Default `us-east-1`. |
| `S3_ENDPOINT` | With S3-compatible stores | Supabase Storage, R2, or MinIO endpoint. Leave empty for AWS S3. |
| `S3_ACCESS_KEY_ID` | With S3 | Access key. |
| `S3_SECRET_ACCESS_KEY` | With S3 | Secret key. |
| `S3_BUCKET` | With S3 | Bucket name. |
| `LOCAL_UPLOAD_DIR` | No | Development invoice directory. Default `./data/invoices`. Not used on Vercel. |

Storage order: Vercel Blob, then S3, then local disk. On Vercel, local disk is refused so a missing token fails with a clear error instead of writing into a read-only filesystem.

## Deploy on Vercel

1. Push this repository and import it in Vercel (Framework preset: Next.js).
2. Create a Postgres database (Neon and Supabase both work). The Vercel Neon integration injects the pooled URL as `MPF_DATABASE_URL` and `MPF_POSTGRES_URL`, which the app already reads. You can also set `DATABASE_URL` or `POSTGRES_URL`. Use the pooled URL, not an unpooled one.
3. Create a Blob store (Vercel → Storage → Blob) and connect it so `BLOB_READ_WRITE_TOKEN` is available. Alternatively set the `S3_*` variables for Supabase Storage or another S3-compatible bucket.
4. Set `AUTH_SECRET`, `ADMIN_USERNAME` (`hussainbotad`), `ADMIN_PASSWORD` (at least 8 characters), and optionally `ADMIN_NAME`. Do not put the password in git.
5. Override the build command so the schema and seed run before Next.js builds:

   ```bash
   npm run db:setup && next build
   ```

   `db:setup` is idempotent. Later builds will not reset budgets or the admin password. On Vercel there is no `.env` file; the script uses the variables the platform already injected (`MPF_DATABASE_URL` or `MPF_POSTGRES_URL` from Neon).

`npx tsx scripts/seed-volume.ts` loads a local timing set (about 50 heads, 2,000 donors, 50,000 expenses). It refuses to run unless the database host is localhost.
6. Deploy. The production URL's `/login` page is the committee sign-in.

Vercel functions need the Node.js runtime (the default for these routes). Invoice uploads through server actions are limited to about 4.5 MB on the Vercel request body even though the app allows 8 MB locally. Larger invoices should be compressed, or uploaded through Blob's client upload if you extend storage later.

## Roles

| Role | What they can do |
| --- | --- |
| Admin | Heads, budgets, donors, pledges, users, and everything a data-entry user can do. |
| Data entry (`user`) | Add, view, edit, and import expenses, including invoices. They can look at heads, donors, and the reports. They cannot change heads, donors, or users. |
| Donor | Reserved. Not offered in the user form yet. |

The limits are enforced in server actions and export routes, not only by hiding buttons. `/sign-up`, `/signup`, and `/register` are not routes.

## Planned donor portal

Not built. The `users` table already has `role = 'donor'` and a nullable `donor_id`. A later login can show that one donor their pledge, the heads and expenses their money funded, and the invoices, without a schema rewrite. Until then, a donor-role account only sees a short notice and can change its password.

## Currency

Amounts are stored as integer **paisa** (1 rupee = 100 paisa), the same minor-unit rule Dubbl uses for cents. The screen shows Pakistani grouping:

- `Rs 2,00,00,000` for 2 crore
- a short form beside large totals, such as `2 Cr` or `1.5 L`

The "today" default on a new expense uses the Asia/Karachi calendar.
