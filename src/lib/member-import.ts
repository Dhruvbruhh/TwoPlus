/**
 * Member CSV import. One header mapper handles exports from gyms, sheets and
 * other CRMs: it looks for name, phone, email, member code and joining date by
 * header name. Rows with a bad field are returned with an error instead of
 * being dropped, so the preview can show exactly what will not import.
 *
 * shortcut: this validates shape, not ownership; the API still checks duplicate
 * phone/email and the organisation on write. Upgrade if imports grow past a few
 * hundred rows at a time.
 */

export type MemberImportRow = {
  line: number;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  member_code: string;
  joined_on: string;
  error?: string;
  state?: "imported" | "skipped";
  result?: string;
};

/** RFC-4180 reader: quoted fields, escaped quotes, CR/LF. */
function parseCsvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') {
      quoted = true;
    } else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    if (row.some((f) => f !== "")) rows.push(row);
  }
  return rows;
}

/** Digits only, with the Indian country code and trunk zero removed, so
 *  "+91 90000 00001", "091 90000 00001" and "9000000001" match. */
export function phoneKey(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

function pick(headers: string[], ...needles: string[]): number {
  for (const needle of needles) {
    const i = headers.findIndex((h) => h === needle);
    if (i >= 0) return i;
  }
  for (const needle of needles) {
    const i = headers.findIndex((h) => h.includes(needle));
    if (i >= 0) return i;
  }
  return -1;
}

function normDate(raw: string): string | null {
  const s = raw.trim();
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  const dmy = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return null;
}

function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function parseMemberCsv(text: string): MemberImportRow[] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const tabs = (firstLine.match(/\t/g) ?? []).length;
  const semis = (firstLine.match(/;/g) ?? []).length;
  const commas = (firstLine.match(/,/g) ?? []).length;
  const delimiter = tabs > semis && tabs > commas ? "\t" : semis > commas ? ";" : ",";

  const rows = parseCsvRows(text.replace(/^\uFEFF/, ""), delimiter);
  if (rows.length < 2) throw new Error("This file has no member rows.");

  const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/[*_]/g, " ").replace(/\s+/g, " "));
  const firstName = pick(headers, "first name", "firstname");
  const lastName = pick(headers, "last name", "lastname");
  const fullName = pick(headers, "full name", "member name", "name");
  const phone = pick(headers, "phone number", "mobile number", "phone", "mobile", "contact");
  const email = pick(headers, "email address", "email", "e mail");
  const code = pick(headers, "member code", "member id", "memberid", "code");
  const joined = pick(headers, "joined on", "joined", "join date", "joining date", "start date");

  if ((fullName < 0 && firstName < 0) || phone < 0) {
    throw new Error("The CSV needs a name column and a phone column.");
  }

  const today = todayLocal();
  const byPhone = new Map<string, number>();
  const byCode = new Map<string, number>();
  const out: MemberImportRow[] = [];

  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const line = r + 1;
    const first = firstName >= 0 ? (cols[firstName] ?? "").trim() : "";
    const last = lastName >= 0 ? (cols[lastName] ?? "").trim() : "";
    const rawName = fullName >= 0 ? (cols[fullName] ?? "").trim() : "";
    let firstPart = first;
    let lastPart = last;
    if (!firstPart && rawName) {
      const parts = rawName.split(/\s+/);
      firstPart = parts.shift() ?? "";
      lastPart = parts.join(" ");
    }
    const row: MemberImportRow = {
      line,
      first_name: firstPart,
      last_name: lastPart,
      phone: phone >= 0 ? (cols[phone] ?? "").trim() : "",
      email: email >= 0 ? (cols[email] ?? "").trim() : "",
      member_code: code >= 0 ? (cols[code] ?? "").trim() : "",
      joined_on: joined >= 0 ? (cols[joined] ?? "").trim() : "",
    };

    if (!row.first_name) row.error = "Name is missing";
    else if (!row.phone) row.error = "Phone is missing";
    else if (!/^[0-9+() -]{6,20}$/.test(row.phone)) row.error = "Phone does not look valid";
    else if (row.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email)) row.error = "Email does not look valid";
    else if (row.joined_on) {
      const date = normDate(row.joined_on);
      if (!date) row.error = "Joining date is not a date";
      else if (date > today) row.error = "Joining date cannot be in the future";
      else row.joined_on = date;
    }

    if (!row.error) {
      const phoneKeyValue = phoneKey(row.phone);
      const codeKey = row.member_code.toLowerCase();
      if (byPhone.has(phoneKeyValue)) row.error = `Duplicate phone in this file (row ${byPhone.get(phoneKeyValue)})`;
      else if (codeKey && byCode.has(codeKey)) row.error = `Duplicate member code in this file (row ${byCode.get(codeKey)})`;
      else {
        byPhone.set(phoneKeyValue, line);
        if (codeKey) byCode.set(codeKey, line);
      }
    }
    out.push(row);
  }

  if (!out.length) throw new Error("This file has no member rows.");
  return out;
}

/**
 * The rows that did not import, as a CSV the desk can fix in a spreadsheet and
 * import again. Same columns as the import, plus the reason, so the fixed file
 * goes straight back in (the importer ignores the extra column).
 */
export function rejectedRowsCsv(rows: MemberImportRow[]): string {
  const cell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const lines = rows
    .filter((r) => r.error)
    .map((r) =>
      [r.first_name, r.last_name, r.phone, r.email, r.member_code, r.joined_on, `Row ${r.line}: ${r.error}`]
        .map(cell)
        .join(","),
    );
  return ["first name,last name,phone,email,member code,joined date,problem", ...lines].join("\r\n");
}
