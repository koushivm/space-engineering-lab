"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const near = require("../../tests/check");
const model = require("./model");
const cases = Object.values(model.presets);
const baseline = cases[0];
test("integrated heat balance matches stored thermal energy", () => {
  for (const p of cases) {
    const m = model.solve(p).metrics;
    near(p.capacity * (m.final_C - p.initial), 3600 * (m.received_Wh - m.emitted_Wh), 0.00001);
  }
});
test("constant equilibrium under continuous illumination is stationary", () => {
  const p = { ...baseline, dark: 0 };
  const initial = model.solve(p).metrics.dayEquilibrium_C;
  const d = model.solve({ ...p, initial });
  near(d.metrics.swing_K, 0);
  assert.equal(d.shadows.length, 0);
});
test("a cold isolated radiator cools monotonically", () => {
  const result = model.solve({ ...baseline, projected: 0, internal: 0 });
  assert.ok(result.rows.every((r, i, a) => !i || r.temperature_C < a[i - 1].temperature_C));
});
test("each shadow begins and ends at the specified phase", () => {
  const p = { ...baseline, period: 96.43, dark: 31.4 };
  const d = model.solve(p);
  assert.equal(d.shadows.length, p.orbits);
  d.shadows.forEach(([a, b], i) => {
    near(b, (i + 1) * p.period);
    near(b - a, (p.period * p.dark) / 100);
  });
});
test("greater heat capacity damps the first-orbit temperature swing", () => {
  const swing = (capacity) => model.solve({ ...baseline, capacity, orbits: 1 }).metrics.swing_K;
  assert.ok(swing(21000) < swing(4200));
});
