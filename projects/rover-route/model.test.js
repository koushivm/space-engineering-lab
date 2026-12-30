"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const near = require("../../tests/check");
const model = require("./model");
const base = Object.values(model.presets)[0];
const flat = { width: 3, height: 3, spacing: 1, z: Array(9).fill(0), blocked: Array(9).fill(false) };

test("flat terrain takes the diagonal, including zero-length routes", () => {
  assert.deepEqual(model.route(flat, 0, 8, 0, 0), [0, 4, 8]);
  assert.deepEqual(model.route(flat, 0, 0, 0, 0), [0]);
});
test("diagonal cannot cut a keep-out corner", () => {
  const grid = { ...flat, blocked: flat.blocked.map((_, i) => [1, 3].includes(i)) };
  assert.deepEqual(model.route(grid, 0, 8, 45, 0), []);
});
test("grade limits apply to descending and ascending moves", () => {
  const grid = { ...flat, z: [2, 0, 0, 0, 0, 0, 0, 0, 0] };
  assert.deepEqual(model.route(grid, 0, 8, 45, 0), []);
  assert.deepEqual(model.route(grid, 8, 0, 45, 0), []);
});
test("all reference routes are continuous, slope compliant and avoid craters", () => {
  for (const p of Object.values(model.presets)) {
    const { grid, metrics: m, rows } = model.solve(p);
    assert.ok(m.feasible && m.length_m >= m.straightLine_m && m.maximumSlope_deg <= p.grade + 1e-9);
    for (const [i, r] of rows.entries()) {
      assert.ok(!grid.blocked[r.y * grid.width + r.x]);
      if (i > 0) assert.equal(Math.max(Math.abs(r.x - rows[i - 1].x), Math.abs(r.y - rows[i - 1].y)), 1);
    }
    near(m.cost_m, m.length_m + m.ascent_m * p.penalty);
  }
});
test("invalid destination returns a reason without inventing a path", () => {
  const d = model.solve({ ...base, gx: 36, gy: 23 });
  assert.ok(!d.metrics.feasible && d.reason.includes("keep-out"));
  assert.equal(d.rows.length, 0);
});
test("A* cost agrees with independent repeated relaxation on varied small maps", () => {
  // Bellman-Ford over all adjacent directed pairs. Small maps keep this oracle cheap.
  for (let k = 1; k <= 20; k++) {
    const n = 25,
      z = Array.from({ length: n }, (_, i) => 0.47 * Math.sin(i * k));
    const grid = { width: 5, height: 5, spacing: 1, z, blocked: Array(n).fill(false) };
    const cost = (a, b) => {
      const run = Math.hypot((a % 5) - (b % 5), Math.floor(a / 5) - Math.floor(b / 5));
      return run > Math.SQRT2 ? Infinity : Math.hypot(run, z[b] - z[a]) + k * Math.max(0, z[b] - z[a]);
    };
    const best = Array(n).fill(Infinity);
    best[0] = 0;
    for (let iter = 0; iter < n - 1; iter++)
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) best[j] = Math.min(best[j], best[i] + cost(i, j));
    const path = model.route(grid, 0, 24, 45, k);
    const actual = path.slice(1).reduce((sum, id, i) => sum + cost(path[i], id), 0);
    near(actual, best[24]);
  }
});
