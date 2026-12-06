# Intimus

Storefront and checkout frontend for the printed book *Intimus*, by Evanio Vale. The product details currently configured in the UI are R$ 69.90, 178 pages, 14 × 21 cm, Offset 90 g/m² paper, and paperback cover.

## Local setup

1. Install Node.js 22 or newer.
2. Copy `.env.example` to `.env` and set the Supabase project URL and publishable/anon key.
3. Install dependencies with `npm install`.
4. Start the local app with `npm run dev`.

The Supabase URL and publishable key are intended for browser use. Provider credentials and Supabase secret keys belong only in Edge Function secrets.

## Checks

```sh
npm run lint
npm test
npm run build
```

## Routes

- `/` — Intimus product storefront.
- `/checkout` — buyer details, shipping quote and the existing PIX flow.
- `/admin` — administrative panel; access depends on Supabase Auth and database policies.
- `/instituto` — existing Instituto Acesso Global informational site.

## Backend and production status

The current Git repository does not include the Supabase Edge Functions, database migrations, or RLS policies called by the frontend. See [`supabase/README.md`](supabase/README.md) for the recovery requirements. The app is not production-ready until that backend contract is restored and reviewed, the shipping parcel is confirmed, the stock receipt is recorded, provider sandbox flows are verified, and production settings are deliberately configured.

No deployment or real charge is performed by these local commands.
