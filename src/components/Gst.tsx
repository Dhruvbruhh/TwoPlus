// GST on the owner's side: the gym's GSTIN, a plan's usual rate, and the bill.
// Totals stay tax-inclusive, so nothing here changes what a member owes.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Badge, Button, Input, Select, Title } from "@/components/kit";
import { api } from "@/lib/data";
import { GST_RATES, parseGstin, parseSac } from "@/lib/gst";
import {
  formatDate,
  type InvoiceListRow,
  type MembershipPlan,
  type Organization,
} from "@/lib/types";

type Notify = (text: string) => void;
const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function RateSelect({ value }: { value: number }) {
  const rates = GST_RATES.includes(value) ? GST_RATES : [...GST_RATES, value];
  return (
    <Select name="tax_rate_bp" defaultValue={String(value)}>
      {rates.map((bp) => (
        <option key={bp} value={bp}>
          {bp ? `${bp / 100}%` : "No GST"}
          {bp === 500 ? " (gym services)" : ""}
        </option>
      ))}
    </Select>
  );
}

export function PlanGstFields({ plan }: { plan?: MembershipPlan | null }) {
  return (
    <div className="form-row">
      <label>
        GST included in the price
        <RateSelect value={plan ? (plan.tax_rate_bp ?? 0) : 500} />
      </label>
      <label>
        SAC code (optional)
        <Input name="sac_code" inputMode="numeric" maxLength={6} defaultValue={plan?.sac_code ?? ""} />
      </label>
    </div>
  );
}

export function GstSettings({
  organization,
  isOwner,
  onSaved,
  notify,
}: {
  organization: Organization;
  isOwner: boolean;
  onSaved: () => void;
  notify: Notify;
}) {
  const [busy, setBusy] = useState(false);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const gstin = parseGstin(String(data.get("gstin") || ""));
      await api.saveGstDetails(organization.id, {
        gstin: gstin || null,
        legal_name: String(data.get("legal_name") || "").trim() || null,
      });
      onSaved();
      notify(gstin ? "GST details saved" : "GST turned off for new invoices");
    } catch (e) {
      notify(message(e, "Could not save the GST details"));
    }
    setBusy(false);
  };
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <Title>GST</Title>
          <p className="muted">
            Add your GSTIN to show tax on plans and invoices. Leave it blank if the gym is not
            registered.
          </p>
        </div>
        <Badge>{isOwner ? "Owner" : "View only"}</Badge>
      </div>
      <form className="settings-form" onSubmit={save}>
        <fieldset disabled={!isOwner || busy}>
          <div className="form-row">
            <label>
              GSTIN
              <Input
                name="gstin"
                defaultValue={organization.gstin ?? ""}
                maxLength={20}
                autoCapitalize="characters"
                spellCheck={false}
              />
            </label>
            <label>
              Legal name on the GST certificate
              <Input name="legal_name" defaultValue={organization.legal_name ?? ""} />
            </label>
          </div>
          <div className="settings-actions">
            <Button type="submit" disabled={!isOwner || busy}>
              {busy ? "Saving…" : "Save GST details"}
            </Button>
            <span className="muted">
              Ask your accountant to confirm your rate and SAC code before you issue tax invoices.
            </span>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

function Bill({
  invoice,
  organization,
  item,
}: {
  invoice: InvoiceListRow;
  organization: Organization;
  item: string;
}) {
  // A bill always shows paise, so the tax lines visibly add up to the total.
  const money = (minor: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: organization.currency,
    }).format(minor / 100);
  const rate = invoice.tax_rate_bp ?? 0;
  const taxed = rate > 0;
  const half = `${rate / 200}%`;
  const paid = invoice.payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount_minor, 0);
  const lines: [string, number][] = [
    ...(taxed
      ? ([
          ["Taxable value", invoice.taxable_minor ?? 0],
          ...(invoice.igst_minor
            ? [[`IGST ${rate / 100}%`, invoice.igst_minor]]
            : [
                [`CGST ${half}`, invoice.cgst_minor ?? 0],
                [`SGST ${half}`, invoice.sgst_minor ?? 0],
              ]),
        ] as [string, number][])
      : []),
    ["Total", invoice.total_minor],
    ["Received", paid],
    ["Balance", Math.max(0, invoice.total_minor - paid)],
  ];
  return (
    <article className="gst-bill">
      <header>
        <div>
          <strong>{organization.legal_name || organization.name}</strong>
          {organization.legal_name && organization.legal_name !== organization.name && (
            <span>{organization.name}</span>
          )}
          {organization.address && <span>{organization.address}</span>}
          {organization.phone && <span>{organization.phone}</span>}
          {taxed && <span>GSTIN {organization.gstin}</span>}
        </div>
        <div>
          <strong>
            {taxed ? "Tax invoice" : "Invoice"}
            {invoice.status === "void" ? " (void)" : ""}
          </strong>
          <span>{invoice.invoice_number}</span>
          <span>Date {formatDate(invoice.issued_on)}</span>
          {invoice.due_on && <span>Due {formatDate(invoice.due_on)}</span>}
        </div>
      </header>
      <div>
        <span>Billed to</span>
        <strong>
          {invoice.member
            ? `${invoice.member.first_name} ${invoice.member.last_name}`.trim()
            : "Member"}
        </strong>
        {invoice.customer_gstin && <span>GSTIN {invoice.customer_gstin}</span>}
      </div>
      <div>
        <span>For</span>
        <strong>{item}</strong>
        {taxed && invoice.sac_code && <span>SAC {invoice.sac_code}</span>}
        {taxed && invoice.place_of_supply && (
          <span>Place of supply: state code {invoice.place_of_supply}</span>
        )}
      </div>
      <dl>
        {invoice.status !== "void" &&
          lines.map(([label, minor]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{money(minor)}</dd>
            </div>
          ))}
      </dl>
      {taxed && (
        <footer>
          <span>Tax payable on reverse charge: No</span>
          <span>Authorised signatory</span>
        </footer>
      )}
    </article>
  );
}

export function InvoiceBill({
  invoice,
  organization,
  canApply,
  onSaved,
  onClose,
  notify,
}: {
  invoice: InvoiceListRow;
  organization: Organization;
  canApply: boolean;
  onSaved: () => void;
  onClose: () => void;
  notify: Notify;
}) {
  const [plan, setPlan] = useState<MembershipPlan | null>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    panel.current?.scrollIntoView({ block: "start" });
    let current = true;
    // The plan only suggests a rate and a description, so a failure is not fatal.
    Promise.all([
      api.listMembershipsForMember(organization.id, invoice.member_id),
      api.listPlans(organization.id, { includeInactive: true }),
    ])
      .then(([memberships, plans]) => {
        const held = memberships.find((m) => m.id === invoice.membership_id) ?? memberships[0];
        if (current) setPlan(plans.find((p) => p.id === held?.plan_id) ?? null);
      })
      .catch(() => current && setPlan(null));
    return () => {
      current = false;
    };
  }, [organization.id, invoice.id, invoice.member_id, invoice.membership_id]);

  const applied = invoice.taxable_minor != null;
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api.applyInvoiceGst(invoice.id, {
        tax_rate_bp: Number(data.get("tax_rate_bp")),
        // Fitness services are supplied where they are performed (IGST Act
        // s.12(4)), so it is always the gym's own state: CGST and SGST.
        place_of_supply: organization.state_code ?? null,
        customer_gstin: parseGstin(String(data.get("customer_gstin") || "")) || null,
        sac_code: parseSac(String(data.get("sac_code") || "")) || null,
      });
      notify("GST saved on the invoice");
      onSaved();
    } catch (e) {
      setError(message(e, "Could not save the GST"));
    }
    setBusy(false);
  };

  const bill = (
    <Bill
      invoice={invoice}
      organization={organization}
      item={invoice.notes || plan?.name || "Gym services"}
    />
  );
  return (
    <section className="panel" ref={panel}>
      <div className="panel-heading">
        <div>
          <Title>{invoice.invoice_number}</Title>
          {organization.gstin && !applied && invoice.status !== "void" && (
            <p className="muted">GST is not on this invoice yet.</p>
          )}
        </div>
        <div className="payroll-actions">
          <Button onClick={() => window.print()} disabled={plan === undefined}>
            Print or save PDF
          </Button>
          <Button secondary onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
      {organization.gstin && canApply && invoice.status !== "void" && plan !== undefined && (
        <form className="payroll-form" key={invoice.id} onSubmit={save}>
          <div className="form-row">
            <label>
              GST included in the total
              <RateSelect value={applied ? (invoice.tax_rate_bp ?? 0) : (plan?.tax_rate_bp ?? 0)} />
            </label>
            <label>
              SAC code (optional)
              <Input
                name="sac_code"
                inputMode="numeric"
                maxLength={6}
                defaultValue={(applied ? invoice.sac_code : plan?.sac_code) ?? ""}
              />
            </label>
            <label>
              Member's GSTIN (only if billing a business)
              <Input
                name="customer_gstin"
                maxLength={20}
                autoCapitalize="characters"
                defaultValue={invoice.customer_gstin ?? ""}
              />
            </label>
          </div>
          {error && <p role="alert">{error}</p>}
          <div className="payroll-actions">
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : applied ? "Update GST" : "Save GST"}
            </Button>
          </div>
          <p className="muted">
            The total stays the same; the tax is worked out from inside it. If the member already
            has this invoice, ask your accountant before changing it.
          </p>
        </form>
      )}
      {bill}
      {createPortal(<div className="gst-print">{bill}</div>, document.body)}
    </section>
  );
}
