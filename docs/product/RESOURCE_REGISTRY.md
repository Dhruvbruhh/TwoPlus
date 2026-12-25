# TwoPlus Resource Registry

Drafted by OpenCode (deepseek-v4.1-flash-free) from the resource logs, reviewed by Claude. No skill in section 2 is installed.

Checked 2026-12-18 against `RESOURCES.md`, `skills-search.txt`, `all-in-one-pdf.txt` and the `.agents/skills` folder listing. Nothing was installed. URLs, licences, prices and install counts come only from those files; anything they do not state is UNKNOWN. "PDF p." means a page of `all-in-one-pdf.txt` (27 pp.); `RESOURCES.md` cites the real pages of the 44-page original.

## 1. Installed skills (22)

Source: folder listing of `D:/TwoPlus/TwoPlus-repo/.agents/skills`.

| Skill | Purpose |
|---|---|
| 60fps-animation | Smooth 60fps motion patterns for web UI. |
| accessibility | Accessibility review guidance (WCAG-oriented). |
| accessible-animation | Animation that respects reduced-motion and accessibility needs. |
| ascii-animation | ASCII and text-art animation effects. |
| design-taste-frontend | Art direction and taste rules to avoid generic AI UI (maps to taste-skill, PDF p. 8). |
| find-skills | Discover and search agent skills via skills.sh. |
| glassmorphism | Glass visual effects; TwoPlus is glass throughout by design (AGENTS.md). |
| gsap-web | GSAP animation for the web. |
| hallmark | Design skill for new websites and pages that look designed, not generated. |
| improve-animations | Review and polish existing animations. |
| lottie-animation | Lottie animation workflow. |
| micro-interaction | Small feedback and interaction details. |
| netlify-access-control | Netlify access-control configuration; hosting is Vercel per RESOURCES.md, so unused. |
| netlify-caching | Netlify caching configuration; unused on Vercel. |
| netlify-functions | Netlify serverless functions; unused on Vercel. |
| page-transition-animation | Route and page transition animations. |
| playwright-best-practices | Playwright end-to-end testing guidance (repo uses TS Playwright 1.64). |
| skill-inspector | Inspect and review a skill's contents before use. |
| supabase-postgres-best-practices | Postgres schema, RLS, indexing and pooling rules (RESOURCES.md section 3: 524.7K installs, licence not shown). |
| supabase | Supabase guidance for Postgres, Auth and related services. |
| svg-animation | SVG animation techniques. |
| vercel-react-best-practices | React/Next.js performance rules; Next.js-specific rules do not apply to Vite (RESOURCES.md). |

## 2. Proposed skills

All rows: status **proposed, awaiting owner approval**. Not installed. Licence for each: UNKNOWN (not shown in the sources).

| Skill | Installs (skills-search.txt) | Why it fits TwoPlus |
|---|---|---|
| cloudflare/security-audit-skill@security-audit | 155.4K | Multi-phase security audit with verified findings; fits a pre-launch audit of Supabase RLS, auth, Razorpay webhooks and member-app token storage. Same item as PDF p. 16. |
| pbakaus/impeccable@clarify | 81.2K | Copy clarity pass; sharpens labels and microcopy on the owner dashboard and member app. Related to impeccable, already a reference at PDF p. 4. |
| anthropics/knowledge-work-plugins@ux-copy | 6K | UX copy for forms, empty states, error and payment messages across web and member app. |
| owl-listener/designer-skills@form-design | 2.9K | Form design for gym onboarding, member registration, plan and fee forms. |
| owl-listener/designer-skills@error-handling-ux | 3.1K | Error-state UX for failed Razorpay payments, OTP failures and offline check-in. |
| expo/skills@building-native-ui | Not in skills-search.txt; 58.1K shown on skills.sh per RESOURCES.md section 3 | Expo Router navigation, HIG-aligned styling, animations and storage for the Expo SDK 58 member app. |

## 3. Resources adopted or used as reference

Status key: adopted = use now, reference = consult only, rejected = not for TwoPlus. Unmarked cost/licence is UNKNOWN.

### Design, critique, copy

| Name | Source | Purpose for TwoPlus | Status | Reason |
|---|---|---|---|---|
| impeccable | PDF p. 4, p. 8 | Agent critique and audit pass | reference | One-off critique pass; DESIGN.md already sets the rules. |
| taste-skill | PDF p. 4, p. 8 | Art direction for agents | reference | Already installed as design-taste-frontend. |
| anti-slop | PDF p. 4, p. 8 | Filters generic AI UI and copy | reference | Already installed as antislop variants; overlaps impeccable. |
| unslop | PDF p. 4 | Reworks AI-looking UI | rejected | Same job as impeccable. |
| frontend-design (Ilm-Alan) | PDF p. 4 | Frontend aesthetic skill | rejected | Anthropic's official version preferred. |
| ui-ux-pro-max-skill | PDF p. 4 | Cross-platform UI/UX rules | reference | Broad; platform guidelines below are more authoritative. |
| anthropics/skills | PDF p. 4, p. 8 | Official skills incl. webapp-testing, frontend-design | reference | Per-skill verdicts in RESOURCES.md section 3. |
| ponytail | PDF p. 4 | Smallest-change coding discipline | adopted | Already the user's default. |
| skills.sh | PDF p. 4, p. 7 | Skills directory | reference | Discovery only; no install without owner approval. |
| DesignMeter | PDF p. 10 | Scores a design | rejected | Unknown method, not actionable. |
| Refero Styles | PDF p. 10 | DESIGN.md examples | reference | Compare against TwoPlus DESIGN.md. |
| getdesign.md | PDF p. 10 | DESIGN.md collection | reference | Same use as Refero Styles. |
| Design vocabulary prompt | PDF p. 24 | Review prompt: tabular numbers, touch targets, safe areas, layout shift | adopted | Matches fee/count dashboards and member-app safe areas. |
| SaaS UX patterns prompt | PDF p. 24 | Skeletons, empty states, destructive confirms, bulk actions, data table | adopted | Owner-dashboard state checklist. |

### Components, icons, motion, fonts

| Name | Source | Purpose for TwoPlus | Status | Reason |
|---|---|---|---|---|
| shadcn/ui | PDF p. 9 | Base component system | adopted | Repo already has components.json. |
| 21st.dev | PDF p. 9 | React component gallery | reference | Borrow patterns, not dependencies. |
| React Bits | PDF p. 4, p. 9 | Animated React components | reference | Keep motion sparse; FlipCard already in repo per PDF. |
| Magic UI | PDF p. 9 | Animated landing components | reference | Marketing page only. |
| Aceternity UI | PDF p. 9 | Tailwind + Motion components | reference | Marketing page only. |
| HeroUI | PDF p. 9 | React component library | rejected | Second system next to shadcn. |
| daisyUI | PDF p. 9 | Tailwind component classes | rejected | Second system next to shadcn. |
| Bklit UI | PDF p. 9 | Charts and data-viz components | reference | Owner-dashboard chart ideas. |
| Motion | PDF p. 4, p. 9 | React animation library | reference | Only if CSS transitions fall short. |
| GSAP / gsap-skills | PDF p. 4, p. 9 | Pro web animation | rejected | Too heavy for an ops dashboard. |
| react-spring | PDF p. 9 | Physics animation | rejected | Motion covers it. |
| LottieFiles | PDF p. 9 | Lottie animations | reference | Maybe one success state (check-in). |
| Lenis | PDF p. 4, p. 9 | Smooth scroll | rejected | Breaks native scroll expectations in app UI. |
| motionspec | PDF p. 4 | Accessible GSAP/CSS motion, WCAG checks | reference | Reduced-motion idea is useful; the tool is not needed. |
| Lucide | PDF p. 10 | Icon set | adopted | shadcn default; one icon set across web. |
| Satoshi on Fontshare | PDF p. 11 | Font | reference | "Free" printed in PDF; licence terms not checked. |

### Flows, research, marketing galleries

| Name | Source | Purpose for TwoPlus | Status | Reason |
|---|---|---|---|---|
| Mobbin | PDF p. 11, p. 22 | Real app screens and flows | adopted | Pull references for member check-in, renewal, payment. |
| Page Flows | PDF p. 11, p. 22 | Recorded user flows | adopted | Onboarding and checkout flow references. |
| Refero | PDF p. 22 | Web/app UI references | adopted | Owner-dashboard table and filter references. |
| ScreensDesign | PDF p. 22 | App screens | reference | Overlaps Mobbin. |
| Appllama | PDF p. 11, p. 22 | Onboarding and paywalls of top iOS apps | reference | Paywall patterns, less relevant to gym B2B2C. |
| Design research prompt | PDF p. 24 | Pull 5 references per screen before designing | adopted | Cheap habit before each new screen. |
| Landing galleries: Land-book, Lapa Ninja, Siteinspire, One Page Love | PDF pp. 11-12 | Landing page references | reference | Marketing site and gym-owner signup only. |
| landing.love, Dribbble | PDF pp. 11-12 | Animated sites, concept shots | rejected | Animation-heavy or unshipped concepts; wrong tone for gym ops. |

### Security, auth, testing, launch

| Name | Source | Purpose for TwoPlus | Status | Reason |
|---|---|---|---|---|
| OWASP Cheat Sheet Series | PDF p. 16 | Secure coding by topic | adopted | Auth, session and input-validation pages. |
| TruffleHog | PDF p. 16 | Leaked-secret scan | adopted | Scan repo once and in CI (not installed here). |
| security-audit-skill | PDF p. 16 | Multi-phase security audit | reference | Run once before launch if approved. |
| ffuf | PDF p. 16 | Fuzz own app paths | reference | Own staging only. |
| Strix | PDF p. 16 | AI pen-test | reference | Unvetted; own staging only. |
| DeploySafe | PDF p. 16, p. 20 | Re-scan headers every deploy | reference | Security Headers does the core check for free (per RESOURCES.md). |
| Security Headers | PDF p. 25 | CSP / X-Frame-Options check | adopted | Check vercel.json headers on the production URL. |
| Login mistakes checklist (design_with_vinod) | PDF pp. 22-23 | 20 auth flaws: OTP rate limit, token storage, reset reuse | adopted | Audit Supabase OTP flow and mobile token storage. |
| Senior-dev release habits | PDF p. 23 | RLS tested with second account, Sentry, restore test | adopted | Matches PGlite RLS suite; add restore drill. |
| Pen-test checklist (views bypass RLS) | PDF p. 23 | Checks for database views that skip RLS | adopted | Check every view for security_invoker. |
| App Store review checklist | PDF p. 23 | Rejection risks: delete account, demo login | adopted | Member app needs delete-account and reviewer demo login. |
| Launch polish prompt | PDF p. 19, p. 23 | 404, meta, OG, empty/error states, no "Vite" tab title | adopted | Web launch checklist. |
| One week after launch | PDF p. 20, p. 23 | Index check, Clarity, schema, form tests | reference | Marketing site only. |
| SEO priorities | PDF p. 24 | Crawl, links, mobile, schema, speed, sitemap | reference | Marketing site; app pages should be noindex. |
| Google Search Console | PDF p. 13 | Index and sitemap | adopted | For the marketing domain. |
| Resend add-a-domain | PDF p. 13, p. 24 | SPF/DKIM/DMARC setup | reference | Use only if Resend sends receipts or reminders. |
| mail-tester | PDF p. 26 | Check email authentication | reference | Once after DNS setup. |
| Microsoft Clarity | PDF p. 20, p. 25 | Heatmaps, session replay | rejected | Member PII in replays; marketing-site reference only. |
| Better Auth | PDF p. 2 | TS auth library | rejected | Supabase Auth already in place. |
| Sentry | PDF p. 2 | Error tracking and performance | adopted | Web + Expo crash reporting; check plan cost first. |
| PostHog | PDF p. 2 | Analytics, flags | reference | Later, after consent design. |
| scorebadge / Page Audit | PDF p. 13 | Free site scores | rejected | Lighthouse/web.dev give the same data with a known method. |
| webapp-testing skill | PDF p. 7 | Playwright testing of local app (localhost:5173) | reference | Python-based; repo uses TS Playwright. |
| record-browser-gif | PDF p. 7 | Playwright video recording | adopted | Turn on video-on-failure in playwright.config.ts. |

### Web-verified resources (not in the PDF)

| Name | Source | Purpose for TwoPlus | Status | Reason |
|---|---|---|---|---|
| Expo EAS Update intro | https://docs.expo.dev/eas-update/introduction/ | OTA JS/asset updates | reference | Ship JS fixes without store review; native/SDK changes need a new build; billing amounts not on page. |
| Expo EAS Update setup | https://docs.expo.dev/eas-update/getting-started/ | eas update:configure, channels | adopted | Add preview/production channels; test preview before production. |
| Expo Router auth | https://docs.expo.dev/router/advanced/authentication/ | Stack.Protected with a session guard | adopted | Guard member screens on SDK 58; test that signed-out deep links are blocked. |
| Android accessibility | https://developer.android.com/guide/topics/ui/accessibility/apps | 48x48dp touch targets, contrast 4.5:1 / 3:1, labels | adopted | Audit member-app buttons for 48dp min; add hitSlop to small icons; examples are Compose. |
| React Native accessibility | https://reactnative.dev/docs/accessibility | accessibilityLabel/Role/State/LiveRegion | adopted | Label icon-only buttons; announce check-in success via live region. |
| React Native DevTools | https://reactnative.dev/docs/react-native-devtools | Console, network, perf, memory, profiler | reference | Profile member list renders and memory; Suspense panel needs RN 0.90+ (repo is 0.88.1). |
| Android Macrobenchmark | https://developer.android.com/topic/performance/benchmarking/macrobenchmark-overview | Startup and frame timing on device | reference | Measure cold start on a low-end Android; needs Gradle module, real device and profileable build. |
| Maestro | https://docs.maestro.dev/ | YAML mobile/web UI flows | reference | Candidate flows: OTP login, check-in, view plan; page silent on RN/Expo support, cloud pricing UNKNOWN. |
| Supabase RLS guide | https://supabase.com/docs/guides/database/postgres/row-level-security | Policies per operation, security_invoker views (PG15+), index policy columns | adopted | Add PGlite tests: every view has security_invoker; policy columns indexed. |
| Supabase DB testing | https://supabase.com/docs/guides/database/testing | pgTAP via supabase test db, or client-side tests | reference | Port a few PGlite RLS cases to pgTAP against real Supabase. |
| Supabase auth rate limits | https://supabase.com/docs/guides/auth/rate-limits | OTP 1 per 60s per user, per-IP OTP limit, built-in email 2/hour | adopted | Use custom SMTP in production; test OTP resend cooldown in UI. |
| Postgres row security | https://www.postgresql.org/docs/current/ddl-rowsecurity.html | Owner bypass, FORCE RLS, BYPASSRLS | adopted | Decide FORCE RLS on tenant tables; test owner role in PGlite; PostgreSQL Licence (not shown on page); page is PG 19 docs. |
| WCAG 2.2 SC 2.5.8 | https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html | 24x24 CSS px minimum, AA | adopted | Playwright check: dashboard interactive elements >= 24px; free (W3C); spacing and inline-link exceptions apply. |
| axe-core | https://github.com/dequelabs/axe-core | Automated a11y engine, WCAG 2.0-2.2 | adopted | Add axe scan to key Playwright pages; MPL-2.0; page states it finds about 57% of WCAG issues. |
| Playwright accessibility testing | https://playwright.dev/docs/accessibility-testing | @axe-core/playwright usage | adopted | One a11y spec per main web route; many issues still need manual testing. |
| web.dev Core Web Vitals | https://web.dev/articles/vitals | LCP <= 2.5s, INP <= 200ms, CLS <= 0.1 at p75 | adopted | Set budgets for owner dashboard on mid-range Android Chrome; free docs. |
| Razorpay test cards | https://razorpay.com/docs/payments/payments/test-card-details/ | Test cards including failure cases | adopted | Playwright test: success and failure card paths in test mode; test keys only. |
| Razorpay test vs live mode | https://razorpay.com/docs/payments/dashboard/test-live-modes/ | Sandbox and separate keys | adopted | Assert prod build never loads test key and vice versa. |
| Razorpay webhooks | https://razorpay.com/docs/webhooks/ | Verify X-Razorpay-Signature, dedupe by x-razorpay-event-id, 24h retries | adopted | Store event id unique in DB; test duplicate webhook is a no-op. |
| OWASP MASVS | https://mas.owasp.org/MASVS/ | Mobile security controls (STORAGE, AUTH, NETWORK, PRIVACY) | reference | Check member-app token storage (secure store, not AsyncStorage); pick L1 controls; licence UNKNOWN. |
| GST e-Invoice portal | https://einvoice1.gst.gov.in/ | IRN + signed QR for B2B invoices | reference | Member receipts are B2C; only add IRN if gym owners invoice businesses; threshold UNKNOWN; free gov portal. |

Failed checks (2026-12-18, from RESOURCES.md): Expo accessibility guide (404), Apple HIG accessibility/buttons/design tips (unreadable, so iOS target size is UNKNOWN), MeitY data-protection page (403, DPDP status UNKNOWN), GST e-invoice tutorial (404). No official gym-operations source was found.

### Rejected as off-scope (one line per category)

| Category | Source | Status | Reason |
|---|---|---|---|
| Agent harnesses and orchestration | PDF pp. 1-2 | rejected | Building and running AI agents is not part of a gym SaaS. |
| Lead gen, CRM, outreach and agency tools | PDF pp. 13-15 | rejected | Sales and agency work for finding clients, not gym management. |
| Scrapers | PDF p. 15 | rejected | No scraping need in the product. |
| Free/cheap LLM API resellers | PDF p. 15 | rejected | Untrusted; PDF itself warns never to send client data or secrets through them. |
| Video, audio and anime tools | PDF pp. 11-12 | rejected | Content production, not gym operations. |
| 3D, WebGL and creative coding | PDF pp. 5-6 | rejected | No 3D surface in web dashboard or member app. |
| Job boards and career tools | PDF pp. 17-18 | rejected | Not product-relevant. |
| Learning, DSA and system-design lists | PDF pp. 16-17 | rejected | Study material, not a product resource. |

## Install log, 2026-12-18 (owner approved)

Installed to `.claude/skills` with `npx skills add <repo> -s <skill> -p -a claude-code --audit --copy` (no `-y`):

| Skill | skills.sh audit | Result |
|---|---|---|
| cloudflare/security-audit-skill@security-audit | not shown in output | Installed |
| anthropics/knowledge-work-plugins@ux-copy | Safe, 0 alerts, low risk | Installed |
| owl-listener/designer-skills@form-design | Safe, 0 alerts, low risk | Installed |
| owl-listener/designer-skills@error-handling-ux | Safe, 0 alerts, low risk | Installed |
| expo/skills@expo-native-ui | Safe, 0 alerts, low risk | Installed in place of `building-native-ui`, which the repo no longer ships |
| pbakaus/impeccable@impeccable | 1 alert (gptAnomaly), critical risk | Reinstalled on the owner's instruction, risk accepted. First removed because `clarify` is now folded into one large `impeccable` skill whose files tell the agent to run its script without asking and offer `npx -y` hook installs. That conflicts with this project's ask-before-install rule. |
