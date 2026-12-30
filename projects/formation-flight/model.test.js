"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const near = require("../../tests/check");
const model = require("./model");
const cases = Object.values(model.presets);
const baseline = cases[0];
test("HCW state starts at the specified position and rate", () => {
  const r = model.solve(baseline).rows[0];
  near(r.radial_m, baseline.radial);
  near(r.along_m, baseline.along);
  near(r.vx_m_s, baseline.rate / 1000);
});
test("closed formation traces the expected 2:1 ellipse", () => {
  const { rows, metrics } = model.solve(cases[1]);
  for (const r of rows) near((r.radial_m / 50) ** 2 + (r.along_m / 100) ** 2, 1);
  near(metrics.closest_m, 50);
  near(metrics.sampledMax_m, 100);
});
test("positive and negative drift accumulate once per orbit", () => {
  for (const drift of [-200, 0, 250]) {
    const { metrics: m } = model.solve({ ...baseline, drift, orbits: 8 });
    near(m.finalDrift_m, 8 * drift);
  }
});
test("the linearized energy integral is conserved across all presets", () => {
  for (const p of cases) {
    const { rows, metrics: m } = model.solve(p),
      n = (2 * Math.PI) / m.period_s;
    const integral = (r) => r.relativeSpeed_m_s ** 2 - 3 * (n * r.radial_m) ** 2;
    rows.forEach((r) => near(integral(r), integral(rows[0]), 1e-12));
  }
});
test("one quarter orbit brings the close pass to the chief", () => {
  const m = model.solve(cases[2]).metrics;
  near(m.closest_m, 0);
  near(m.closest_s, m.period_s / 4);
  assert.ok(m.clearance_m < 0);
});
