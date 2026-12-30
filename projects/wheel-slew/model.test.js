"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const near = require("../../tests/check");
const model = require("./model");
const cases = Object.values(model.presets);
const baseline = cases[0];
test("an integrated rate profile reaches the requested angle at rest", () => {
  for (const p of cases) {
    const { rows } = model.solve(p);
    let area = 0;
    rows.slice(1).forEach((r, i) => {
      area += ((r.rate_deg_s + rows[i].rate_deg_s) * (r.time_s - rows[i].time_s)) / 2;
    });
    near(area, p.angle);
    near(rows[0].rate_deg_s, 0);
    near(rows.at(-1).rate_deg_s, 0);
    near(rows.at(-1).angle_deg, p.angle);
  }
});
test("wheel and body angular momentum cancel", () => {
  for (const p of cases)
    for (const r of model.solve(p).rows) {
      near(r.wheelMomentum_mNms + (1000 * p.inertia * r.rate_deg_s * Math.PI) / 180, 0);
      assert.ok(Math.abs(r.wheelMomentum_mNms) <= p.storage + 1e-10);
    }
});
test("the small-angle triangular solution has no coast interval", () => {
  const p = cases[2],
    m = model.solve(p).metrics;
  near(m.coast_s, 0);
  near(m.turn_s, 2 * Math.sqrt((((p.angle * Math.PI) / 180) * p.inertia * 1000) / p.torque));
});
test("a saturated wheel limits speed and misses the window", () => {
  const m = model.solve(cases[1]).metrics;
  near(m.peakMomentum_mNms, cases[1].storage);
  assert.ok(m.margin_s < 0);
  assert.equal(m.limiter, "Wheel momentum");
});
test("settling changes availability but leaves the trajectory alone", () => {
  const a = model.solve(baseline),
    b = model.solve({ ...baseline, settle: baseline.settle + 5 });
  near(b.metrics.ready_s, a.metrics.ready_s + 5);
  assert.deepEqual(a.rows, b.rows);
});
