# Database

Schema truth is `supabase/migrations/`. The live database is never edited by
hand. Apply, backup and rollback steps are in `OPERATIONS.md` and
`MIGRATION-CHECKLIST.md`.

## Migrations

| File | Purpose |
| --- | --- |
| 0001_init | Multi-tenant foundation: organizations, members, staff, payments, attendance, enquiries, classes, RLS helpers |
| 0002_platform_admin | Platform admin roles, plans, org subscriptions, audit log, support tickets |
| 0003_workspace_theme | Per-workspace backdrop, light/dark mode and custom background |
| 0004_reminders_and_roster | Notification insert policies and the access/roles view |
| 0005_member_photos | Optional `members.photo_url` |
| 0006_member_crm | Fitness records, measurements, progress photos, invoices, renewals, notes, activity log; tenancy foreign keys |
| 0007_member_accounts | Links a member row to an auth user and adds self-read policies |
| 0008_workspace_media | Public storage bucket for workspace background images |
| 0009_member_plan_read | Member read access to their assigned workout and diet plans |
| 0010_remove_workspace | Owner-only organization removal RPC |
| 0011_harden_member_claim | Claim reads the confirmed email from `auth.users`, not the JWT claim |
| 0012_workout_logging | Workout sessions and sets, private to the member and their gym |
| 0013_member_class_booking | Member class booking with capacity and state checks |
| 0014_progress_photo_storage | Private storage bucket and policies for progress photos |
| 0015_member_measurements | Members record their own measurements |
| 0016_account_deletion | `delete_my_account` RPC: erase the member and keep money records |
| 0017_rls_member_fixes | Six member-facing RLS fixes from the November audit |
| 0018_retry_safe_writes | Request ids on payments and renewals, counter invoices, one-step enquiry conversion, money-read restrictions |
| 0019_minor_guardian_consent | Guardian consent for under-18 members; no progress photos for minors |
| 0020_erase_guardian_on_delete | Account erasure also clears guardian details |
| 0021_privacy_notice | Records when a member accepted the privacy notice |
| 0022_transactional_ops | Strict replay binding, locked invoice counter, atomic conversion |
| 0023_panels | Gym logo and trainer notes on a member |
| 0024_member_goals | Member goal, health flags and doctor clearance; narrow trainer RPC |
| 0025_member_diet_preference | Diet preference column |
| 0026_payment_gateway | Payment intents, gateway event inbox, service-role-only gateway functions |
| 0027_gst_invoicing | GSTIN, plan tax slabs, CGST/SGST or IGST split on invoices |
| 0028_freeze_and_waitlist | Membership freeze/resume with expiry extension, class waitlist with promotion |
| 0029_lead_pipeline | Enquiry assignment, trials, lost reasons, campaigns, follow-ups, funnel RPC |
| 0030_payroll | Private staff compensation and payroll entries with owner/finance policies |
| 0031_tenant_reference_fix | Enquiries and payments can only point at their own gym's rows |
| 0032_class_booking_and_log_guard | Class bookings stay inside one gym; activity log cannot be forged |
| 0033_member_privacy | Health flags move to member_health with narrower access |
| 0034_gym_today | "Today" is the gym's calendar day |
| 0035_staff_invites | Staff sign-in by emailed invite with a role |
| 0036_phone_key | One phone number matches however it was typed |
| 0037_waitlist_desk | Any cancelled seat goes to the next member waiting; staff add and remove; members see their place |

## Tenant model

- Every gym table carries `organization_id uuid not null references
  organizations(id)`.
- A user reaches a gym through `organization_members (organization_id, user_id,
  role)`. The same row is the role grant.
- Policies call `org_has_role(organization_id, 'owner', ...)`. That helper is
  `SECURITY DEFINER`, so it can read membership without recursing through its own
  policy.
- Some tables have extra paths: a member reads their own rows through
  `members.user_id = auth.uid()` or `staff.user_id = auth.uid()`. Examples:
  invoices (0018), freezes (0028), payroll entries (0030).

## Roles

Staff roles in `organization_members.role`:

- `owner`: all staff actions, organization update, staff delete, payroll,
  compensation.
- `manager`: most desk and class writes, no organization update, no payroll.
- `receptionist`: members, memberships, payments, attendance, enquiries,
  follow-ups, classes booking.
- `trainer`: classes, class bookings, attendance check-out, member notes and
  goals. No payments, invoices, expenses or salary.
- `finance`: payments, invoices, expenses, GST, payroll and compensation.

Member is not a staff role. A member is a `members` row linked to an auth user
through `members.user_id` (0007 and later).

## Rules

1. Never edit a migration that has been applied. The CLI records a hash, and a
   changed file breaks the next push.
2. Add a new forward migration. There are no down migrations.
3. Give each new table `organization_id`, RLS and its policies in the same file.
4. Pin `search_path` on every `SECURITY DEFINER` function.
5. Use `if not exists` and `drop ... if exists` so a partial failure can be
   retried.
