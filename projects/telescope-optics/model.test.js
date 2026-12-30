"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const near = require("../../tests/check");
const model = require("./model");
const cases = Object.values(model.presets);
const baseline = cases[0];
test("Airy profile has the analytic peak, first zero and first ring", () => {
  near(model.airy(0), 1);
  near(model.airy(3.8317059702), 0, 1e-16);
  near(model.airy(5.1356223), 0.01749786, 1e-7);
});
test("coincident identical stars add intensity, not amplitude", () => {
  const d = model.solve({ ...baseline, separation: 0, brightness: 100 });
  near(d.metrics.peak, 2);
  assert.equal(d.metrics.rayleighAperture_m, null);
});
test("doubling aperture halves the angular Rayleigh limit", () => {
  const a = model.solve(baseline).metrics,
    b = model.solve({ ...baseline, diameter: baseline.diameter * 2 }).metrics;
  near(a.rayleigh_mas, 2 * b.rayleigh_mas);
  near(a.rayleigh_mas, 57.65, 0.01);
});
test("equal stars have mirror-symmetric profiles", () => {
  const { rows } = model.solve({ ...baseline, brightness: 100 });
  rows.forEach((r, i) => near(r.intensity, rows.at(-1 - i).intensity));
});
test("the aperture at the Rayleigh threshold reproduces the supplied separation", () => {
  const a = model.solve(baseline).metrics,
    b = model.solve({ ...baseline, diameter: a.rayleighAperture_m }).metrics;
  near(b.separationInRadii, 1);
  near(a.projected_AU, 1.43);
});
