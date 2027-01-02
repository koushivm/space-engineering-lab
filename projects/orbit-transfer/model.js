"use strict";

(() => {
  const { define, number, choice, earth, rad } = typeof require === "function" ? require("../../core") : Lab;
  const bodies = {
    Earth: earth,
    Mars: { radius: 3389.5, mu: 42828.37362 },
    Moon: { radius: 1737.4, mu: 4902.800118 },
  };
  const g0 = 9.80665;
  const defaults = {
    strategy: "direct", plane: 0, apex: 90000, dry: 300, thrust: 20000,
    area: 250, length: 180, modulus: 69, yieldMPa: 275,
    diameter: 60, pipe: 1, viscosity: 100, density: 1000,
  };
  const preset = (body, start, end, mass, isp, extra) =>
    ({ body, start, end, mass, isp, ...defaults, ...extra });

  // Axisymmetric finite volumes. The shear flux at each face follows from
  // summing the enclosed momentum sources for a unit axial pressure gradient.
  function pipeFlow(p, massFlow, cells = 48) {
    const R = p.diameter / 2000, eta = p.viscosity / 1000;
    const area = Math.PI * R ** 2;
    const mean = massFlow / (area * p.density);
    const reynolds = p.density * mean * 2 * R / eta;
    if (reynolds >= 2300) return { reynolds, mean, applicable: false };
    const dr = R / cells;
    let u = 0, flux = 0;
    const profile = [];
    for (let i = cells; i > 0; i--) {
      const face = i * dr;
      const force = Math.PI * face ** 2;
      const shear = force / (2 * Math.PI * face);
      u += shear / eta * dr * (i === cells ? 0.5 : 1);
      flux += u * Math.PI * (2 * i - 1) * dr ** 2;
      profile.push({ radius_mm: (face - dr / 2) * 1000, speed_m_s: u });
    }
    const gradient = mean * area / flux;
    for (const row of profile) row.speed_m_s *= gradient;
    return { applicable: true, reynolds, mean, profile: profile.reverse(),
      drop_Pa: gradient * p.pipe, exact_Pa: 8 * eta * p.pipe * mean / R ** 2 };
  }

  // Cancellation-resistant vector difference between pre/post tangential velocities.
  const impulse = (v, w, angle) =>
    1000 * Math.hypot(w - v, 2 * Math.sqrt(v * w) * Math.sin(angle / 2));

  function bestSplit(cost, angle) {
    if (!angle) return 0;
    const step = angle / 128;
    let best = 0;
    for (let i = 1; i <= 128; ++i) if (cost(i * step) < cost(best)) best = i * step;
    let lo = Math.max(0, best - step), hi = Math.min(angle, best + step);
    for (let i = 0; i < 50; i++) {
      const x = lo + (hi - lo) / 3, y = hi - (hi - lo) / 3;
      if (cost(x) < cost(y)) hi = y;
      else lo = x;
    }
    const mid = (lo + hi) / 2;
    return cost(mid) < cost(best) ? mid : best;
  }

  function leg(mu, from, to, tilt, sign) {
    const a = (from + to) / 2;
    return { a, e: (to - from) / (to + from), from, to, tilt, sign,
      duration: Math.PI * Math.sqrt(a ** 3 / mu),
      startSpeed: Math.sqrt(mu / from * (to / a)),
      endSpeed: Math.sqrt(mu / to * (from / a)) };
  }

  function plan(mu, r1, r2, angle, apex) {
    const v1 = Math.sqrt(mu / r1), v2 = Math.sqrt(mu / r2);
    const arcs = [], burns = [];
    let coast = 0;
    function burn(radius, before, after, turn) {
      burns.push({ burn: burns.length + 1, time_s: coast, radius_km: radius,
        before_km_s: before, after_km_s: after, turn_deg: turn / rad,
        dv_m_s: impulse(before, after, turn),
        along_m_s: 1000 * (after * Math.cos(turn) - before),
        normal_m_s: 1000 * after * Math.sin(turn) });
    }
    function addArc(arc) {
      arc.epoch = coast;
      arcs.push(arc);
      coast += arc.duration;
    }
    if (apex) {
      const first = leg(mu, r1, apex, 0, 1);
      const second = leg(mu, apex, r2, angle, -1);
      burn(r1, v1, first.startSpeed, 0);
      addArc(first);
      burn(apex, first.endSpeed, second.startSpeed, angle);
      addArc(second);
      burn(r2, second.endSpeed, v2, 0);
    } else if (r1 !== r2) {
      const transfer = leg(mu, r1, r2, 0, 1);
      const cost = x => impulse(v1, transfer.startSpeed, x) + impulse(transfer.endSpeed, v2, angle - x);
      transfer.tilt = bestSplit(cost, angle);
      burn(r1, v1, transfer.startSpeed, transfer.tilt);
      addArc(transfer);
      burn(r2, transfer.endSpeed, v2, angle - transfer.tilt);
    } else if (angle) burn(r1, v1, v2, angle);
    return { burns, arcs, coast, deltaV: burns.reduce((s,b) => s + b.dv_m_s, 0) };
  }

  // The first node lies on +X. The two planes intersect along the X axis.
  function propagate(arc, mu, radius, fraction, index) {
    const { a, e, sign, tilt } = arc;
    const M = Math.PI * fraction;
    let lo = 0, hi = Math.PI;
    for (let i = 0; i < 54; i++) {
      const E = (lo + hi) / 2;
      if (E - e * Math.sin(E) < M) lo = E;
      else hi = E;
    }
    const E = fraction === 0 || fraction === 1 ? M : (lo + hi) / 2;
    const c = Math.cos(E), s = Math.sin(E), q = Math.sqrt(1 - e * e);
    const r = a * (1 - e * c), k = sign * Math.sqrt(mu * a) / r;
    const transverse = sign * a * q * s;
    return { time_s: arc.epoch + arc.duration * fraction, leg: index + 1,
      x_km: sign * a * (c - e), y_km: transverse * Math.cos(tilt), z_km: transverse * Math.sin(tilt),
      vx_km_s: -k * s, vy_km_s: k * q * c * Math.cos(tilt), vz_km_s: k * q * c * Math.sin(tilt),
      radius_km: r, altitude_km: r - radius, speed_km_s: Math.sqrt(mu * (2 / r - 1 / a)),
      energy_km2_s2: -mu / (2 * a), h_km2_s: Math.sqrt(mu * a) * q };
  }

  function solve(p) {
    const { radius, mu } = bodies[p.body];
    const r1 = radius + p.start, r2 = radius + p.end, apex = radius + p.apex;
    const angle = rad * p.plane;
    const direct = plan(mu, r1, r2, angle);
    const high = apex > Math.max(r1,r2) ? plan(mu, r1, r2, angle, apex) : null;
    if (p.strategy === "high" && !high) throw RangeError("Intermediate altitude must exceed both endpoints.");
    const selected = p.strategy === "high" ? high : direct;
    const { arcs, burns, coast, deltaV } = selected;
    const exhaust = g0 * p.isp, flow = p.thrust / exhaust;
    const final = p.mass * Math.exp(-deltaV / exhaust);
    let mass = p.mass;
    for (const b of burns) {
      b.fuel_kg = -mass * Math.expm1(-b.dv_m_s / exhaust);
      mass *= Math.exp(-b.dv_m_s / exhaust);
      b.remaining_kg = mass;
      b.duration_s = b.fuel_kg / flow;
      b.period_fraction = b.duration_s / (2 * Math.PI * Math.sqrt(b.radius_km ** 3 / mu));
    }
    const rows = [];
    for (const [index, arc] of arcs.entries()) {
      // Keep both velocity limits at the common apsis at the same epoch.
      for (let j = 0; j <= 240; j++) rows.push(propagate(arc, mu, radius, j / 240, index));
    }
    if (!arcs.length) rows.push(propagate({ ...leg(mu,r1,r1,0,1), epoch: 0 },mu,radius,0,0));
    const stress = deltaV ? p.thrust / p.area : 0;
    const fluid = pipeFlow(p, deltaV ? flow : 0);
    return {
      metrics: {
        deltaV_m_s: deltaV, coast_s: coast, propellant_kg: -p.mass * Math.expm1(-deltaV / exhaust),
        final_kg: final, departure_m_s: burns[0]?.along_m_s ?? 0,
        arrival_m_s: burns.length > 1 ? burns.at(-1).along_m_s : 0,
        semimajor_km: arcs[0]?.a ?? r1, eccentricity: Math.abs(arcs[0]?.e ?? 0),
        burnCount: burns.length, reserve_kg: final - p.dry, fuelFeasible: final >= p.dry,
        firing_s: burns.reduce((s,b) => s + b.duration_s, 0),
        maxBurnFraction: Math.max(0,...burns.map(b => b.period_fraction)),
        stress_MPa: stress, extension_mm: stress * p.length / (1000 * p.modulus),
        yieldUtilization: stress / p.yieldMPa, massFlow_kg_s: deltaV ? flow : 0,
        reynolds: fluid.reynolds, pressureDrop_Pa: fluid.drop_Pa ?? null,
        direct_m_s: direct.deltaV, high_m_s: high?.deltaV ?? null,
        direct_s: direct.coast, high_s: high?.coast ?? null,
      },
      rows, burns, arcs, fluid, geometry: { radius, r1, r2, mu, outer: Math.max(r1, r2, selected === high ? apex : 0) },
    };
  }

  const model = define({
    id: "orbit-transfer", title: "Orbit transfer", tag: "Astrodynamics",
    intro: "Compare direct and high-apoapsis transfers, size the burns and check spacecraft loads.",
    fields: [
      choice("body", "Central body", { Earth: "Earth", Mars: "Mars", Moon: "Moon" }),
      number("start", "Departure altitude", "km", 1, 150000),
      number("end", "Arrival altitude", "km", 1, 150000),
      choice("strategy", "Transfer", { direct: "Direct", high: "Bi-elliptic" }),
      number("plane", "Plane change", "°", 0, 180),
      number("apex", "Intermediate alt.", "km", 1, 500000),
      number("mass", "Initial wet mass", "kg", 0.1, 1000000),
      number("isp", "Specific impulse", "s", 30, 10000),
      number("dry", "Dry mass", "kg", 0, 1000000),
      number("thrust", "Thrust", "N", 0.001, 1e7),
      number("area", "Load area", "mm²", 0.01, 1e6),
      number("length", "Member length", "mm", 0.1, 10000),
      number("modulus", "Young’s modulus", "GPa", 0.1, 1200),
      number("yieldMPa", "Yield stress", "MPa", 0.1, 5000),
      number("diameter", "Tube bore", "mm", 0.1, 1000),
      number("pipe", "Tube length", "m", 0.01, 1000),
      number("viscosity", "Viscosity", "mPa·s", 0.01, 10000),
      number("density", "Density", "kg/m³", 1, 25000),
    ],
    presets: {
      "LEO to GEO altitude": preset("Earth",400,35793,1200,325),
      "Mars orbit lowering": preset("Mars",6000,300,580,315,{ dry: 250, thrust: 5000 }),
      "Lunar orbit raising": preset("Moon",100,1000,150,230,{ dry: 90, thrust: 500, apex: 4000 }),
      "Inclined parking orbit": preset("Earth",400,35793,1200,325,{ plane: 28.5 }),
      "High apoapsis return": preset("Earth",400,115000,1200,360,{ strategy:"high", apex: 260000, plane: 20 }),
      "550 km CubeSat": preset("Earth",550,700,8,220,{ dry: 7.4, thrust: 2, area: 10, diameter: 3, viscosity: 1 }),
      "Plane change only": preset("Earth",550,550,100,320,{ dry: 50, thrust: 1500, plane: 5 }),
    },
    note: "Circular endpoints and impulsive two-body arcs with a common node line. The direct split is numerically minimized. Bi-elliptic turns occur at the intermediate apoapsis. No phasing, drag, J2, third bodies or finite-burn propagation. Hardware inputs are illustrative and independent of the assumed specific impulse.",
    solve, bodies, pipeFlow, defaults,
  });
  // Retain v1 files and API calls. Defaults only fill absent keys, never explicit undefined.
  const strictSolve = model.solve, strictValidate = model.validate;
  model.normalize = p => p && typeof p === "object" && !Array.isArray(p) ? { ...defaults, ...p } : p;
  model.validate = p => strictValidate(model.normalize(p));
  model.solve = p => strictSolve(model.normalize(p));
  if (typeof module === "object") module.exports = model;
})();
