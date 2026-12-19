# Desk ledger: before and after

Captured on 2026-12-19 from the demo gym (`/demo?role=owner`, light mode) with Playwright at 375x812 and 1280x800.
`before-*` is the build at commit `0c59fc8`; `after-*` is the Desk ledger change.

| Screen | Phone | Desktop |
|--------|-------|---------|
| Overview | `before-overview-375.jpg`, `after-overview-375.jpg` | `before-overview-1280.jpg`, `after-overview-1280.jpg` |
| Members | `before-members-375.jpg`, `after-members-375.jpg` | `before-members-1280.jpg`, `after-members-1280.jpg` |
| Payments | `before-payments-375.jpg`, `after-payments-375.jpg` | `before-payments-1280.jpg`, `after-payments-1280.jpg` |
| Close day | `before-close-day-375.jpg`, `after-close-day-375.jpg` | `before-close-day-1280.jpg`, `after-close-day-1280.jpg` |

What changed: body text 13px to 14px; table cells, buttons and inputs 12.5px to 13.5px; tabular figures in tables; solid cards with no blur below 768px; a tinted selected tab on the Members filter row so it shows on a solid card.

Checked at 375px on 12 workspace screens: no page scrolls sideways. The Members filter row scrolls inside itself, as it did before.
