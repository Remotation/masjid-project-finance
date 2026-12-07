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

The database layer is **Drizzle**, which is Dubbl's ORM (the same role as Prisma). Point `DATABASE_URL` at Neon, Supabase Postgres, or any other hosted Postgres.

## What the committee can do

- **Heads** — Masjid, Masjid Extension, Jamaat Khana, Complex, Smart Kitchen, and Offices are seeded. Masjid starts at Rs 2 crore and Jamaat Khana at Rs 3 crore; those figures are placeholders and can be edited. Other heads start at zero. Add or rename heads at any time.
- **Donors** — name, phone, email, notes, and a pledged amount. Each donor shows pledged, used (expenses funded by them), and remaining.
- **Expenses** — head, donor, amount, date, description, vendor, invoice upload (PDF or image), and whether the invoice is cleared (paid). Edit, delete, and toggle cleared. View or download the invoice.
- **Balances** — a head's remaining budget is its budget minus its expenses. The overview shows totals, pledge totals, and cleared versus not-cleared amounts, with a progress bar and an over-budget warning.
- **Lists** — filter expenses by head, donor, cleared status, and date range, then export the same rows to CSV.
- **Access** — email and password. One admin is seeded from environment variables. There is no public registration.

An expense counts against the head and the pledge as soon as it is saved. Clearing the invoice records that it has been paid; it does not remove the expense from the totals.

## Local setup

Requirements: Node.js 20 or newer, and PostgreSQL 14 or newer.

```bash
cp .env.example .env
# Edit DATABASE_URL, AUTH_SECRET, ADMIN_EMAIL, and ADMIN_PASSWORD.

npm install
npm run db:setup   # migrate, then seed heads and the admin user
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

A local Postgres database is enough for development:

```bash
createuser masjid --pwprompt
createdb masjid_finance --owner=masjid
```

Then set:

```bash
DATABASE_URL="postgresql://masjid:YOUR_PASSWORD@localhost:5432/masjid_finance"
```

Invoice uploads use the local disk (`LOCAL_UPLOAD_DIR`, default `./data/invoices`) until Blob or S3 credentials are set. That directory is gitignored.

### Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Next.js development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run db:migrate` | Apply `drizzle/0000_init.sql` (safe to re-run) |
| `npm run db:seed` | Create the admin if missing, and insert any missing heads |
| `npm run db:setup` | Migrate, then seed |
| `npm test` | Rupee formatting and balance arithmetic |

Seeding does not overwrite an existing admin password or an existing head budget. To change the password, update the user in the database (or delete that user and seed again).

## Environment variables

Every variable is listed in [`.env.example`](.env.example).

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection string. On Neon or Supabase, use the **pooled** URL. |
| `AUTH_SECRET` | Yes | Random secret for the session cookie. `openssl rand -base64 32` |
| `ADMIN_EMAIL` | Yes, for seed | Committee login email. |
| `ADMIN_PASSWORD` | Yes, for seed | At least 8 characters. Used only when that email does not exist yet. |
| `ADMIN_NAME` | No | Display name. Defaults to `Qutbi Committee`. |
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
2. Create a Postgres database (Neon and Supabase both work) and copy the pooled connection string into `DATABASE_URL`.
3. Create a Blob store (Vercel → Storage → Blob) and connect it so `BLOB_READ_WRITE_TOKEN` is available. Alternatively set the `S3_*` variables for Supabase Storage or another S3-compatible bucket.
4. Set `AUTH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optionally `ADMIN_NAME`.
5. Override the build command so the schema and seed run before Next.js builds:

   ```bash
   npm run db:setup && next build
   ```

   `db:setup` is idempotent. Later builds will not reset budgets or the admin password.
6. Deploy. The production URL's `/login` page is the committee sign-in.

Vercel functions need the Node.js runtime (the default for these routes). Invoice uploads through server actions are limited to about 4.5 MB on the Vercel request body even though the app allows 8 MB locally. Larger invoices should be compressed, or uploaded through Blob's client upload if you extend storage later.

## Currency

Amounts are stored as integer **paisa** (1 rupee = 100 paisa), the same minor-unit rule Dubbl uses for cents. The screen shows Pakistani grouping:

- `Rs 2,00,00,000` for 2 crore
- a short form beside large totals, such as `2 Cr` or `1.5 L`

The "today" default on a new expense uses the Asia/Karachi calendar.
