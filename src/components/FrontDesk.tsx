// Form controls for the two jobs done standing at the desk: finding a member
// and saying how they paid. Both are native radios, so they submit with the
// surrounding form and work from a keyboard.
import { useState } from "react";
import { Avatar, Badge, Input } from "@/components/kit";
import { memberMatches } from "@/lib/member-search";
import { PAYMENT_METHODS } from "@/lib/payment-methods";

type PickerMember = {
  name: string;
  phone: string;
  plan: string;
  status: string;
  due: string;
  dueMinor?: number;
  memberId?: string;
};

const SHOWN = 6;

export function MemberPicker({
  members,
  defaultValue = "",
  showDues,
  onPick,
  checkedIn,
}: {
  members: PickerMember[];
  defaultValue?: string;
  showDues: boolean;
  onPick?: (memberId: string) => void;
  /** Members with an open visit: the server refuses a second check-in, so say so up front. */
  checkedIn?: Set<string>;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(defaultValue);
  const matches = members.filter((m) => memberMatches(m, query));
  // The picked member stays listed whatever is typed next, so the form never
  // submits someone who is not on screen. Rows do not move when one is tapped.
  const shown = matches.slice(0, SHOWN);
  const rows = shown.some((m) => m.memberId === picked)
    ? shown
    : [...members.filter((m) => m.memberId === picked), ...shown];
  const hidden = matches.filter((m) => !rows.includes(m)).length;

  return (
    <fieldset className="member-picker">
      <legend>Member</legend>
      <Input
        type="search"
        aria-label="Find a member by name or phone"
        placeholder="Name or phone number"
        autoComplete="off"
        autoFocus={!defaultValue}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {rows.map((m) => (
        <label key={m.memberId} className="member-option">
          <input
            type="radio"
            name="member"
            value={m.memberId}
            required
            disabled={!!m.memberId && checkedIn?.has(m.memberId)}
            checked={picked === m.memberId}
            onChange={() => {
              setPicked(m.memberId ?? "");
              onPick?.(m.memberId ?? "");
            }}
          />
          <span className="member-option-main">
            <strong>{m.name}</strong>
            <span>
              {m.phone} · {m.plan}
            </span>
          </span>
          <span className="member-option-side">
            {!!m.memberId && checkedIn?.has(m.memberId) && <Badge>Checked in</Badge>}
            {m.status !== "Active" && <Badge>{m.status}</Badge>}
            {showDues && !!m.dueMinor && <span className="is-due">{m.due} due</span>}
          </span>
        </label>
      ))}
      <p role="status">
        {!matches.length
          ? "No member matches. Check the spelling or try the phone number."
          : hidden
            ? `${hidden} more. Keep typing to narrow the list.`
            : ""}
      </p>
    </fieldset>
  );
}

// Checked in today and not out yet. Older open visits are left out: they are
// people nobody checked out, not people on the floor.
export function HereNow({ people }: { people: { id: string; name: string }[] }) {
  return (
    <section className="here-now" aria-label="In the gym now">
      <strong>{people.length}</strong>
      <div>
        <b>In the gym now</b>
        <span>
          {people.length
            ? `Latest: ${people[0].name}`
            : "Nobody is checked in. Use Check in member when someone arrives."}
        </span>
      </div>
      <div className="here-now-faces" aria-hidden="true">
        {people.slice(0, 3).map((p) => (
          <Avatar key={p.id} name={p.name} small />
        ))}
      </div>
    </section>
  );
}

/** `unpaid` adds "Not paid yet" (empty value) and starts on it. */
export function MethodPicker({ legend, unpaid = false }: { legend: string; unpaid?: boolean }) {
  return (
    <fieldset className="method-picker">
      <legend>{legend}</legend>
      {unpaid && (
        <label>
          <input type="radio" name="method" value="" defaultChecked />
          <span>Not paid yet</span>
        </label>
      )}
      {Object.entries(PAYMENT_METHODS).map(([value, label]) => (
        <label key={value}>
          <input type="radio" name="method" value={value} defaultChecked={!unpaid && value === "cash"} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** What a new member owes for their first plan, and how they paid. Read back with planPayment(). */
export function PlanPaymentFields({ priceMinor }: { priceMinor: number }) {
  return (
    <>
      <label>
        Amount (₹)
        <Input name="amount" className="amount-input" type="number" inputMode="decimal" min="0" step="0.01" required defaultValue={priceMinor / 100} />
        <small>Enter 0 if nothing is owed.</small>
      </label>
      <MethodPicker legend="Payment" unpaid />
    </>
  );
}
