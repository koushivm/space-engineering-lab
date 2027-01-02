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
  for (const p of [...Object.values(model.presets).filter(p => !p.plane && p.strategy === 'direct'), { ...base, body: "Moon", start: 150000, end: 1 }]) {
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

test("inclined and multileg coasts conserve 3D angular momentum and energy on each leg", () => {
  for (const p of Object.values(model.presets)) {
    const { rows, arcs, geometry: {mu}, burns, metrics } = model.solve(p);
    near(burns.reduce((s,b) => s + b.turn_deg, 0), p.plane);
    near(burns.reduce((s,b) => s + b.fuel_kg, 0), metrics.propellant_kg);
    for (const b of burns) near(Math.hypot(b.along_m_s,b.normal_m_s), b.dv_m_s);
    for (const r of rows) {
      const {x_km:x,y_km:y,z_km:z,vx_km_s:u,vy_km_s:v,vz_km_s:w} = r;
      const arc = arcs[r.leg - 1];
      near((u*u+v*v+w*w)/2 - mu/Math.hypot(x,y,z), -mu/(2*(arc?.a ?? r.radius_km)));
      near(y*w-z*v, 0);
      near(z*u-x*w, -r.h_km2_s * Math.sin(arc?.tilt ?? 0));
      near(x*v-y*u, r.h_km2_s * Math.cos(arc?.tilt ?? 0));
    }
    near(rows[0].altitude_km,p.start);
    near(rows.at(-1).altitude_km,p.end);
    near(rows.at(-1).time_s,metrics.coast_s);
  }
});
test("high apoapsis has a continuous position and two distinct velocity limits", () => {
  const {rows,burns,metrics} = model.solve(model.presets["High apoapsis return"]);
  const a = rows[240], b = rows[241];
  for (const k of ["time_s","x_km","y_km","z_km"]) near(a[k],b[k]);
  near(1000*Math.hypot(...["vx_km_s","vy_km_s","vz_km_s"].map(k=>a[k]-b[k])),burns[1].dv_m_s);
  assert.ok(metrics.high_s > metrics.direct_s);
  assert.ok(metrics.high_m_s < metrics.direct_m_s);
  assert.throws(()=>model.solve({...base,strategy:"high",apex:base.end}),RangeError);
});
test("split-angle minimum improves on either endpoint and pure rotation has a closed form", () => {
  const p = model.presets["Inclined parking orbit"];
  const {burns, metrics:m} = model.solve(p);
  assert.ok(burns[0].turn_deg > 1 && burns[0].turn_deg < 4);
  const dv = (b,deg) => 1000*Math.sqrt(b.before_km_s**2 + b.after_km_s**2 -
    2*b.before_km_s*b.after_km_s*Math.cos(deg*Math.PI/180));
  for (let i=0;i<=1000;++i) {
    const t=p.plane*i/1000;
    assert.ok(m.deltaV_m_s <= dv(burns[0],t)+dv(burns[1],p.plane-t)+1e-7);
  }
  const same = model.solve({...p,end:p.start});
  near(same.metrics.deltaV_m_s,2000*Math.sqrt(same.geometry.mu/same.geometry.r1)*Math.sin(p.plane*Math.PI/360));
  near(same.metrics.coast_s,0);
});
test("hardware margins, laminar mesh convergence and out-of-domain reporting", () => {
  const {metrics:m} = model.solve(base);
  near(m.stress_MPa,80);
  near(m.extension_mm,80*180/69000);
  near(m.firing_s*m.massFlow_kg_s,m.propellant_kg);
  const err = n => { const f=model.pipeFlow(base,m.massFlow_kg_s,n); return Math.abs(f.drop_Pa/f.exact_Pa-1); };
  assert.ok(err(48)<0.0005 && err(48)<err(24)/3.9);
  const bad = model.solve({...base, dry:500, area:10, viscosity:1}).metrics;
  assert.equal(bad.fuelFeasible,false);
  assert.ok(bad.yieldUtilization>1);
  assert.equal(bad.pressureDrop_Pa,null);
});
test("version 1 cases and extreme inclinations remain usable", () => {
  near(model.solve(require("./example.json").inputs).metrics.deltaV_m_s,3856.6888432648157);
  const retro = model.solve({...base,plane:180,strategy:"high"});
  assert.ok( retro.rows.at(-1).vy_km_s < 0 );
});
