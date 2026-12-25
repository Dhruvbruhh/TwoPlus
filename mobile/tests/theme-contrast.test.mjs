import { test } from "node:test";
import assert from "node:assert/strict";
import { PALETTES } from "../src/lib/palettes.ts";

// Checks text contrast in every palette x variant, with glass panes
// composited over the brightest backdrop blob.
const parse = (c) => {
  if (c.startsWith("#")) return [0, 2, 4].map((k) => parseInt(c.slice(1 + k, 3 + k), 16)).concat(1);
  const m = c.match(/[\d.]+/g).map(Number);
  return [m[0], m[1], m[2], m[3] ?? 1];
};
const over = (top, under) => {
  const [r, g, b, a] = parse(top);
  return [r * a + under[0] * (1 - a), g * a + under[1] * (1 - a), b * a + under[2] * (1 - a)];
};
const lum = (rgb) =>
  rgb
    .map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (fg, bg) => {
  const [x, y] = [lum(over(fg, bg)), lum(bg)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

for (const [palette, { swatch: _swatch, ...variants }] of Object.entries(PALETTES)) {
  for (const [name, p] of Object.entries(variants)) {
    test(`theme ${palette} ${name}: every text colour clears 4.5:1 on panes and on the backdrop`, () => {
      const canvas = parse(p.canvas).slice(0, 3);
      const grounds = [canvas, ...["blobA", "blobB", "blobC"].filter((k) => p[k] !== "transparent").map((k) => over(p[k], canvas))];
      for (const ground of grounds) {
        const pane = over(p.paneFill, ground);
        for (const fg of ["text", "textMuted", "textFaint", "success", "warning", "danger"]) {
          assert.ok(ratio(p[fg], pane) >= 4.5, `${palette} ${name} ${fg} on pane: ${ratio(p[fg], pane).toFixed(2)}`);
        }
        for (const fg of ["text", "textMuted", "textFaint"]) {
          assert.ok(ratio(p[fg], ground) >= 4.5, `${palette} ${name} ${fg} on backdrop: ${ratio(p[fg], ground).toFixed(2)}`);
        }
        const hero = over(p.heroFill, ground);
        assert.ok(ratio(p.onInkMuted, hero) >= 4.5, `${palette} ${name} onInkMuted on hero`);
        assert.ok(ratio(p.onAccent, over(p.accent, ground)) >= 4.5, `${palette} ${name} button label`);
      }
    });
  }
}
