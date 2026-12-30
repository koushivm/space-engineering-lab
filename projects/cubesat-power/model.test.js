"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const near = require("../../tests/check");
const model = require("./model");
const base = Object.values(model.presets)[0];

test("zero beta matches the geometric eclipse fraction", () => {
  const { period, dark } = model.lighting(500, 0);
  near(dark / period, Math.asin(6371 / 6871) / Math.PI);
  near(period / 60, 94.47, 0.01);
  near(model.lighting(600, 40).dark, model.lighting(600, -40).dark);
});
test("continuous daylight has no eclipse and clips charge at capacity", () => {
  const d = model.solve({ ...base, beta: 90, initial: 100 });
  near(d.metrics.shadow_min, 0);
  near(d.metrics.curtailed_Wh, ((base.array - base.sunLoad) * base.orbits * d.metrics.period_min) / 60);
  near(d.metrics.final_pct, 100);
  near(d.metrics.eclipseBattery_Wh, 0);
  assert.equal(d.shadows.length, 0);
});
test("bus energy conservation with curtailment, empty batteries and conversion losses", () => {
  for (const p of [...Object.values(model.presets), { ...base, initial: 0, array: 0 }]) {
    const { rows, metrics: m } = model.solve(p);
    let into = 0,
      out = 0;
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const energy = ((r.array_W - r.load_W) * (r.time_min - rows[i - 1].time_min)) / 60;
      into += Math.max(0, energy);
      out += Math.max(0, -energy);
      assert.ok(r.stored_Wh >= 0 && r.stored_Wh <= p.capacity);
    }
    const eta = p.efficiency / 100;
    near(
      ((m.final_pct - p.initial) * p.capacity) / 100,
      (into - m.curtailed_Wh) * eta - (out - m.unmet_Wh) / eta,
    );
  }
});
test("steady array sizing sustains the initial charge with adequate headroom", () => {
  const array = model.solve(base).metrics.sustainableArray_W;
  const m = model.solve({ ...base, array, capacity: 80, orbits: 20 }).metrics;
  near(m.final_pct, base.initial);
  near(m.unmet_Wh, 0);
});
test("undersupply produces unmet energy after storage is drained", () => {
  const d = model.solve({ ...base, array: 0, initial: 0, sunLoad: 5, darkLoad: 5 });
  near(d.metrics.unmet_Wh, (5 * base.orbits * d.metrics.period_min) / 60);
  near(d.metrics.final_pct, 0);
});
