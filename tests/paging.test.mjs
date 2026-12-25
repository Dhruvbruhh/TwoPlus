// Lists must not stop silently at one page. PostgREST is faked at fetch level,
// so the real query builder and paging code run.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createServer } from "vite";

process.env.VITE_SUPABASE_URL = "http://fake.test";
process.env.VITE_SUPABASE_ANON_KEY = "test";
const TOTAL = 1200;
let calls = [];
globalThis.fetch = async (input) => {
  const url = new URL(typeof input === "string" ? input : input.url);
  calls.push(url);
  const offset = Number(url.searchParams.get("offset") ?? 0);
  const limit = Number(url.searchParams.get("limit") ?? 1000);
  const rows = url.pathname.endsWith("/member_health")
    ? []
    : Array.from({ length: TOTAL }, (_, i) => ({ id: `row-${i}` })).slice(offset, offset + Math.min(limit, 1000));
  return new Response(JSON.stringify(rows), { status: 200, headers: { "content-type": "application/json" } });
};
// configFile: false skips the Cloudflare plugin, whose local Worker runtime
// kept the test process alive after vite.close(). Only the "@" alias is needed.
const vite = await createServer({
  configFile: false,
  resolve: { alias: { "@": new URL("../src", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1") } },
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});
after(() => vite.close());
const api = await vite.ssrLoadModule("/src/lib/api.ts");

for (const fn of ["listMembers", "listMemberships", "listEnquiries", "listClasses", "listClassBookings", "listExpenses", "listInvoices", "listPayments", "listAttendance"]) {
  test(`${fn} returns every row of a large gym, once`, async () => {
    const rows = await api[fn]("org");
    assert.equal(rows.length, TOTAL);
    assert.equal(new Set(rows.map((r) => r.id)).size, TOTAL);
  });
}

test("an explicit limit is respected and costs one request", async () => {
  calls = [];
  assert.equal((await api.listPayments("org", { limit: 20 })).length, 20);
  assert.equal(calls.length, 1);
});
