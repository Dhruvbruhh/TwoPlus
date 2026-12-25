/**
 * Demo request phone numbers, stored as 10 digits for India (as before 0044)
 * and as +<country code><number> for everywhere else. Keep in step with
 * submit_demo_request() in supabase/migrations/0044_demo_phone_any_country.sql.
 */

/** Without a country code only a number typed in India is clear; returns "" when invalid. */
export function demoPhone(raw: string, inIndia: boolean): string {
  const text = raw
    .replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x966))
    .replace("(0)", "")
    .trim();
  const digits = text.replace(/\D/g, "").replace(/^00/, "");
  const international = /^(\+|00)/.test(text);
  if (international && !digits.startsWith("91")) return /^[1-9]\d{7,14}$/.test(digits) ? `+${digits}` : "";
  if (!international && !inIndia) return "";
  const local = digits.replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(local) ? local : "";
}

/** The stored number with its country code, for tel: links. */
export const dialable = (phone: string) => (phone.startsWith("+") ? phone : `+91${phone}`);
