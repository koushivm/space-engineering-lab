"use strict";
(() => {
  const { define, number } = typeof require === "function" ? require("../../core") : Lab;
  // Distances use the primary separation. Mean motion is one in rotating coordinates.
  function potential(x, y, mu) {
    return x * x + y * y + (2 * (1 - mu)) / Math.hypot(x + mu, y) + (2 * mu) / Math.hypot(x - 1 + mu, y);
  }
  function gradient(x, mu) {
    const a = x + mu,
      b = x - 1 + mu;
    return x - ((1 - mu) * a) / Math.abs(a) ** 3 - (mu * b) / Math.abs(b) ** 3;
  }
  function points(mu) {
    function root(a, b) {
      for (let i = 0; i < 65; i++) {
        const x = (a + b) / 2;
        if (gradient(x, mu) > 0) b = x;
        else a = x;
      }
      return (a + b) / 2;
    }
    const l = -mu,
      r = 1 - mu;
    return [
      [root(l, r), 0],
      [root(r, 3), 0],
      [root(-3, l), 0],
      [0.5 - mu, Math.sqrt(3) / 2],
      [0.5 - mu, -Math.sqrt(3) / 2],
    ].map(([x, y], i) => ({ name: "L" + (i + 1), x, y, critical: potential(x, y, mu) }));
  }
  function solve(p) {
    const pts = points(p.mu);
    const rows = Array.from({ length: 181 }, (_, i) => {
      const jacobi = p.center + ((90 - i) * p.span) / 180;
      const gates = pts.slice(0, 3).map((point) => jacobi < point.critical);
      return {
        jacobi,
        L1_open: gates[0],
        L2_open: gates[1],
        L3_open: gates[2],
        openCount: gates.filter(Boolean).length,
      };
    });
    return {
      metrics: {
        inner_km: (1 - p.mu - pts[0].x) * p.distance,
        outer_km: (pts[1].x - 1 + p.mu) * p.distance,
        barycenter_km: p.mu * p.distance,
        L1_C: pts[0].critical,
        L2_C: pts[1].critical,
        L3_C: pts[2].critical,
        L4_C: pts[3].critical,
        triangleStable: 27 * p.mu * (1 - p.mu) < 1,
      },
      rows,
      points: pts,
      initial: 90,
    };
  }
  const base = { mu: 0.0121505856, distance: 384400, center: 3.181, span: 0.25 };
  const model = define({
    id: "lagrange-map",
    title: "Lagrange map",
    tag: "Three-body dynamics",
    intro:
      "Locate five equilibrium points and explore which regions a small spacecraft can reach energetically.",
    fields: [
      number("mu", "Secondary mass share", "", 0.00001, 0.5),
      number("distance", "Separation", "km", 100, 200000000),
      number("center", "Central Jacobi C", "", 2, 5),
      number("span", "Sweep width", "", 0.01, 1.5),
    ],
    presets: {
      "Earth and Moon": base,
      "Pluto and Charon": { mu: 0.1085, distance: 19596, center: 3.52, span: 0.8 },
      "Equal masses": { mu: 0.5, distance: 100000, center: 3.7, span: 1.4 },
    },
    note: "Planar circular restricted three-body problem with point masses. The map uses normalized units. Shaded forbidden regions cannot be entered at the selected constant. An open passage does not guarantee a transfer.",
    solve,
    points,
    potential,
    gradient,
  });
  if (typeof module === "object") module.exports = model;
})();
