# One app for everyone at the gym

Direction from the owner (2026-12-20): the phone app serves owners, coaches,
front desk and members. twoplus.fit becomes the landing page plus an internal
dashboard for the TwoPlus team to manage gyms. Gyms get chat channels.

## Done (`7c80343`)

- Staff with no member record open on the Gym tab with staff tabs only.
- Sample owner on the login screen, so every owner screen can be tried
  without an account.

## Phases, in order

Each phase ships on its own, behind the same gates (types, unit tests, sample
walk-through on a phone size).

| Phase | What the app gains | Database change |
|---|---|---|
| 1. Desk | Owner tabs: Today, Members, Check-in, Money, More. Member profile with call, WhatsApp, renew, record payment (cash or UPI), add member | None: same tables and rules as the web desk |
| 2. Coach | Coach tabs: My classes (roster, mark attended), My clients (plan, last visit, notes) | None |
| 3. Owner back office | Plans, expenses, close day, reports, staff and roles, gym settings | None |
| 4. Gym chat | Channels per gym (#general, #announcements, per class), roles decide who posts, members and staff in one place | New tables for channels, messages and members of a channel, with row-level security. Needs your approval before it touches the live database |
| 5. Site | twoplus.fit keeps the landing page, sign-in and demo; gym owners are sent to the app. TwoPlus team dashboard on the existing platform-admin layer | None for the landing; admin may need a read view |

The web gym dashboard stays live until phases 1 to 3 cover everything it does,
then comes off the site with your go-ahead.

## Rules

- Money writes reuse the web desk's exact calls (paise, pending vs paid,
  retry-safe), never a new path.
- No feature is shown as working until it works in the sample and on a real
  device.
