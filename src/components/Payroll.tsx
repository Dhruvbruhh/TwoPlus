// Salaries and monthly payroll. Owner and finance only: the database (0030)
// returns no rows to anyone else, so hiding the link is not the protection.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Input, Title } from "@/components/kit";
import { api } from "@/lib/data";
import {
  dayKey,
  formatDate,
  formatMoney,
  type PayrollEntry,
  type StaffCompensation,
  type StaffMember,
} from "@/lib/types";

type Action = { kind: "salary" | "edit" | "approve" | "pay"; staff: StaffMember };

const net = (e: PayrollEntry) => e.base_minor + e.commission_minor - e.deductions_minor;
const rupees = (minor: number) => String(minor / 100);
// The form sits above the table, so bring it to whoever tapped a row further down.
const reveal = (form: HTMLFormElement | null) => {
  form?.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true });
  form?.scrollIntoView({ block: "center" });
};
const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

export function Payroll({
  orgId,
  currency,
  notify,
}: {
  orgId: string;
  currency?: string;
  notify: (text: string) => void;
}) {
  const [month, setMonth] = useState(dayKey().slice(0, 7));
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [salaries, setSalaries] = useState<StaffCompensation[]>([]);
  const [entries, setEntries] = useState<PayrollEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let current = true; // a slow month must not overwrite the one picked after it
    Promise.all([
      api.listStaff(orgId),
      api.listStaffCompensation(orgId),
      api.listPayroll(orgId, `${month}-01`),
    ])
      .then(([people, pay, rows]) => {
        if (!current) return;
        setStaff(people);
        setSalaries(pay);
        setEntries(rows);
        setLoadError("");
      })
      .catch((e) => current && setLoadError(message(e, "Could not load payroll")))
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, [orgId, month, tick]);

  const salaryOf = (id: string) => salaries.find((s) => s.staff_id === id);
  const entryOf = (id: string) => entries.find((e) => e.staff_id === id);
  const money = (minor: number) => formatMoney(minor, currency);
  const open = (kind: Action["kind"], person: StaffMember) => {
    setFormError("");
    setAction({ kind, staff: person });
  };

  // Someone who has left stays listed in the months they were paid for.
  const rows = staff.filter((s) => s.employment_status === "active" || entryOf(s.id));
  const missing = rows.filter(
    (s) => s.employment_status === "active" && salaryOf(s.id) && !entryOf(s.id),
  );

  const createDrafts = async () => {
    setBusy(true);
    try {
      const count = await api.generatePayroll(orgId, `${month}-01`);
      notify(`${count} payroll draft(s) created`);
    } catch (e) {
      notify(message(e, "Could not create payroll"));
    }
    setBusy(false);
    reload();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!action) return;
    const data = new FormData(event.currentTarget);
    const minor = (name: string) => Math.round(Number(data.get(name) || 0) * 100);
    const entry = entryOf(action.staff.id);
    setFormError("");
    setBusy(true);
    try {
      if (action.kind === "salary") {
        await api.saveStaffSalary(orgId, action.staff.id, minor("base"));
        notify("Salary saved");
      } else if (!entry) {
        throw new Error("That payroll entry no longer exists");
      } else if (action.kind === "edit") {
        const patch = {
          base_minor: minor("base"),
          commission_minor: minor("commission"),
          deductions_minor: minor("deductions"),
        };
        if (patch.deductions_minor > patch.base_minor + patch.commission_minor)
          throw new Error("Deductions cannot be more than the pay");
        await api.updatePayrollDraft(entry.id, patch);
        notify("Draft saved");
      } else if (action.kind === "approve") {
        await api.approvePayroll(entry.id);
        notify("Payroll approved");
      } else {
        await api.markPayrollPaid(entry.id, String(data.get("paid_on")));
        notify("Marked as paid");
      }
      setAction(null);
      reload();
    } catch (e) {
      setFormError(message(e, "Could not save"));
    }
    setBusy(false);
  };

  const amount = (name: string, label: string, value: number) => (
    <label>
      {label}
      <Input
        type="number"
        name={name}
        min="0"
        max="10000000"
        step="0.01"
        required
        defaultValue={rupees(value)}
      />
    </label>
  );

  const entry = action && entryOf(action.staff.id);

  return (
    <>
      <div className="integration-note">
        Only the owner and finance can see this page. TwoPlus keeps the record; it
        does not send money to staff.
      </div>

      {action && (
        <section className="panel">
          <form className="payroll-form" ref={reveal} onSubmit={submit} key={`${action.kind}-${action.staff.id}`}>
            <Title>
              {action.kind === "salary"
                ? `Monthly salary for ${action.staff.name}`
                : action.kind === "edit"
                  ? `Edit draft for ${action.staff.name}`
                  : action.kind === "approve"
                    ? `Approve ${money(entry ? net(entry) : 0)} for ${action.staff.name}?`
                    : `Mark ${money(entry ? net(entry) : 0)} paid to ${action.staff.name}`}
            </Title>
            {action.kind === "salary" && (
              <>
                {amount("base", "Monthly salary (₹)", salaryOf(action.staff.id)?.base_salary_minor ?? 0)}
                <p className="muted">
                  Used for drafts created from now on. Drafts you already have do not
                  change.
                </p>
              </>
            )}
            {action.kind === "edit" && entry && (
              <div className="form-row">
                {amount("base", "Salary (₹)", entry.base_minor)}
                {amount("commission", "Commission (₹)", entry.commission_minor)}
                {amount("deductions", "Deductions (₹)", entry.deductions_minor)}
              </div>
            )}
            {action.kind === "approve" && (
              <p className="muted">The amounts cannot be edited here after this.</p>
            )}
            {action.kind === "pay" && (
              <label>
                Paid on
                <Input type="date" name="paid_on" required max={dayKey()} defaultValue={dayKey()} />
              </label>
            )}
            {formError && <div className="auth-alert" role="alert">{formError}</div>}
            <div className="heading-actions">
              <Button type="submit" disabled={busy}>
                {action.kind === "approve" ? "Approve" : action.kind === "pay" ? "Mark paid" : "Save"}
              </Button>
              <Button secondary disabled={busy} onClick={() => setAction(null)}>
                Cancel
              </Button>
            </div>
          </form>
        </section>
      )}

      <section className="directory">
        <div className="module-table-heading">
          <div>
            <Title>Payroll by month</Title>
          </div>
          <Button
            disabled={busy || !missing.length}
            title={missing.length ? undefined : "Set a salary first, or every draft already exists"}
            onClick={createDrafts}
          >
            Create drafts
          </Button>
        </div>
        <div className="table-toolbar">
          <Input
            type="month"
            aria-label="Payroll month"
            value={month}
            onChange={(e) => {
              if (!e.target.value) return;
              setAction(null);
              setEntries([]);
              setLoading(true);
              setMonth(e.target.value);
            }}
          />
          <span className="muted">
            {entries.length} of {rows.length} staff
          </span>
        </div>
        {loadError ? (
          <div className="empty" role="alert">{loadError}</div>
        ) : loading ? (
          <div className="empty">Loading payroll…</div>
        ) : !rows.length ? (
          <div className="empty">Add your team under Trainers &amp; staff first.</div>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Salary</th>
                  <th>Commission</th>
                  <th>Deductions</th>
                  <th>To pay</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((person) => {
                  const row = entryOf(person.id);
                  const salary = salaryOf(person.id);
                  return (
                    <tr key={person.id}>
                      <td data-label="Name">{person.name}</td>
                      <td data-label="Salary">
                        {row
                          ? money(row.base_minor)
                          : salary
                            ? money(salary.base_salary_minor)
                            : "Not set"}
                      </td>
                      <td data-label="Commission">{row ? money(row.commission_minor) : "—"}</td>
                      <td data-label="Deductions">{row ? money(row.deductions_minor) : "—"}</td>
                      <td data-label="To pay">{row ? money(net(row)) : "—"}</td>
                      <td data-label="Status">
                        <Badge>
                          {!row
                            ? "No draft"
                            : row.status === "paid"
                              ? "Paid"
                              : row.status === "approved"
                                ? "Approved"
                                : "Draft"}
                        </Badge>
                        {row?.paid_on && <span className="muted"> {formatDate(row.paid_on)}</span>}
                      </td>
                      <td data-label="Actions">
                        <div className="payroll-actions">
                          {person.employment_status === "active" && (
                            <Button secondary aria-label={`Salary for ${person.name}`} onClick={() => open("salary", person)}>
                              {salary ? "Salary" : "Set salary"}
                            </Button>
                          )}
                          {row?.status === "draft" && (
                            <>
                              <Button secondary aria-label={`Edit draft for ${person.name}`} onClick={() => open("edit", person)}>
                                Edit
                              </Button>
                              <Button secondary aria-label={`Approve pay for ${person.name}`} onClick={() => open("approve", person)}>
                                Approve
                              </Button>
                            </>
                          )}
                          {row?.status === "approved" && (
                            <Button secondary aria-label={`Mark ${person.name} paid`} onClick={() => open("pay", person)}>
                              Mark paid
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-footer">
          <span>Total {money(entries.reduce((sum, e) => sum + net(e), 0))}</span>
          <span>
            Paid {money(entries.filter((e) => e.status === "paid").reduce((sum, e) => sum + net(e), 0))}
          </span>
        </div>
      </section>
    </>
  );
}
