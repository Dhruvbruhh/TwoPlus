# TASKS: feat/product-upgrade

One commit per stage. Gate for every stage: web `npx tsc -b`, `npm run lint`, `npm run test:unit`, `npx vite build` (and the app's `npx tsc --noEmit` + `npm test` when `mobile/` changes), all exit 0; browser check at 1280x720 and 375x812 in demo/sample mode with 0 uncaught console errors and 0 failed 4xx/5xx requests on the affected screens.

## Stage 0: carry over uncommitted work
- [x] Commit work already done on `premium-ux-pass` before this run (landing flow-field backdrops, B&W favicon/app icons, iOS test workflow) plus SPEC.md and TASKS.md. The profile hub is held for Stage 4.
- Verification Proof: `npx tsc -b` exit 0; `npm run lint` exit 0 (warnings only); `npm run test:unit` 56 pass / 0 fail; `npx vite build` exit 0. Landing already verified live on twoplus.fit (deploy 1f187560) with 0 page errors.

## Stage 1: CRM visual foundation (main app interface)
Scope: `src/index.css` token block, glass/backdrop rules, pill radii, uppercase labels.
- [x] Done when: no element inside `.app` has a computed `backdrop-filter` other than `none`; body has no background image; buttons and badges have border-radius at most 10px; Overview heading contrast at least 4.5:1 in light and dark; focus ring visible on rail links.
- Verification Proof: `npx tsc -b` 0, `npm run lint` 0, `npm run test:unit` 56/0, `npx vite build` 0. Browser, `/demo?role=owner` at 1280x720 and 375x812: 0 elements with backdrop-filter, body background-image `none`, max button/badge radius 6px, 0 uppercase-transformed elements, h1 contrast 17.85:1 light / 15.84:1 dark, rail link focus-visible outline 2px solid, no horizontal scroll at 375, 0 console errors, 0 resource responses >= 400. Note: the in-app browser throttles animation frames, so screenshots can catch the heading mid-fade; computed opacity reads 1 once frames run.

## Stage 2: Needs attention, one row per member (core user journey)
Scope: `src/lib/attention.ts`, its renderer, new `tests/attention.test.mjs`.
- [x] Done when: a member with dues and an expiring membership produces one item that names both and offers both actions (the more urgent reason leads); unit test proves it; demo Overview shows Kabir Nair once.
- Verification Proof: `npx tsc -b` 0, `npm run lint` 0, `npm run test:unit` 59/0 (3 new in `tests/attention.test.mjs`), `npx vite build` 0. Browser at 1280x720: Needs attention count 19 to 17, 0 duplicate names in the 12 visible rows; Kabir Nair row reads "Payment is overdue · membership ends in 3 days · Annual · ₹12,000" with Renew, Record payment, WhatsApp; Record payment opens "Settle payment" prefilled for Kabir, Escape closes it. At 375x812 the row fits without overflow, no horizontal scroll. 0 console errors, 0 responses >= 400.

## Stage 3: Member directory scannability (search and navigation)
Scope: members directory view and its CSS.
- [x] Done when: full member names are never truncated at 1280 and 375; a full directory page (10 members, the app's page size; the original "12" assumed no paging) is visible in one 1280x720 screen; existing search, select and actions still work in demo.
- Verification Proof: `npx tsc -b` 0, `npm run lint` 0, `npm run test:unit` 59/0, `npx vite build` 0. Browser 1280x720 `/app/people/members` (demo): 10 of 10 cards fully in the viewport with the grid at the top (was about 8, cut off), 4 columns, 0 truncated names, 0 overflowing card faces, 0 overflowing action rows. Search "kabir" leaves only Kabir Nair; checkbox gives "1 selected"; flip changes the label to "show card"; next page shows "Showing 11-20 of 40 members"; Profile opens the member profile drawer. 375x812: 1 column, 0 truncated names, no horizontal scroll. 0 console errors, 0 responses >= 400. "View profile" is now the accessible name ("View profile for <name>") behind a visible "Profile" label, so `tests/owner-journey.spec.ts` selectors still match.

## Stage 4: Member app account hub (onboarding and account/settings)
Scope: `mobile/app/(tabs)/profile.tsx`, `mobile/app/(tabs)/me.tsx`, `mobile/app/(tabs)/_layout.tsx`, `mobile/tests/localdata.test.mjs`.
- [x] Done when: every hub row opens its own page or the appearance sheet; back returns to the hub; sign out, export and typed DELETE flow unchanged; app tests pass.
- Verification Proof: `cd mobile && npx tsc --noEmit` 0, `npm test` 110/0 (the profile structure assertions in `localdata.test.mjs` were rewritten for the hub: they now check `pathname: "/me"` and `<BackButton label="You" />` instead of the old pane switcher; none were deleted). Web gate unchanged (tsc 0, lint 0, unit 59/0, build 0). Browser 375x812, Expo web on 127.0.0.1:8082 in sample mode (no real account): You tab shows the hub (stats 12 / 02 / 10, pass card, grouped rows with values); "Payments and invoices" goes to `/me?section=payments`, "< You" returns to `/profile`; Appearance opens the sheet (colour, Solid/Glass, mode), Done closes it; "Account settings" goes to `/me?section=account` with Export, Withdraw consent and Delete account (delete not exercised). Known console error, pre-existing and web-preview only: CORS block on `https://twoplus.fit/api/payments/config` from origin 127.0.0.1:8082; native builds do not apply CORS.

## Stage 5: Member app type and buttons (member app interface)
Scope: `mobile/src/components/ui.tsx`, `mobile/src/lib/theme.ts`.
- [x] Done when: no `T` caption or label renders in a monospace family; primary and secondary buttons use `radius.md`; sample-mode screens render without layout breaks.
- Verification Proof: `cd mobile && npx tsc --noEmit` 0, `npm test` 110/0; repo `npm run lint` 0. Browser 375x812, Expo web 127.0.0.1:8082 sample mode, a DOM audit of every visible text node and every wide button on Login, Today, Train, Classes, Food and You: 0 text with letters or digits in a monospace family (the only monospace left is the decorative ASCII logo on Login), 0 buttons whose radius is half their height, no horizontal scroll. Number variants keep alignment with `tabular-nums`. Circular icon buttons, avatars, dots and progress tracks stay round on purpose. Console: only the known CORS error from Stage 4.

## Stage 6: Marketing site and responsive polish
Scope: `src/pages/Marketing.tsx`, `src/pages/landing.css`.
- [ ] Done when: no italic accent spans in headlines, no pill buttons, no monospace labels, no purple/indigo gradient fields; page renders at 1280 and 375 with no horizontal scroll and 0 console errors.
- Verification Proof:
