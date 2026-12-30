"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const near = require("../../tests/check");
const model = require("./model");
const base = Object.values(model.presets)[0];
test("standard free-space loss at 1 GHz and 1 km", () => {
  near(model.loss(1, 1000), 92.45, 0.01);
  near(model.loss(2, 1000) - model.loss(1, 1000), 6.0206, 0.0001);
});
test("overhead pass reaches orbital altitude at closest approach", () => {
  const { rows, metrics: m } = model.solve({ ...base, peak: 90 });
  near(m.closest_km, base.altitude);
  near(rows[180].elevation_deg, 90);
  near(rows[0].elevation_deg, 0);
  near(rows.at(-1).time_s, -rows[0].time_s);
  near(rows[103].range_km, rows.at(-104).range_km);
});
test("a doubled rate costs 3.01 dB and shortens this contact", () => {
  const a = model.solve(base).metrics;
  const b = model.solve({ ...base, rate: 2 * base.rate }).metrics;
  near(a.maximumMargin_dB - b.maximumMargin_dB, 3.0103, 0.0001);
  assert.ok(a.contact_s > b.contact_s);
});
test("analytic contact duration agrees with a sampled link and mask intersection", () => {
  for (const p of Object.values(model.presets)) {
    const { metrics: m, rows } = model.solve(p);
    const sampled = rows.filter((row) => row.margin_dB >= 0 && row.elevation_deg >= p.mask).length;
    near((sampled * m.horizon_s) / (rows.length - 1), m.contact_s, m.horizon_s / 360);
    assert.ok(m.contact_s <= m.aboveMask_s && m.aboveMask_s <= m.horizon_s);
  }
});
test("blocked and underpowered links deliver no data", () => {
  for (const p of [
    { ...base, peak: base.mask },
    { ...base, eirp: -60 },
  ]) {
    const m = model.solve(p).metrics;
    near(m.contact_s, 0);
    near(m.delivered_MB, 0);
  }
});
test("payload excludes overhead and uses decimal megabytes", () => {
  const m = model.solve({ ...base, rate: 8000, eirp: 40, overhead: 25 }).metrics;
  near(m.delivered_MB, m.aboveMask_s * 0.75);
});
