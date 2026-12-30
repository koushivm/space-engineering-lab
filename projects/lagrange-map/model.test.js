"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const near = require("../../tests/check");
const model = require("./model");
const cases = Object.values(model.presets);
const baseline = cases[0];
test("all three collinear roots balance forces in their respective intervals", () => {
  for (const mu of [0.00001, baseline.mu, 0.1085, 0.5]) {
    const [a, b, c] = model.points(mu);
    assert.ok(c.x < -mu && -mu < a.x && a.x < 1 - mu && b.x > 1 - mu);
    for (const pt of [a, b, c]) near(model.gradient(pt.x, mu), 0);
  }
});
test("triangular points are one separation from both masses", () => {
  const mu = baseline.mu;
  for (const { x, y, critical } of model.points(mu).slice(3)) {
    near(Math.hypot(x + mu, y), 1);
    near(Math.hypot(x - 1 + mu, y), 1);
    near(critical, 3 - mu * (1 - mu));
  }
});
test("equal masses give a symmetric collinear solution", () => {
  const [a, b, c] = model.points(0.5);
  near(a.x, 0);
  near(b.x, -c.x);
  near(b.critical, c.critical);
  assert.equal(model.solve(cases[2]).metrics.triangleStable, false);
});
test("the Earth–Moon inner and outer points match reference distances", () => {
  const m = model.solve(baseline).metrics;
  near(m.inner_km, 58019, 1);
  near(m.outer_km, 64515, 1);
});
test("passages only open as C decreases and have zero width at equality", () => {
  const m = model.solve(baseline).metrics;
  const { rows, initial } = model.solve({ ...baseline, center: m.L1_C });
  assert.equal(rows[initial].L1_open, false);
  assert.equal(rows[initial + 1].L1_open, true);
  rows.slice(1).forEach((r, i) => assert.ok(r.openCount >= rows[i].openCount));
});
