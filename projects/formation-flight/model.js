"use strict";
(() => {
  const { define, number, earth } = typeof require === "function" ? require("../../core") : Lab;
  const tau = 2 * Math.PI;

  // Planar Hill-Clohessy-Wiltshire state transition. x points out, y along track.
  function solve(p) {
    const n = Math.sqrt(earth.mu / (earth.radius + p.altitude) ** 3),
      period = tau / n;
    const x = p.radial,
      y = p.along,
      u = p.rate / 1000;
    // Solve y(T) - y(0) for the initial along-track speed.
    const v = -2 * n * x - (p.drift * n) / (3 * tau);
    function state(t) {
      const a = n * t,
        c = Math.cos(a),
        s = Math.sin(a);
      const radial_m = (4 - 3 * c) * x + (s * u) / n + (2 * (1 - c) * v) / n;
      const along_m = 6 * (s - a) * x + y - (2 * (1 - c) * u) / n + ((4 * s - 3 * a) * v) / n;
      const vx = 3 * n * s * x + c * u + 2 * s * v;
      const vy = 6 * n * (c - 1) * x - 2 * s * u + (4 * c - 3) * v;
      const range_m = Math.hypot(radial_m, along_m);
      return {
        time_s: t,
        radial_m,
        along_m,
        range_m,
        vx_m_s: vx,
        vy_m_s: vy,
        relativeSpeed_m_s: Math.hypot(vx, vy),
        inside: range_m < p.zone,
      };
    }
    // Refine sampled minima at sign changes of d(range²)/dt.
    const dot = (r) => r.radial_m * r.vx_m_s + r.along_m * r.vy_m_s;
    const rows = Array.from({ length: p.orbits * 360 + 1 }, (_, i) => state((i * period) / 360));
    let best = rows[0],
      farthest = 0;
    for (const [i, r] of rows.entries()) {
      if (r.range_m < best.range_m) best = r;
      farthest = Math.max(farthest, r.range_m);
      if (!i || dot(rows[i - 1]) >= 0 || dot(r) <= 0) continue;
      let lo = rows[i - 1].time_s,
        hi = r.time_s;
      for (let j = 0; j < 45; j++) {
        const mid = (lo + hi) / 2;
        if (dot(state(mid)) < 0) lo = mid;
        else hi = mid;
      }
      const candidate = state((lo + hi) / 2);
      if (candidate.range_m < best.range_m) best = candidate;
    }
    return {
      rows,
      metrics: {
        closest_m: best.range_m,
        closest_s: best.time_s,
        clearance_m: best.range_m - p.zone,
        sampledMax_m: farthest,
        period_s: period,
        initialAlong_mm_s: 1000 * v,
        finalRange_m: rows.at(-1).range_m,
        finalDrift_m: rows.at(-1).along_m - y,
      },
    };
  }
  const base = { altitude: 510, radial: 38, along: 30, rate: 10, drift: 12, orbits: 3, zone: 15 };
  const model = define({
    id: "formation-flight",
    title: "Formation flight",
    tag: "Relative motion",
    intro: "Explore how two nearby CubeSats drift relative to one another over several orbits.",
    fields: [
      number("altitude", "Orbit altitude", "km", 200, 2000),
      number("radial", "Radial offset", "m", -500, 500),
      number("along", "Along-track offset", "m", -1000, 1000),
      number("rate", "Radial velocity", "mm/s", -150, 150),
      number("drift", "Drift per orbit", "m", -500, 500),
      number("orbits", "Orbits", "", 1, 10, 1),
      number("zone", "Exclusion radius", "m", 1, 300),
    ],
    presets: {
      "Drifting pair": base,
      "Closed ellipse": { ...base, radial: 50, along: 0, rate: 0, drift: 0, orbits: 1 },
      "Close pass": { ...base, radial: 25, along: 50, rate: 0, drift: 0, orbits: 1 },
    },
    note: "Planar linearized relative motion about a circular Earth orbit. No drag, active control or navigation uncertainty. The exclusion zone is illustrative. Close approaches between coarse samples can be missed.",
    solve,
  });
  if (typeof module === "object") module.exports = model;
})();
