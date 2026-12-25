// GST helpers shared by the forms, the bill and the demo gym. The database
// (0027) does the real split; splitGst mirrors it for the demo gym only.

// Gyms moved to 5% without input tax credit on 22 September 2025. 18% stays for
// other things a gym bills, such as merchandise.
export const GST_RATES = [0, 500, 1800];

const GSTIN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Upper-cased GSTIN, "" when blank. Throws on a wrong shape or check digit. */
export function parseGstin(value: string): string {
  const gstin = value.replace(/\s/g, "").toUpperCase();
  if (!gstin) return "";
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const product = CHARS.indexOf(gstin[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(product / 36) + (product % 36);
  }
  if (!GSTIN.test(gstin) || CHARS[(36 - (sum % 36)) % 36] !== gstin[14])
    throw new Error("That GSTIN is not valid. Check it against your GST certificate.");
  return gstin;
}

export function parseSac(value: string): string {
  const sac = value.trim();
  if (sac && !/^99[0-9]{2,4}$/.test(sac))
    throw new Error("A SAC code is 4 to 6 digits and starts with 99");
  return sac;
}

/** The plan form's GST fields, or nothing when the form did not show them. */
export function planGst(data: FormData): { tax_rate_bp?: number; sac_code?: string | null } {
  if (!data.has("tax_rate_bp")) return {};
  return {
    tax_rate_bp: Number(data.get("tax_rate_bp")),
    sac_code: parseSac(String(data.get("sac_code") || "")) || null,
  };
}

export function splitGst(totalMinor: number, rateBp: number) {
  const taxable_minor = Math.round((totalMinor * 10000) / (10000 + rateBp));
  const tax = totalMinor - taxable_minor;
  const cgst_minor = Math.floor(tax / 2);
  return { taxable_minor, cgst_minor, sgst_minor: tax - cgst_minor, igst_minor: 0 };
}
