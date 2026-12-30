"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const near = require("../../tests/check");
const model = require("./model");
const cases = Object.values(model.presets);
const baseline = cases[0];
test("a uniform stellar disk loses the squared radius ratio during full overlap", () => {
  const m = model.solve({ ...baseline, noise: 0 }).metrics;
  near(m.depth_ppm, 6400);
  near(m.fitted_ppm, 6400);
  near(m.uncertainty_ppm, 0);
});
test("edge-on duration matches the circular central-transit expression", () => {
  const p = { ...baseline, impact: 0 },
    m = model.solve(p).metrics;
  near(m.duration_h, ((p.period * 24) / Math.PI) * Math.asin((1 + p.ratio / 100) / p.scaled));
});
test("grazes are shallower, and a geometric miss has no fitted depth", () => {
  const m = model.solve(cases[1]).metrics;
  assert.ok(m.depth_ppm > 0 && m.depth_ppm < 14400);
  near(m.full_h, 0);
  const miss = model.solve({ ...baseline, impact: 1.2 }).metrics;
  near(miss.duration_h, 0);
  assert.equal(miss.fitted_ppm, null);
});
test("the analytic light curve is symmetric around conjunction", () => {
  const { rows } = model.solve(cases[2]);
  rows.forEach((r, i) => near(r.flux_ppm, rows.at(-i - 1).flux_ppm));
});
test("seeded observations reproduce while doubled noise doubles uncertainty", () => {
  const a = model.solve(baseline),
    b = model.solve({ ...baseline, noise: baseline.noise * 2 });
  assert.deepEqual(a.rows, model.solve(baseline).rows);
  near(b.metrics.uncertainty_ppm, 2 * a.metrics.uncertainty_ppm);
  assert.notEqual(a.metrics.fitted_ppm, model.solve({ ...baseline, seed: 42 }).metrics.fitted_ppm);
});
