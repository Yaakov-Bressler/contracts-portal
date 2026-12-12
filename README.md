# Contracts portal

Contracts database for a multi-facility care operator, built around a financial focus:

- **AP** checks each invoice against the contract rate in force on the invoice date (escalators, caps, facility-specific rates) and logs mismatches.
- **Legal** sees every contract filed by facility, group and type, with lapsed contracts, notice deadlines and a recorded renew / renegotiate / terminate decision.
- **Admin** manages facilities, vendors and users, and imports records from the previous documentation tool.

> **Current state: demo.** All data is fictional and lives in the browser (localStorage). Sign-in is a role picker. See *Going to production* below.

## Run locally

```bash
npm install
npm run dev                  # http://localhost:5173
npm run build                # static site in dist/
SINGLEFILE=1 npm run build   # one self-contained dist/index.html (for emailing)
```

## Deploy

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`. In the repo go to **Settings > Pages > Source: GitHub Actions**. (Pages on a private repository needs a paid GitHub plan; any static host such as Netlify, Vercel or Cloudflare Pages works the same way.)

Hash-based routing and a relative base path mean the build works unchanged on any host or path. To move to a custom domain later, add it under Settings > Pages (or the host's domain settings) and point a DNS CNAME at it. No code changes are needed.

## Data model

`src/types.ts`, `src/taxonomy.ts`, and the production schema in `supabase/schema.sql`.

- **Organization > entities** (facility, dialysis, home care, hospice, corporate) **> service lines** (SNF, ALF, IRF...).
- **Contract types** grouped as in the current system (Clinical Agreements, Physicians, Dietary, Maintenance, Leased Equipment, Software, Utilities, Transfer & Affiliation, Other), each with its own fields. Some types are *required* per facility, and gaps are flagged.
- **Vendors** are one shared record with merged aliases (old spellings).
- **Contracts** have one vendor, cover one or many entities (master agreements), optionally a single service line, and have zero or more **price terms**: rate, unit, frequency, expected quantity, monthly cap, yearly escalator, and an optional facility-specific override.
- **Invoice checks** and **notes** are kept as an audit trail.

## Going to production

1. Create a Supabase project (free tier is enough to start) and run `supabase/schema.sql`. It creates the tables, row-level security by role (admin / ap / legal), a private `contracts` storage bucket for signed PDFs, and a profile row for each new user.
2. Replace `src/store.tsx` (the in-browser demo store) with Supabase queries using `@supabase/supabase-js` (already installed), configured by `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Replace the role picker with Supabase Auth email sign-in, and invite staff. New users default to `ap` until an admin changes their role.
4. Import existing records: export each contract type from the current tool, load facilities and vendors (merging aliases), then contracts and price terms, and review anything whose unit or escalator couldn't be parsed.
