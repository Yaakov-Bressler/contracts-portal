# Contracts portal (demo)

Contracts database for a multi-facility care operator. AP checks invoices against contracted rates; legal reviews status, notes and renewal deadlines.

**Demo only.** All data is fictional and kept in the browser (localStorage). Sign-in is a role picker, not real authentication.

## Run
```
npm install
npm run dev                 # local dev server
SINGLEFILE=1 npm run build  # one self-contained dist/index.html
npm run build               # normal static build in dist/ (GitHub Pages, any static host, custom domain)
```

## Model
Organization → facilities → service lines (SNF, ALF, IRF…). Vendors are shared. A contract has one counterparty (vendor), covers one or many facilities (optionally a single service line), and has zero or more price terms (rate, unit, frequency, monthly cap, yearly escalator, optional facility-specific override).

## Next steps for production
Swap `src/store.tsx` for a backend (e.g. Supabase: Postgres + auth + row-level security by role + private storage for signed PDFs).
