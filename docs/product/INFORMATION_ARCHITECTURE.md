# TwoPlus Information Architecture

Drafted by OpenCode (deepseek-v4.1-flash-free), then spot-checked by Claude against the code (role table against `src/lib/access.ts`; token values against `src/index.css` and `mobile/src/lib/theme.ts`).

## Web routes

All web routes are declared in `src/router.tsx:76-129`.

### Public paths (no `RequireAuth` wrapper)

| Path | Surface | Notes | Source |
|---|---|---|---|
| `/` | Marketing | Public front door | `src/router.tsx:95` |
| `/login` | Login | Public sign-in page; also links to owner and coach demos | `src/router.tsx:77`, `src/pages/Login.tsx:368-374` |
| `/signup` | Signup | Public registration page | `src/router.tsx:78` |
| `/join` | Join | Public staff invite acceptance page | `src/router.tsx:79-80` |
| `/forgot-password` | ForgotPassword | Public password reset request page | `src/router.tsx:81` |
| `/reset-password` | ResetPassword | Public password reset page | `src/router.tsx:82` |
| `/privacy` | Privacy | Public policy page | `src/router.tsx:96` |
| `/terms` | Terms | Public terms page | `src/router.tsx:97` |
| `/delete-account` | DeleteAccount | Public account deletion page | `src/router.tsx:98` |
| `/admin` | Redirect | Redirects to `/super-admin` | `src/router.tsx:85` |
| `/super-admin` | SuperAdmin | Public path with internal guard: no session goes to `/login`, non-super-admin goes to `/app` | `src/router.tsx:83`, `src/pages/SuperAdmin.tsx:552-553` |
| `*` | NotFound | Catch-all 404 page | `src/router.tsx:128` |

### Demo and session-gated paths

| Path | Surface | Notes | Source |
|---|---|---|---|
| `/demo` | Dashboard | Wrapped in `RequireAuth`; visitor demo creates a demo session from `?role=owner` or `?role=coach` | `src/router.tsx:102-109`, `src/lib/auth.tsx:26-28`, `src/lib/demo.ts:58-72`, `src/lib/demo.ts:102-119` |
| `/onboarding` | Onboarding | Requires a session and no existing organization; existing org redirects to `/app` | `src/router.tsx:86-93`, `src/router.tsx:59-68` |
| `/home` | HomeRedirect | Requires a session; redirects to the member app or staff workspace | `src/router.tsx:99`, `src/router.tsx:42-55` |
| `/member` | Member | Requires a session | `src/router.tsx:100` |
| `/app` | Redirect | Requires a session; redirects to `/app/overview/overview` | `src/router.tsx:111-117` |
| `/app/:category/:module` | Staff workspace | Requires a session; users without an organization redirect to `/onboarding` | `src/router.tsx:120-126`, `src/router.tsx:134-138` |

## Workspace tree: `/app/<category>/<module>`

`pathFor` builds `/app/{category.id}/{item.id}` (`src/lib/navigation.ts:126-129`). `App.tsx` resolves the active module from the `:module` URL parameter (`src/App.tsx:397-405`).

### Overview (category id `overview`)

- `overview/overview`: Workspace home; owner sees `SummaryBoard`, trainer sees `CoachHome` (`src/lib/navigation.ts:25-30`, `src/App.tsx:2121-2126`, `src/App.tsx:2155-2163`).

### People (category id `people`)

- `people/members`: Member directory with search, filters, member cards, add member, and CSV import (`src/lib/navigation.ts:31-39`, `src/App.tsx:107`, `src/App.tsx:2045-2050`, `src/App.tsx:2193-2218`).
- `people/trainers-staff`: Staff directory, add employee, and staff invites (`src/lib/navigation.ts:37`, `src/App.tsx:112`, `src/App.tsx:331-336`, `src/App.tsx:2612-2616`).

### Operations (category id `operations`)

- `operations/attendance`: Member check-ins and floor activity; action is Check in member (`src/lib/navigation.ts:40-48`, `src/App.tsx:289-295`).
- `operations/branches`: Branch list and Add branch action (`src/lib/navigation.ts:46`, `src/App.tsx:366-372`).

### Schedule (category id `schedule`)

- `schedule/classes-pt`: Classes and PT schedule with bookings and waitlist (`src/lib/navigation.ts:49-58`, `src/App.tsx:296-302`, `src/App.tsx:1286-1305`).
- `schedule/workouts`: Create workout plans and assign them to members (`src/lib/navigation.ts:55`, `src/App.tsx:345-350`, `docs/FLOW_MAP.md:35`).
- `schedule/diet-nutrition`: Create diet plans and assign them to members (`src/lib/navigation.ts:56`, `src/App.tsx:352-358`, `docs/FLOW_MAP.md:37`).

### Communication (category id `communication`)

- `communication/reminders`: In-app reminder list and Create reminder action; reminders are not sent by SMS, email, or push (`src/lib/navigation.ts:59-66`, `src/App.tsx:359-365`, `src/App.tsx:1899-1900`).

### Finance (category id `finance`)

- `finance/payments`: Track collections, outstanding dues, and receipts; action is Record payment (`src/lib/navigation.ts:67-79`, `src/App.tsx:317-323`).
- `finance/close-day`: Count the cash drawer and compare it with recorded day entries (`src/lib/navigation.ts:73`, `src/App.tsx:114`, `src/App.tsx:2109-2111`).
- `finance/memberships`: Membership plans; action is Create plan and rows have Edit (`src/lib/navigation.ts:74`, `src/App.tsx:110`, `src/App.tsx:2610`).
- `finance/invoices`: Raise invoices and track what is owed (`src/lib/navigation.ts:75`, `src/App.tsx:324-330`).
- `finance/expenses`: Record and list expenses (`src/lib/navigation.ts:76`, `src/App.tsx:338-344`).
- `finance/payroll`: Monthly salaries from draft to paid; open to owner and finance only (`src/lib/navigation.ts:77`, `src/App.tsx:113`, `src/lib/access.ts:24-25`, `docs/PANELS.md:32-33`).

### Growth (category id `growth`)

- `growth/enquiries`: Lead enquiries with Add enquiry and lead funnel view (`src/lib/navigation.ts:80-89`, `src/App.tsx:303-309`, `src/App.tsx:2105-2107`).
- `growth/follow-ups`: Follow-up list with Log follow-up action (`src/lib/navigation.ts:86`, `src/App.tsx:310-316`).
- `growth/reports`: Monthly performance table plus attendance by day, with CSV exports (`src/lib/navigation.ts:87`, `src/App.tsx:109`, `src/App.tsx:2495-2607`, `docs/PANELS.md:34-35`).

### Settings (category id `settings`)

- `settings/settings`: Gym details and appearance; owner can edit, other roles are view only (`src/lib/navigation.ts:90-101`, `src/App.tsx:115`, `src/App.tsx:3037-3050`, `src/App.tsx:3132-3141`).
- `settings/access-roles`: Workspace roster and role access; Change role action is owner-only in the write map (`src/lib/navigation.ts:96`, `src/App.tsx:373-379`, `src/App.tsx:1404-1415`, `src/App.tsx:1745`).
- `settings/member-app`: Share the member app sign-in link or code; members see their own membership, payments, workouts, diet, and classes (`src/lib/navigation.ts:97`, `src/App.tsx:3016-3034`).
- `settings/manual`: Workspace manual covering setup, daily modules, and limits (`src/lib/navigation.ts:98`, `src/App.tsx:105-106`, `src/App.tsx:2091`).

## Role visibility by category

Organization roles are `owner`, `manager`, `trainer`, `receptionist`, and `finance` (`src/lib/types.ts:3-8`). Navigation keeps a category only when at least one item is visible to the role (`src/App.tsx:1196-1199`). Opening a disallowed module redirects to the default module (`src/App.tsx:1187-1194`).

| Category | Owner | Manager | Trainer | Receptionist | Finance | Source |
|---|---|---|---|---|---|---|
| Overview | Overview | Overview | Overview | Overview | Overview | `src/lib/navigation.ts:25-30`, `src/lib/access.ts:11-29` |
| People | Members, Trainers & staff | Members, Trainers & staff | Members | Members, Trainers & staff | Members, Trainers & staff | `src/lib/navigation.ts:31-39`, `src/lib/access.ts:11-29` |
| Operations | Attendance, Branches | Attendance, Branches | Attendance | Attendance, Branches | Attendance, Branches | `src/lib/navigation.ts:40-48`, `src/lib/access.ts:11-29` |
| Schedule | Classes & PT, Workouts, Diet & nutrition | Classes & PT, Workouts, Diet & nutrition | Classes & PT, Workouts, Diet & nutrition | Classes & PT, Workouts, Diet & nutrition | Classes & PT, Workouts, Diet & nutrition | `src/lib/navigation.ts:49-58`, `src/lib/access.ts:11-29` |
| Communication | Reminders | Reminders | Reminders | Reminders | Reminders | `src/lib/navigation.ts:59-66`, `src/lib/access.ts:11-20` |
| Finance | Payments, Close day, Memberships, Invoices, Expenses, Payroll | Payments, Close day, Memberships, Invoices, Expenses | none | Payments, Memberships, Invoices, Expenses | Payments, Close day, Memberships, Invoices, Expenses, Payroll | `src/lib/navigation.ts:67-79`, `src/lib/access.ts:22-29` |
| Growth | Enquiries, Follow-ups, Reports | Enquiries, Follow-ups, Reports | none | Enquiries, Follow-ups, Reports | Enquiries, Follow-ups, Reports | `src/lib/navigation.ts:80-89`, `src/lib/access.ts:11-29` |
| Settings | Settings, Access & roles, Member app, Workspace manual | Settings, Access & roles, Member app, Workspace manual | Workspace manual | Settings, Access & roles, Member app, Workspace manual | Settings, Access & roles, Member app, Workspace manual | `src/lib/navigation.ts:90-101`, `src/lib/access.ts:11-29` |

Role rules in code: Payroll is limited to owner and finance; Close day is limited to owner, manager, and finance; trainer is limited to the trainer allowlist; all other roles pass the remaining checks (`src/lib/access.ts:11-29`).

Discrepancy note: `docs/PANELS.md:42-44` says settings is removed from the coach navigation. Code still shows the Settings category to a trainer because `Workspace manual` is in the trainer allowlist (`src/lib/access.ts:19`) and the category remains when one item is visible (`src/App.tsx:1196-1199`). The account menu still hides Workspace settings and Access & roles for a coach (`src/App.tsx:1957-1980`).

## Member app tabs (`mobile/app/(tabs)`)

Five visible dock tabs (`mobile/app/(tabs)/_layout.tsx:64-75`):

| Tab title | File | In dock | Source |
|---|---|---|---|
| Home | `mobile/app/(tabs)/index.tsx` | Yes | `mobile/app/(tabs)/_layout.tsx:64` |
| Train | `mobile/app/(tabs)/train.tsx` | Yes | `mobile/app/(tabs)/_layout.tsx:65` |
| Community | `mobile/app/(tabs)/community.tsx` | Yes | `mobile/app/(tabs)/_layout.tsx:66` |
| Nutrition | `mobile/app/(tabs)/nutrition.tsx` | Yes | `mobile/app/(tabs)/_layout.tsx:67` |
| Profile | `mobile/app/(tabs)/profile.tsx` | Yes | `mobile/app/(tabs)/_layout.tsx:75` |
| Coach | `mobile/app/(tabs)/coach.tsx` | No, hidden from dock | `mobile/app/(tabs)/_layout.tsx:68-74` |
| Tools | `mobile/app/(tabs)/tools.tsx` | No, hidden from dock | `mobile/app/(tabs)/_layout.tsx:76-85` |

The layout comment describes Coach and Tools as hidden routes reached from Train and Profile (`mobile/app/(tabs)/_layout.tsx:14-18`). Train pushes `/coach` (`mobile/app/(tabs)/train.tsx:237`); Profile pushes `/tools` (`mobile/app/(tabs)/profile.tsx:354`).

Three gates run before tabs render: under-18 members without guardian consent see a consent screen (`mobile/app/(tabs)/_layout.tsx:29-45`); members without an accepted privacy notice see the notice screen (`mobile/app/(tabs)/_layout.tsx:46-48`); first-run onboarding appears once (`mobile/app/(tabs)/_layout.tsx:49-54`).

## Navigation gaps from FLOW_MAP

`docs/FLOW_MAP.md:65-73` lists these dead ends and gaps:

1. Membership upgrade and cancel have no server path (D11), and refunds are whole-payment only (D13) (`docs/FLOW_MAP.md:30`, `docs/FLOW_MAP.md:32`, `docs/FLOW_MAP.md:67`).
2. There is no support-case flow for operators or members (O04, M06); the member visits list has no report-discrepancy route (`docs/FLOW_MAP.md:45`, `docs/FLOW_MAP.md:63`, `docs/FLOW_MAP.md:68`).
3. The member renewal request has no recipient (M04) (`docs/FLOW_MAP.md:43`, `docs/FLOW_MAP.md:69`).
4. Class reschedule or cancel does not notify or rebook affected members (T05) (`docs/FLOW_MAP.md:38`, `docs/FLOW_MAP.md:70`).
5. Back from a member profile on a phone does not restore the list scroll (D04) (`docs/FLOW_MAP.md:23`, `docs/FLOW_MAP.md:71`).

Each gap is a separate task, and none is presented as built (`docs/FLOW_MAP.md:73`).
