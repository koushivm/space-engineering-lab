"use strict";

(() => {
  const { define, choice, number, rad } = typeof require === "function" ? require("../../core") : Lab;
  const width = 81,
    height = 49,
    spacing = 4;
  const sectors = {
    basin: [
      [36, 23, 15, 19],
      [59, 8, 7, 9],
      [8, 6, 5, 6],
      [68, 39, 9, 12],
      [17, 42, 6, 7],
      [27, 4, 4, 6],
    ],
    ridge: [
      [19, 12, 10, 11],
      [46, 7, 8, 10],
      [57, 36, 13, 16],
      [10, 40, 7, 6],
      [71, 25, 4, 8],
    ],
    twins: [
      [32, 12, 12, 14],
      [48, 34, 13, 16],
      [70, 6, 6, 9],
      [8, 28, 5, 7],
      [20, 44, 5, 6],
    ],
  };

  // Deterministic relief in metres. A raised rim surrounds each Gaussian depression.
  function terrain(sector) {
    const z = [],
      blocked = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let h =
          1.7 * Math.sin(x / 7 + y / 10) +
          1.2 * Math.cos(y / 5 - x / 13) +
          0.42 * Math.cos(x * 0.72 + Math.sin(y * 0.61)) +
          0.22 * Math.sin(y * 0.87 - x * 0.5);
        if (sector === "ridge")
          h +=
            12 *
            Math.exp(-(((x - 38 - 5 * Math.sin(y / 7)) / 5) ** 2)) *
            (1 - 0.9 * Math.exp(-(((y - 28) / 5) ** 2)));
        let hazard = false;
        for (const [cx, cy, radius, depth] of sectors[sector]) {
          const d = Math.hypot(x - cx, y - cy) / radius;
          h += depth * (0.27 * Math.exp(-(((d - 1) / 0.19) ** 2)) - Math.exp(-2.1 * d * d));
          if (d < 0.57) hazard = true;
        }
        z.push(h);
        blocked.push(hazard);
      }
    }
    return { width, height, spacing, z, blocked };
  }

  // Indexed cells have row-major IDs. Stale priorities are skipped when popped.
  class Frontier {
    constructor() {
      this.items = [];
    }
    push(id, score) {
      const a = this.items;
      let i = a.length;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (a[parent].score <= score) break;
        a[i] = a[parent];
        i = parent;
      }
      a[i] = { id, score };
    }
    pop() {
      const a = this.items;
      const first = a[0],
        last = a.pop();
      if (a.length) {
        let i = 0;
        while (2 * i + 1 < a.length) {
          let j = 2 * i + 1;
          if (j + 1 < a.length && a[j + 1].score < a[j].score) j++;
          if (a[j].score >= last.score) break;
          a[i] = a[j];
          i = j;
        }
        a[i] = last;
      }
      return first.id;
    }
  }

  function route(grid, start, goal, grade, climbCost) {
    const { width: w, height: h, spacing: s, z, blocked } = grid;
    if (blocked[start] || blocked[goal]) return [];
    const col = (id) => id % w,
      row = (id) => Math.floor(id / w);
    const lowerBound = (id) => s * Math.hypot(col(id) - col(goal), row(id) - row(goal));
    const g = new Float64Array(w * h).fill(Infinity);
    const prev = new Int32Array(w * h).fill(-1);
    const closed = new Uint8Array(w * h);
    const limit = Math.tan(grade * rad);
    const queue = new Frontier();
    g[start] = 0;
    queue.push(start, lowerBound(start));
    while (queue.items.length) {
      const u = queue.pop();
      if (closed[u]) continue;
      closed[u] = 1;
      if (u === goal) {
        const path = [];
        for (let at = goal; at !== -1; at = prev[at]) path.push(at);
        return path.reverse();
      }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = col(u) + dx,
            y = row(u) + dy;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const v = y * w + x;
          if (blocked[v] || closed[v]) continue;
          if (dx && dy && (blocked[u + dx] || blocked[u + dy * w])) continue;
          const run = s * Math.hypot(dx, dy),
            rise = z[v] - z[u];
          if (Math.abs(rise) > limit * run + 1e-12) continue;
          const next = g[u] + Math.hypot(run, rise) + climbCost * Math.max(0, rise);
          if (next < g[v]) {
            g[v] = next;
            prev[v] = u;
            queue.push(v, next + lowerBound(v));
          }
        }
      }
    }
    return [];
  }

  function solve(p) {
    const grid = terrain(p.sector);
    const start = p.sy * width + p.sx,
      goal = p.gy * width + p.gx;
    const cells = route(grid, start, goal, p.grade, p.penalty);
    const reason =
      grid.blocked[start] || grid.blocked[goal]
        ? "Endpoint inside a keep-out zone"
        : cells.length === 0
          ? "No route within the slope limit"
          : "";
    let length = 0,
      ascent = 0,
      steepest = 0;
    const rows = cells.map((cell, i) => {
      const x = cell % width,
        y = Math.floor(cell / width);
      const q = cells[Math.max(0, i - 1)];
      const run = spacing * Math.hypot(x - (q % width), y - Math.floor(q / width));
      const rise = grid.z[cell] - grid.z[q];
      const slope = Math.atan2(rise, run) / rad;
      length += Math.hypot(run, rise);
      ascent += Math.max(0, rise);
      steepest = Math.max(steepest, Math.abs(slope));
      return {
        step: i,
        x,
        y,
        elevation_m: grid.z[cell],
        distance_m: length,
        slope_deg: slope,
        ascent_m: ascent,
        cost_m: length + p.penalty * ascent,
      };
    });
    const direct = spacing * Math.hypot(p.gx - p.sx, p.gy - p.sy);
    return {
      metrics: {
        feasible: Boolean(cells.length),
        length_m: length,
        ascent_m: ascent,
        maximumSlope_deg: steepest,
        straightLine_m: direct,
        cost_m: length + p.penalty * ascent,
        waypoints: cells.length,
      },
      rows,
      grid,
      reason,
    };
  }
  const base = { sector: "basin", sx: 6, sy: 36, gx: 74, gy: 12, grade: 14, penalty: 5 };
  const model = define({
    id: "rover-route",
    title: "Rover traverse",
    tag: "Surface robotics",
    intro: "Route a Mars rover around synthetic craters with a slope limit and a cost for climbing.",
    fields: [
      choice("sector", "Terrain", {
        basin: "Impact basin",
        ridge: "Western ridge",
        twins: "Twin craters",
      }),
      number("sx", "Start column", "x", 0, width - 1, 1),
      number("sy", "Start row", "y", 0, height - 1, 1),
      number("gx", "Goal column", "x", 0, width - 1, 1),
      number("gy", "Goal row", "y", 0, height - 1, 1),
      number("grade", "Maximum slope", "°", 0, 45),
      number("penalty", "Ascent penalty", "m/m", 0, 50),
    ],
    presets: {
      "Basin crossing": base,
      "Ridge survey": { ...base, sector: "ridge", sx: 7, sy: 23, gx: 75, gy: 8, penalty: 3 },
      "Between craters": { ...base, sector: "twins", sy: 10, gy: 38, grade: 17, penalty: 8 },
    },
    note: "Synthetic terrain, 4 m grid. A* minimizes 3D path length plus an ascent penalty. Hatched crater floors are excluded. Slope applies along each step. Wheel slip, vehicle width and lateral stability are omitted.",
    solve,
    terrain,
    route,
  });
  if (typeof module === "object") module.exports = model;
})();
