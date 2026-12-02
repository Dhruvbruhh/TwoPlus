# Data breach runbook

Draft, 26 November 2026. **Not legal advice**: have a lawyer review it before
you rely on it. Fill in every `[TO FILL]` before launch. Background and sources
are in `docs/LEGAL-RISK.md`.

## Who decides

| Role | Name | Phone | Backup |
|---|---|---|---|
| Incident lead (decides, signs notices) | [TO FILL] | [TO FILL] | [TO FILL] |
| Technical lead (contains, investigates) | [TO FILL] | [TO FILL] | [TO FILL] |
| Lawyer | [TO FILL] | [TO FILL] | |

## What counts

Any unauthorised access to, or loss, change or disclosure of, personal data, by
anyone, accidental or deliberate. For example:

- a leaked Supabase key;
- a gym seeing another gym's members;
- a lost laptop with a database dump;
- an export emailed to the wrong person;
- data shared with a third party the privacy notice doesn't name.

If unsure, treat it as a breach and start the clock.

## The clock

| Deadline | Who to tell | Rule |
|---|---|---|
| **6 hours** from noticing | CERT-In (incident report form on cert-in.org.in; check the current reporting address there) | CERT-In Directions 2022 |
| **Without delay** | Every affected person, through the app or their registered email/phone | DPDP Rules, rule 7(1) (from 13 May 2027) |
| **Without delay** | Data Protection Board of India: short intimation | DPDP Rules, rule 7(2)(a) |
| **72 hours** | Data Protection Board: full report (facts, cause, who did it if known, fixes, proof users were told) | DPDP Rules, rule 7(2)(b) |
| **Without delay** | Each affected **gym**. They are the data fiduciary for their members; TwoPlus processes on their behalf | DPDP Act s.8(2) + your contract with the gym |

Before 13 May 2027 the DPDP deadlines aren't yet in force, but follow them
anyway. CERT-In's 6 hours applies now.

## First hour

1. **Write down the time** you noticed and who noticed. Keep a timeline from here on.
2. **Contain:**
   - rotate the exposed key in the Supabase dashboard (anon or service role);
   - sign out affected users (Supabase → Authentication);
   - disable the leaking feature;
   - take the website offline if needed.
3. **Preserve evidence:** don't delete logs. Export Supabase API, auth and
   database logs for the affected window.
4. **Scope:** which gyms, which members, which fields (identity, health, photos,
   payments), from when to when.

## Telling people (template)

> **Subject:** About your TwoPlus data
>
> On [date] we found that [what happened, plainly]. It affected [which of your
> details]. This could mean [likely consequence]. We have [what we did]. You can
> [what they should do, e.g. watch for calls claiming to be your gym]. Questions:
> [name, email, phone of the person who can answer].

The DPDP Rules require each of those parts: nature and timing, likely
consequences, mitigation, safety steps, and a contact.

## After

- Write up the cause and the fix within a week, and add a test that would have
  caught it.
- Check the privacy page is still true.
- **Logs:** the DPDP Rules require processing logs to be kept for at least one
  year, and CERT-In requires 180 days. Supabase's built-in log retention is
  shorter on most plans, so set up a log export. [TO FILL: where logs are kept,
  and for how long]
