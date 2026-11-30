/**
 * Parses a workout-history CSV exported by Strong, Hevy or FitNotes into a flat
 * list of sets. One flexible column mapper covers all three (and most others):
 * it finds the date, exercise, reps and weight columns by header name rather
 * than hard-coding each app's layout.
 *
 * shortcut: assumes kg unless a unit column or the weight header says lb.
 * Weird or non-English headers may not map; those rows are skipped, not
 * guessed. Upgrade with a per-app profile if a real export fails.
 */

export type ImportSet = { date: string; exercise: string; reps: number | null; weightKg: number | null };
export type ParsedCsv = { format: string; sets: ImportSet[]; skipped: number };

const LB_TO_KG = 0.453592;

/** Minimal RFC-4180 reader: handles quoted fields, escaped quotes, CR/LF. */
export function parseCsvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
    } else if (c === '"') {
      quoted = true;
    } else if (c === delimiter) {
      row.push(field); field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); if (row.some((f) => f !== "")) rows.push(row); }
  return rows;
}

function pick(headers: string[], ...needles: string[]): number {
  // Prefer an exact-ish match before a looser contains.
  for (const n of needles) {
    const i = headers.findIndex((h) => h === n);
    if (i >= 0) return i;
  }
  for (const n of needles) {
    const i = headers.findIndex((h) => h.includes(n));
    if (i >= 0) return i;
  }
  return -1;
}

/** "2024-01-15 18:30:00" or "2024-01-15T.." or "15/01/2024" -> "2024-01-15". */
function normDate(raw: string): string | null {
  const s = raw.trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[0];
  const dmy = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return null;
}

function num(raw: string): number | null {
  const t = String(raw).replace(",", ".").trim();
  if (t === "") return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

export function parseWorkoutCsv(text: string): ParsedCsv {
  const delimiter = (text.split("\n")[0].match(/;/g)?.length ?? 0) > (text.split("\n")[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows = parseCsvRows(text, delimiter);
  if (rows.length < 2) throw new Error("This file has no rows to import.");
  const headers = rows[0].map((h) => h.trim().toLowerCase());

  const di = pick(headers, "date", "start_time", "start time");
  const ei = pick(headers, "exercise name", "exercise_title", "exercise");
  const ri = pick(headers, "reps", "rep count");
  const wi = pick(headers, "weight_kg", "weight (kg)", "weight");
  const ui = pick(headers, "weight unit", "unit");
  if (di < 0 || ei < 0) throw new Error("Could not find a date and exercise column. Is this a Strong, Hevy or FitNotes export?");

  const format =
    headers.some((h) => h.includes("exercise_title")) ? "Hevy"
    : headers.some((h) => h.includes("category")) ? "FitNotes"
    : headers.some((h) => h.includes("set order") || h.includes("workout name")) ? "Strong"
    : "CSV";

  const weightInLb = wi >= 0 && headers[wi].includes("lb");
  const sets: ImportSet[] = [];
  let skipped = 0;
  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    const date = normDate(cols[di] ?? "");
    const exercise = (cols[ei] ?? "").trim();
    if (!date || !exercise) { skipped++; continue; }
    const reps = ri >= 0 ? num(cols[ri] ?? "") : null;
    let weightKg = wi >= 0 ? num(cols[wi] ?? "") : null;
    const lb = weightInLb || (ui >= 0 && /lb/i.test(cols[ui] ?? ""));
    if (weightKg != null && lb) weightKg = Math.round(weightKg * LB_TO_KG * 100) / 100;
    // A row with neither reps nor weight is a header artefact or a rest row.
    if (reps == null && weightKg == null) { skipped++; continue; }
    sets.push({ date, exercise, reps, weightKg });
  }
  if (!sets.length) throw new Error("No workout sets found in this file.");
  return { format, sets, skipped };
}
