import test from "node:test";
import assert from "node:assert/strict";
import { leadFunnel, rate } from "../src/lib/funnel.ts";

const leads = [
  { source: "walk_in", status: "new", created_at: "2026-12-10T05:00:00Z" },
  { source: "walk_in", status: "converted", created_at: "2026-12-01T05:00:00Z" },
  { source: "social", status: "follow_up", created_at: "2026-12-12T05:00:00Z" },
  { source: "social", status: "contacted", created_at: "2026-12-12T05:00:00Z" },
  { source: "social", status: "trial_booked", created_at: "2026-12-13T05:00:00Z" },
  { source: "social", status: "lost", created_at: "2026-10-01T05:00:00Z" },
];

test("funnel: every lead lands in exactly one stage", () => {
  const f = leadFunnel(leads);
  assert.equal(f.total, 6);
  assert.deepEqual(
    f.stages.map((s) => [s.label, s.n]),
    [["New", 1], ["In touch", 2], ["Trial", 1], ["Joined", 1], ["Lost", 1]],
  );
  assert.equal(f.stages.reduce((n, s) => n + s.n, 0), f.total);
});

test("funnel: sources sorted by volume, with joined and lost", () => {
  assert.deepEqual(leadFunnel(leads).sources, [
    { source: "social", leads: 4, joined: 0, lost: 1 },
    { source: "walk_in", leads: 2, joined: 1, lost: 0 },
  ]);
});

test("funnel: period filter keeps leads from that day on", () => {
  const f = leadFunnel(leads, "2026-12-10");
  assert.equal(f.total, 4);
  assert.equal(f.sources.find((s) => s.source === "walk_in")?.joined, 0);
});

test("rate: whole percent, dash for no leads", () => {
  assert.equal(rate(1, 3), "33%");
  assert.equal(rate(0, 0), "—");
});
