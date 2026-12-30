"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const near = require("../../tests/check");
const model = require("./model");
const base = Object.values(model.presets)[0];

test("Earth orbit raising matches a rounded 400 km to GEO-altitude benchmark", () => {
  const { metrics: m, rows } = model.solve(base);
  near(m.deltaV_m_s, 3857, 1);
  near(m.coast_s / 3600, 5.29, 0.01);
  near(rows[0].altitude_km, 400);
  near(rows.at(-1).altitude_km, 35793);
  near(m.final_kg + m.propellant_kg, base.mass);
  near(9.80665 * base.isp * Math.log(base.mass / m.final_kg), m.deltaV_m_s);
});
test("reverse transfers exchange and negate impulses", () => {
  const a = model.solve(base).metrics;
  const b = model.solve({ ...base, start: base.end, end: base.start }).metrics;
  near(a.departure_m_s, -b.arrival_m_s);
  near(a.arrival_m_s, -b.departure_m_s);
  near(a.deltaV_m_s, b.deltaV_m_s);
  near(a.coast_s, b.coast_s);
});
test("identical orbits use no fuel or coast time", () => {
  const d = model.solve({ ...base, end: base.start });
  assert.equal(d.rows.length, 1);
  near(d.metrics.propellant_kg, 0);
  near(d.metrics.coast_s, 0);
});
test("trajectory conserves specific energy and satisfies Kepler's equation", () => {
  for (const p of [...Object.values(model.presets), { ...base, body: "Moon", start: 150000, end: 1 }]) {
    const { metrics: m, geometry: g, rows } = model.solve(p);
    const e = (g.r2 - g.r1) / (g.r1 + g.r2);
    for (const r of rows) {
      near(r.speed_km_s ** 2 / 2 - g.mu / r.radius_km, -g.mu / (2 * m.semimajor_km));
      const E = Math.atan2(r.y_km / Math.sqrt(1 - e * e), r.x_km + m.semimajor_km * e);
      near(E - e * Math.sin(E), (Math.PI * r.time_s) / m.coast_s);
    }
  }
});
test("specific impulse reduces fuel demand without changing geometry", () => {
  const a = model.solve(base),
    b = model.solve({ ...base, isp: 2 * base.isp });
  assert.ok(a.metrics.propellant_kg > b.metrics.propellant_kg);
  assert.deepEqual(a.rows, b.rows);
});

test("very large mass ratios retain a positive final mass", () => {
  const m = model.solve({ ...base, start: 1, end: 150000, isp: 30 }).metrics;
  assert.ok(m.final_kg > 0);
  near(9.80665 * 30 * Math.log(base.mass / m.final_kg), m.deltaV_m_s);
});
