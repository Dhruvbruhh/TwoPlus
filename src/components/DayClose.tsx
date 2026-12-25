// End-of-day close: count the drawer, compare with what was recorded, save once.
// Owner, manager and finance only; the database (0039) refuses everyone else.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Input, Title } from "@/components/kit";
import { api } from "@/lib/data";
import { formatDate, formatMoney, type DayCloseSummary, type DayTotals } from "@/lib/types";

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export function DayClose({
  orgId,
  currency,
  notify,
}: {
  orgId: string;
  currency?: string;
  notify: (text: string) => void;
}) {
  const [date, setDate] = useState("");
  const [data, setData] = useState<DayCloseSummary | null>(null);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [counted, setCounted] = useState("");
  const [busy, setBusy] = useState(false);
  const money = (minor: number) => formatMoney(minor, currency);

  const load = useCallback(() => {
    api
      .getDayClose(orgId, date || undefined)
      .then((result) => {
        setData(result);
        setLoadError("");
      })
      .catch((e) => setLoadError(message(e, "Could not load the day's totals")));
  }, [orgId, date]);

  useEffect(load, [load]);

  const countedMinor = counted.trim() === "" ? null : Math.round(Number(counted) * 100);
  const validCount = countedMinor !== null && Number.isFinite(countedMinor) && countedMinor >= 0;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!data || !validCount) {
      setFormError("Enter the cash you counted in the drawer, in rupees.");
      return;
    }
    const note = String(new FormData(event.currentTarget).get("note") ?? "").trim();
    setFormError("");
    setBusy(true);
    try {
      await api.closeDay(orgId, data.business_date, countedMinor, note);
      notify(`${formatDate(data.business_date)} closed`);
      setCounted("");
      load();
    } catch (e) {
      setFormError(message(e, "Could not close the day"));
    }
    setBusy(false);
  };

  if (loadError) return <div className="empty" role="alert">{loadError}</div>;
  if (!data) return <div className="empty">Loading the day's totals…</div>;

  const saved = data.close;
  const totals: DayTotals = saved ?? data.live;
  const collected = totals.cash_minor + totals.upi_minor + totals.card_minor + totals.bank_minor + totals.other_minor;
  const variance = saved ? saved.cash_variance_minor : validCount ? countedMinor - data.live.cash_minor : null;
  const changedSince =
    saved &&
    (["cash_minor", "upi_minor", "card_minor", "bank_minor", "other_minor", "pending_minor", "refunded_minor"] as const).some(
      (key) => saved[key] !== data.live[key],
    );

  const rows: Array<[string, number]> = [
    ["Cash", totals.cash_minor],
    ["UPI", totals.upi_minor],
    ["Card", totals.card_minor],
    ["Bank transfer", totals.bank_minor],
    ["Other", totals.other_minor],
  ];

  return (
    <>
      <section className="directory">
        <div className="module-table-heading">
          <div>
            <Title>{data.business_date === data.today ? "Today" : formatDate(data.business_date)}</Title>
            <p className="muted">
              {totals.payment_count} confirmed {totals.payment_count === 1 ? "payment" : "payments"} recorded for this
              day. Money in, not profit.
            </p>
          </div>
          {saved ? <Badge>Closed</Badge> : <Badge>Open</Badge>}
        </div>
        <div className="table-toolbar">
          <Input
            type="date"
            aria-label="Business day"
            max={data.today}
            value={date || data.business_date}
            onChange={(e) => {
              setCounted("");
              setFormError("");
              setDate(e.target.value);
            }}
          />
        </div>
        <dl className="day-close-totals">
          {rows.map(([label, minor]) => (
            <div key={label}>
              <dt>{label} collected</dt>
              <dd>{money(minor)}</dd>
            </div>
          ))}
          <div className="day-close-total">
            <dt>Total collected</dt>
            <dd>{money(collected)}</dd>
          </div>
          <div>
            <dt>Pending, not yet confirmed (not counted above)</dt>
            <dd>{money(totals.pending_minor)}</dd>
          </div>
          <div>
            <dt>Refunded (already left out of Total collected)</dt>
            <dd>{money(totals.refunded_minor)}</dd>
          </div>
          <div>
            <dt>Expenses recorded for this day</dt>
            <dd>{money(totals.expenses_minor)}</dd>
          </div>
        </dl>
      </section>

      <section className="panel">
        {saved ? (
          <div className="day-close-saved">
            <Title>Drawer counted</Title>
            <p>
              Counted <strong>{money(saved.counted_cash_minor)}</strong> against {money(saved.cash_minor)} Cash collected:{" "}
              <strong>{variance === 0 ? "matches" : `${variance! > 0 ? "over" : "short"} by ${money(Math.abs(variance!))}`}</strong>.
            </p>
            {saved.note && <p className="muted">Note: {saved.note}</p>}
            <p className="muted">Closed {new Date(saved.closed_at).toLocaleString("en-IN")}.</p>
            {changedSince && (
              <div className="auth-alert" role="status">
                Payments for this day changed after it was closed. The figures above are what was signed off; open
                Payments to see the current records.
              </div>
            )}
          </div>
        ) : (
          <form className="payroll-form" onSubmit={submit}>
            <Title>Count the drawer</Title>
            <label>
              Cash in the drawer (₹)
              <Input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                required
                value={counted}
                onChange={(e) => setCounted(e.target.value)}
              />
            </label>
            {variance !== null && (
              <p className="muted" role="status">
                {variance === 0
                  ? `Not saved yet. Matches ${money(data.live.cash_minor)} Cash collected.`
                  : `Not saved yet. ${money(Math.abs(variance))} ${variance > 0 ? "more than" : "short of"} ${money(data.live.cash_minor)} Cash collected.`}
              </p>
            )}
            <label>
              Note (optional, does not record an expense)
              <Input name="note" maxLength={1000} placeholder="For example: ₹200 paid out for water cans (note only)" />
            </label>
            {formError && <div className="auth-alert" role="alert">{formError}</div>}
            <div className="heading-actions">
              <Button type="submit" disabled={busy}>
                Close {data.business_date === data.today ? "today" : formatDate(data.business_date)} (cannot undo)
              </Button>
            </div>
            <p className="muted">A closed day cannot be reopened. Payments recorded later stay in Payments but do not change this close.</p>
          </form>
        )}
      </section>
    </>
  );
}
