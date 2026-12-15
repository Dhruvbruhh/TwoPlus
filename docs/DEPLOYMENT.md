# Deployment

The Worker deploy steps and the Cloudflare setup are in
`DEPLOY-CLOUDFLARE.md`. This page is the short ordered list.

## 1. Apply migrations

The owner applies `0026` to `0036` to the Supabase project. This needs the
database credentials and an access token, which are not on this machine.

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push
```

Take a logical dump first. Steps and checks are in `OPERATIONS.md` and
`MIGRATION-CHECKLIST.md`.

## 2. Set Worker secrets

```bash
npx wrangler secret put RAZORPAY_KEY_ID
npx wrangler secret put RAZORPAY_KEY_SECRET
npx wrangler secret put RAZORPAY_WEBHOOK_SECRET
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_ANON_KEY
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
```

Without these, the `/api/payments` routes return
`503 payments_not_configured`. The site still serves.

## 3. Build and deploy

```bash
npm run build
npx wrangler deploy
```

The build reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from
`.env.local` or the shell. Both are public-safe.

## 4. Point the domain

Custom domain `twoplus.fit` is not yet attached to the Worker. `wrangler.jsonc`
has no route for it. The old DNS records must be removed first, then the domain
is added to the Worker in the Cloudflare dashboard. Keep the old host until the
new one is verified.

## 5. After deploy

- Open `/api/payments/config`. It should report `razorpay: true` when secrets
  are set.
- Send one Razorpay sandbox webhook and replay it. The second delivery must
  return `duplicate` and write no payment.
- Confirm sign-in works from the deployed URL. Add that URL to Supabase
  Authentication redirect URLs.
