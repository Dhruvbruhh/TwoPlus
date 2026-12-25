import { useRef, useState, type FormEvent } from "react";
import { demoPhone } from "@/lib/demo-phone";
import { getSupabase } from "@/lib/supabase";

type Sent = { reference: string };

/** People in India may leave the country code out; anywhere else a bare number is a guess. */
const inIndia = /^Asia\/(Kolkata|Calcutta)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);

/**
 * Public demo request. The row belongs to TwoPlus (operator inbox in
 * /super-admin), never to a gym. One request id per form, so a retry after a
 * dropped response returns the same reference instead of a second row.
 */
export function DemoRequest() {
  const requestId = useRef(crypto.randomUUID());
  // Set once a send was tried: an edit after that is a new request, not a retry,
  // so a correction is never swallowed by the server returning the first row.
  const attempted = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();
    const phone = demoPhone(text("phone"), inIndia);
    setError("");
    setPhoneError(
      phone
        ? ""
        : inIndia
          ? "Enter a 10-digit mobile number, or start with + and the country code."
          : "Start with + and your country code, like +44 7700 900123.",
    );
    if (!phone) return;
    // Bots fill the hidden field; they get a quiet success and nothing is stored.
    if (text("website")) {
      setSent({ reference: "D-000000" });
      return;
    }
    attempted.current = true;
    setBusy(true);
    try {
      const { data, error: rpcError } = await getSupabase().rpc("submit_demo_request", {
        p_client_request_id: requestId.current,
        p_name: text("name"),
        p_gym_name: text("gym"),
        p_phone: phone,
        p_city: text("city") || null,
        p_member_count: text("size") || null,
        p_message: text("message") || null,
      });
      if (rpcError) throw new Error(rpcError.message);
      setSent({ reference: (data as { reference: string }).reference });
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "";
      // Validation and rate-limit messages from the server are written for the visitor.
      setError(
        /Enter|already have|Too many/.test(message)
          ? message
          : "We could not send your request. Check your connection and try again, or email hello@twoplus.fit.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="mk-request-done" role="status">
        <h3>Request received</h3>
        <p>
          Reference <strong>{sent.reference}</strong>. We will call you on the number
          you gave to set up a time. Quote the reference if you email us.
        </p>
        <button
          type="button"
          className="mk-link"
          onClick={() => {
            requestId.current = crypto.randomUUID();
            setSent(null);
          }}
        >
          Send another request
        </button>
      </div>
    );
  }

  return (
    <form
      className="mk-request"
      onSubmit={submit}
      onChange={() => {
        if (attempted.current) {
          requestId.current = crypto.randomUUID();
          attempted.current = false;
        }
      }}
    >
      <label>
        Your name
        <input name="name" required minLength={2} maxLength={80} autoComplete="name" />
      </label>
      <label>
        Gym name
        <input name="gym" required minLength={2} maxLength={120} autoComplete="organization" />
      </label>
      <label>
        <span>Mobile number {!inIndia && <span className="mk-optional">with country code</span>}</span>
        <input
          name="phone"
          required
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder={inIndia ? "98765 43210" : "+44 7700 900123"}
          aria-invalid={phoneError ? true : undefined}
          aria-describedby={phoneError ? "mk-phone-error" : undefined}
          onChange={() => phoneError && setPhoneError("")}
        />
        {phoneError && (
          <span className="mk-field-error" id="mk-phone-error">
            {phoneError}
          </span>
        )}
      </label>
      <label>
        <span>City <span className="mk-optional">optional</span></span>
        <input name="city" maxLength={80} autoComplete="address-level2" />
      </label>
      <label>
        <span>Members today <span className="mk-optional">optional</span></span>
        <select name="size" defaultValue="">
          <option value="">Choose</option>
          <option value="under_100">Under 100</option>
          <option value="100_300">100 to 300</option>
          <option value="300_plus">More than 300</option>
        </select>
      </label>
      <label className="mk-request-wide">
        <span>Anything we should know <span className="mk-optional">optional</span></span>
        <textarea name="message" rows={3} maxLength={1000} />
      </label>
      <label className="mk-honeypot" aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      {error && (
        <p className="mk-field-error mk-request-wide" role="alert">
          {error}
        </p>
      )}
      <div className="mk-request-wide mk-request-foot">
        <button type="submit" className="mk-button mk-button--lg" disabled={busy}>
          {busy ? "Sending…" : "Request a demo"}
        </button>
        <p>
          We use your number only to arrange the demo. See our{" "}
          <a href="/privacy">privacy notice</a>.
        </p>
      </div>
    </form>
  );
}
