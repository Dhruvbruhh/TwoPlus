# Usability script: front desk (receptionist)

Use this script with one real receptionist at a pilot gym, on the device they use at the desk.
It tests the five desk jobs a gym runs every day. Expect about 30 minutes for each person.

## Before the session

- Use a test gym or the demo (`/demo`), never live member data.
- Seed: a member whose phone ends 4321; a member who owes Rs 2,000; a monthly plan that ends tomorrow; Rs 13,500 cash recorded today.
- Let the person use their own phone or the desk computer. Record the screen only if they agree in writing.
- One facilitator reads the prompts. One note-taker fills the observation sheet. Nobody helps.

## What to say at the start (read aloud)

"We are testing the software, not you. There are no wrong answers. Please think aloud as you go. If you get stuck, tell us what you expected to see. We cannot help during a task, but we will explain everything afterwards."

## Rules for the facilitator

- Read each prompt exactly as written. Do not name buttons, menus or screens.
- If they ask "where is...", answer "Where would you expect it to be?"
- Stop a task after 3 minutes, or when they give up. Mark it not completed and move on.
- After each task, ask: "How sure are you that it worked? Low, medium or high?"

## Tasks

### Task 1: check-in

Prompt: "Rahul has just come in. He does not remember his member number, but his phone number ends in 4321. Let him in for today."

Success: today's check-in for that member is saved, and the screen shows it.

Observe:
- Do they search by the last digits of the phone, or scroll the list?
- Do they notice whether the membership is active or has dues before letting him in?

### Task 2: part payment

Prompt: "Priya owes Rs 2,000. She pays Rs 500 now by UPI and will pay the rest next week. Record what she paid."

Success: Rs 500 by UPI is recorded against Priya, and Rs 1,500 still shows as due.

Observe:
- Do they find where the balance is shown, before and after?
- Do they expect a payment to stay "pending" until the UPI money reaches the gym?

### Task 3: renewal

Prompt: "Amit's monthly plan ends tomorrow. He wants another month. Do what the gym needs so he can keep coming."

Success: a new monthly membership starts after the current one ends, without a gap or an overlap, and the amount is recorded or shown as due.

Observe:
- Does the new plan start from tomorrow's end date, or from today?
- Do they record the money in the same step, or forget it?

### Task 4: enquiry

Prompt: "A woman walks in and asks about joining. She wants to try a class on Saturday. She is not a member yet. Note her details so someone calls her before Saturday."

Success: an enquiry is saved with her name and phone, and a follow-up is set for before Saturday.

Observe:
- Do they try to add her as a member instead of as an enquiry?
- Do they find where to set the follow-up date?

### Task 5: closing the day

Prompt: "It is closing time. You counted Rs 13,000 in the cash drawer. Finish the day."

Success: the day is closed with Rs 13,000 counted. The Rs 500 short is shown, and a note explains it.

Observe:
- Do they understand that Rs 500 is missing before they confirm?
- Do they hesitate at "cannot undo", and do they read why?

## After the tasks (read aloud)

1. "Which of these jobs felt slowest?"
2. "Was anything on the screen confusing or unexpected?"
3. "What do you do today, on paper or another app, that this did not let you do?"
4. "Would you trust this to close the day without a paper register? Why?"

## Observation sheet

Gym: ____________  Date: ________  Participant code: ______  Device: ______________

| Task | Completed (Y/N) | Time (mm:ss) | Errors (wrong taps, dead ends, help asked) | Confidence (L/M/H) | Quotes |
|------|-----------------|--------------|--------------------------------------------|--------------------|--------|
| 1. Check-in, phone ends 4321 | | | | | |
| 2. Rs 500 UPI of Rs 2,000 due | | | | | |
| 3. Renew monthly plan ending tomorrow | | | | | |
| 4. Walk-in enquiry, trial Saturday | | | | | |
| 5. Close day, Rs 13,000 counted vs Rs 13,500 | | | | | |

Top 3 problems seen (most severe first):

1. ______________________________________________
2. ______________________________________________
3. ______________________________________________

## How to use the results

- A task fails if 2 of 5 participants do not complete it, or average over 2 minutes. That task is a fix before launch.
- Copy each problem into `docs/FLOW_MAP.md` under the matching journey (D-series for the desk) with the participant code, not the person's name.
- Do not store recordings or names in the repo.
