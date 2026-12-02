# Deploy the web CRM to Cloudflare Pages

The CRM already uses @cloudflare/vite-plugin, so it deploys as a Cloudflare **Worker** (static assets + SPA handling) via `wrangler deploy`. Supabase stays; mobile unaffected.
Pages. The **Supabase backend stays** — Postgres, RLS, RPCs, auth and storage
have no Cloudflare equivalent, so the app on Pages still talks to Supabase. The
**mobile app is unaffected**.

## What is already in the repo

- `public/_redirects` — SPA fallback (`/* /index.html 200`) so deep links work.
- `public/_headers` — the CSP and security headers ported from `vercel.json`.
- Build: `npm run build` → `dist/` (Vite copies `public/` into `dist/`).

## One-time setup (owner)

1. Create a Cloudflare account and a Pages project (dashboard, or the CLI below).
2. Set the two build-time env vars in the Pages project (both are public-safe —
   the anon key is meant to ship to browsers):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. In Supabase → Authentication → URL Configuration, add the new Pages URL
   (e.g. `https://twoplus-crm.pages.dev` and the custom domain) to the allowed
   redirect URLs, so sign-in/reset links resolve.

## Deploy

Direct upload (simplest). Run these yourself — deploying needs your Cloudflare
login; it is not done from this session.

```bash
npm run build
npx wrangler login
npx wrangler deploy
```

Or connect the Git repo in the Cloudflare Pages dashboard with:
- Build command: `npm run build`
- Build output directory: `dist`
- the two `VITE_` env vars above.

## After it is live

- Point the production domain at Pages (DNS in Cloudflare).
- Remove the Vercel deployment only once Pages is verified and the domain has
  moved — keep `vercel.json` until then as the rollback.

## Not included

- No Supabase migration. The database is unchanged.
- No account creation, no credentials entered, and no deploy performed from this
  session.
