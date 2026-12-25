// Lead follow-up history (0029) and the funnel summary for the Enquiries screen.
import { useCallback, useEffect, useState } from "react";
import { Button, Input, Select, Stats, Title } from "@/components/kit";
import { api } from "@/lib/data";
import { dueAt, leadFunnel, rate } from "@/lib/funnel";
import { dayKey, formatDate, type Enquiry, type FollowUp } from "@/lib/types";

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace("_", " ");

export function LeadHistory({
  enquiryId,
  canEdit,
  notify,
  onChanged,
}: {
  enquiryId: string;
  canEdit: boolean;
  notify: (text: string) => void;
  onChanged: () => void;
}) {
  const [rows, setRows] = useState<FollowUp[] | null>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    () => api.listFollowUps(enquiryId).then(setRows, (e) => setError(message(e, "Could not load follow-ups"))),
    [enquiryId],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError("");
    try {
      await work();
      notify(done);
      await load();
      onChanged();
    } catch (e) {
      setError(message(e, "Could not save the follow-up"));
    } finally {
      setBusy(false);
    }
  };

  if (rows === null)
    return <p className="muted">Follow-up history needs migration 0029 on this database.</p>;
  const open = rows.find((r) => !r.done_at);
  return (
    <>
      <Title>Follow-ups</Title>
      {!rows.length && <p className="muted">No follow-ups yet.</p>}
      {rows.map((r) => (
        <div className="detail-line" key={r.id}>
          <span>
            {formatDate(r.due_at)}
            {!r.done_at && dayKey(new Date(r.due_at)) < dayKey() ? " (overdue)" : ""}
          </span>
          <strong>{r.done_at ? r.outcome || "Done" : "Open"}</strong>
        </div>
      ))}
      {canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            const outcome = String(data.get("outcome") || "").trim();
            const next = String(data.get("next") || "");
            if (!open && !next) return setError("Pick a date for the next follow-up");
            void run(async () => {
              if (open) await api.completeFollowUp(open.id, outcome);
              if (next) await api.scheduleFollowUp(enquiryId, dueAt(next));
              form.reset();
            }, open ? (next ? "Follow-up done, next one booked" : "Follow-up marked done") : "Follow-up booked");
          }}
        >
          {open && (
            <label>
              What happened on the {formatDate(open.due_at)} call
              <Input name="outcome" maxLength={500} placeholder="e.g. Coming for a trial on Saturday" />
            </label>
          )}
          <label>
            Next follow-up {open ? "(optional)" : ""}
            <Input type="date" name="next" min={dayKey()} />
          </label>
          <Button type="submit" disabled={busy}>
            {open ? "Mark done" : "Book follow-up"}
          </Button>
        </form>
      )}
      {error && (
        <div className="auth-alert" role="alert">
          {error}
        </div>
      )}
    </>
  );
}

const PERIODS = [
  ["30", "Last 30 days"],
  ["90", "Last 90 days"],
  ["", "All time"],
] as const;

export function LeadFunnel({ enquiries }: { enquiries: Enquiry[] }) {
  const [days, setDays] = useState("30");
  const [now] = useState(() => Date.now());
  const from = days ? dayKey(new Date(now - (Number(days) - 1) * 86_400_000)) : "";
  const f = leadFunnel(enquiries, from);
  return (
    <section className="directory lead-funnel">
      <div className="module-table-heading">
        <Title>Lead funnel</Title>
        <Select aria-label="Funnel period" value={days} onChange={(e) => setDays(e.target.value)}>
          {PERIODS.map(([v, text]) => (
            <option key={v} value={v}>
              {text}
            </option>
          ))}
        </Select>
      </div>
      <Stats items={f.stages.map((s) => [s.label, String(s.n), `${rate(s.n, f.total)} of ${f.total} leads`])} />
      {f.sources.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Source</th>
                <th>Leads</th>
                <th>Joined</th>
                <th>Lost</th>
                <th>Joined rate</th>
              </tr>
            </thead>
            <tbody>
              {f.sources.map((s) => (
                <tr key={s.source}>
                  <td data-label="Source">{label(s.source)}</td>
                  <td data-label="Leads">{s.leads}</td>
                  <td data-label="Joined">{s.joined}</td>
                  <td data-label="Lost">{s.lost}</td>
                  <td data-label="Joined rate">{rate(s.joined, s.leads)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">No enquiries in this period.</div>
      )}
      <p className="muted">Each lead counts once, at the stage it is at now. Dates are when the enquiry was added.</p>
    </section>
  );
}
