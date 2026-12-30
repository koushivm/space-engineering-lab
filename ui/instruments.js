"use strict";
const Instruments = (() => {
  const tau = 2 * Math.PI,
    gold = "#ffbd70",
    muted = "#9eb7cd",
    grid = "#233949";
  const cache = new WeakMap();
  function paint(c, w, h, d, p, i, accent, id, { line, circle, marker, label }) {
    const { rows, metrics: m } = d,
      r = rows[i];
    const num = (v) =>
      Math.abs(v) >= 1e4 || (Math.abs(v) > 0 && Math.abs(v) < 0.01)
        ? v.toExponential(1)
        : Number(v.toFixed(Math.abs(v) < 10 ? 2 : 1)).toString();
    function rect(x, y, width, height, col) {
      c.fillStyle = col;
      c.fillRect(x, y, width, height);
    }
    function frame(x0, y0, x1, y1, xMin, xMax, yMin, yMax, xLabel, yLabel) {
      const x = (v) => x0 + ((v - xMin) * (x1 - x0)) / (xMax - xMin);
      const y = (v) => y1 - ((v - yMin) * (y1 - y0)) / (yMax - yMin);
      const nx = x1 - x0 < 400 ? 2 : 4,
        ny = y1 - y0 < 140 ? 2 : 4;
      for (let j = 0; j <= nx; j++) {
        const v = xMin + ((xMax - xMin) * j) / nx,
          u = x(v);
        line(
          c,
          [
            [u, y0],
            [u, y1],
          ],
          grid,
        );
        label(c, num(v), u, y1 + 13, muted, j === nx ? "right" : j === 0 ? "left" : "center");
      }
      for (let j = 0; j <= ny; j++) {
        const v = yMin + ((yMax - yMin) * j) / ny,
          u = y(v);
        line(
          c,
          [
            [x0, u],
            [x1, u],
          ],
          grid,
        );
        label(c, num(v), x0 - 6, u, muted, "right");
      }
      label(c, yLabel, x0, y0 - 15);
      label(c, xLabel, (x0 + x1) / 2, y1 + 32, muted, "center");
      return {
        x,
        y,
        trace: (keyX, keyY, col = accent, width = 2.3) =>
          line(
            c,
            rows.map((row) => [x(row[keyX]), y(row[keyY])]),
            col,
            width,
          ),
        cursor: (u, v) => {
          line(
            c,
            [
              [x(u), y0],
              [x(u), y1],
            ],
            "#ffffff88",
            1,
            [3, 4],
          );
          marker(c, x(u), y(v), accent);
        },
      };
    }
    function backdrop() {
      for (let j = 1; j <= 130; j++)
        circle(c, (j * 57.3) ** 2 % w, (j * j * 0.731) % h, j % 4 === 0 ? 0.85 : 0.45, "#bbdcff5a");
    }
    function formation() {
      const xs = rows.map((v) => v.along_m),
        ys = rows.map((v) => v.radial_m);
      const xmin = Math.min(-p.zone, ...xs),
        xmax = Math.max(p.zone, ...xs),
        ymin = Math.min(-p.zone, ...ys),
        ymax = Math.max(p.zone, ...ys);
      const scale = Math.min((w - 96) / (xmax - xmin), (h - 105) / (ymax - ymin));
      const a = (w - 73) / scale / 2,
        b = (h - 74) / scale / 2,
        xm = (xmax + xmin) / 2,
        ym = (ymax + ymin) / 2;
      const ax = frame(
        54,
        31,
        w - 19,
        h - 43,
        xm - a,
        xm + a,
        ym - b,
        ym + b,
        "Along track (m)",
        "Radial offset (m)",
      );
      const x = ax.x(0),
        y = ax.y(0);
      circle(c, x, y, p.zone * scale, "#ff756838");
      circle(c, x, y, p.zone * scale, "#ff9386", true);
      line(
        c,
        [
          [54, y],
          [w - 19, y],
        ],
        "#7093ac80",
        1,
        [4, 5],
      );
      line(
        c,
        [
          [x, 31],
          [x, h - 43],
        ],
        "#7093ac80",
        1,
        [4, 5],
      );
      const path = rows.map((v) => [ax.x(v.along_m), ax.y(v.radial_m)]);
      line(c, path, accent + "66", 1.5, [3, 4]);
      line(c, path.slice(0, i + 1), accent, 2.2);
      marker(c, x, y, gold);
      marker(c, ...path[i], r.inside ? "#ff8880" : accent);
    }
    function wheel() {
      const side = w > 550;
      let cx = side ? w * 0.2 : w * 0.5,
        cy = side ? h * 0.48 : h * 0.235,
        R = side ? Math.min(w * 0.14, h * 0.31) : h * 0.185;
      const dot = (deg, radius) => [
        cx + Math.sin((deg * Math.PI) / 180) * radius,
        cy - Math.cos((deg * Math.PI) / 180) * radius,
      ];
      circle(c, cx, cy, R, "#102334");
      circle(c, cx, cy, R, "#395574", true);
      for (let j = 0; j < 360; j += 10) line(c, [dot(j, R * 0.93), dot(j, R)], "#51718a");
      line(c, [[cx, cy], dot(p.angle, R)], gold, 1.6, [3, 3]);
      marker(c, ...dot(p.angle, R), gold);
      c.beginPath();
      c.arc(cx, cy, R * 0.78, -Math.PI / 2, ((r.angle_deg - 90) * Math.PI) / 180);
      c.lineWidth = 3;
      c.strokeStyle = accent;
      c.stroke();
      c.save();
      c.translate(cx, cy);
      c.rotate((r.angle_deg * Math.PI) / 180);
      const u = R / 12;
      for (const k of [-1, 1]) {
        rect(k * 5 * u - 3 * u, -2 * u, 6 * u, 4 * u, "#3979a3");
        for (let j = -2; j <= 2; j++)
          line(
            c,
            [
              [(k * 5 + j) * u, -2 * u],
              [(k * 5 + j) * u, 2 * u],
            ],
            "#afd5ee95",
          );
      }
      rect(-2.1 * u, -3 * u, 4.2 * u, 6 * u, "#c6deeb");
      rect(-1.4 * u, -4 * u, u * 2.8, u, "#e2a547");
      line(
        c,
        [
          [0, -4 * u],
          [0, -11 * u],
        ],
        accent,
        2,
      );
      c.restore();
      const ax = frame(
        side ? w * 0.44 : 53,
        side ? 44 : h * 0.53,
        w - 17,
        h - 44,
        0,
        m.turn_s,
        0,
        m.peak_deg_s * 1.12,
        "Slew time (s)",
        "Body rate (°/s)",
      );
      rect(
        ax.x(m.ramp_s),
        side ? 44 : h * 0.53,
        ax.x(m.coast_s) - ax.x(0),
        h - 44 - (side ? 44 : h * 0.53),
        "#7f9dc829",
      );
      ax.trace("time_s", "rate_deg_s");
      ax.cursor(r.time_s, r.rate_deg_s);
    }
    function thermal() {
      const padding = Math.max(m.swing_K * 0.14, 1);
      const ax = frame(
        62,
        33,
        w - 18,
        h - 44,
        0,
        rows.at(-1).time_min,
        m.minimum_C - padding,
        m.maximum_C + padding,
        "Elapsed time (min)",
        "Panel (°C)",
      );
      for (const [a, b] of d.shadows) rect(ax.x(a), 33, ax.x(b) - ax.x(a), h - 77, "#677fbd3a");
      ax.trace("time_min", "temperature_C");
      ax.cursor(r.time_min, r.temperature_C);
    }
    function lagrange() {
      const mu = p.mu;
      const scale = Math.min((w - 40) / 3.1, (h - 38) / 2.28);
      const x = (v) => w / 2 + v * scale,
        y = (v) => h / 2 - v * scale;
      let field = cache.get(d);
      const W = Math.round(Math.min(w, 900)),
        H = Math.round((W * h) / w);
      if (!field || field.w !== w || field.h !== h) {
        const surface = document.createElement("canvas");
        surface.width = W;
        surface.height = H;
        const ctx = surface.getContext("2d"),
          img = ctx.createImageData(W, H);
        const values = new Float64Array(W * H),
          potential = Lab.models[id].potential;
        for (let j = 0; j < H; j++)
          for (let k = 0; k < W; k++)
            values[j * W + k] = potential(
              (((k + 0.5) * w) / W - w / 2) / scale,
              (h / 2 - ((j + 0.5) * h) / H) / scale,
              mu,
            );
        field = { surface, ctx, img, values, w, h };
        cache.set(d, field);
      }
      const { values, img, ctx, surface } = field;
      for (let j = 0; j < values.length; j++) {
        const diff = values[j] - r.jacobi;
        const edge =
          (j % W && diff * (values[j - 1] - r.jacobi) < 0) ||
          (j >= W && diff * (values[j - W] - r.jacobi) < 0);
        const ring = 1 / (1 + 4 * Math.abs(diff)),
          shade = ring * (0.8 + 0.2 * Math.cos(diff * 48));
        const a = j * 4;
        img.data[a] = edge ? 211 : diff < 0 ? 44 + shade * 33 : 8 + shade * 32;
        img.data[a + 1] = edge ? 206 : diff < 0 ? 32 + shade * 21 : 23 + shade * 80;
        img.data[a + 2] = edge ? 255 : diff < 0 ? 69 + shade * 60 : 42 + shade * 104;
        img.data[a + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      c.drawImage(surface, 0, 0, w, h);
      line(
        c,
        [
          [6, y(0)],
          [w - 6, y(0)],
        ],
        "#97c4dc5c",
        1,
        [4, 5],
      );
      for (const [pos, col, size] of [
        [-mu, "#69d1ff", 8],
        [1 - mu, "#e8e5dd", 5],
      ])
        circle(c, x(pos), y(0), size, col);
      for (const pt of d.points) {
        const u = x(pt.x),
          v = y(pt.y);
        circle(c, u, v, 3, gold);
        const shift = pt.name === "L1" ? -11 : pt.name === "L2" ? 11 : 0;
        label(c, pt.name, u + shift, v + (pt.y < 0 ? 14 : -16), gold, "center");
      }
      label(c, "Rotating frame", 12, 15, "#d9e6f4");
    }
    function transit() {
      const radius = h * 0.174,
        cy = h * 0.206;
      backdrop();
      const star = c.createRadialGradient(w / 2, cy, 0, w / 2, cy, radius);
      star.addColorStop(0, "#fff2c6");
      star.addColorStop(1, "#ffd282");
      c.shadowBlur = 18;
      c.shadowColor = "#ee974549";
      circle(c, w / 2, cy, radius, star);
      c.shadowBlur = 0;
      const point = (row) => [w / 2 + row.x_star * radius, cy - row.y_star * radius];
      line(c, rows.map(point), "#975b2c80", 1, [4, 4]);
      const pos = point(r);
      circle(c, ...pos, (radius * p.ratio) / 100, "#0c1420");
      if (p.ratio < 5 || !r.depth_ppm)
        circle(c, ...pos, Math.max(3, (radius * p.ratio) / 100 + 2), "#84ddff", true);
      const samples = rows.map((v) => v.observed_ppm - 1e6);
      const top = Math.max(0, ...samples),
        bottom = Math.min(-m.depth_ppm, ...samples),
        pad = Math.max(1, (top - bottom) * 0.12);
      const ax = frame(
        67,
        h * 0.49,
        w - 18,
        h - 44,
        rows[0].time_h,
        rows.at(-1).time_h,
        bottom - pad,
        top + pad,
        "Time from center (h)",
        "Flux change (ppm)",
      );
      rows.forEach((row, j) => circle(c, ax.x(row.time_h), ax.y(samples[j]), 1.5, "#8acfff85"));
      line(
        c,
        rows.map((row) => [ax.x(row.time_h), ax.y(-row.depth_ppm)]),
        accent,
        2.2,
      );
      ax.cursor(r.time_h, -r.depth_ppm);
    }
    function optics() {
      const extent = rows.at(-1).angle_mas;
      let image = cache.get(d);
      if (!image) {
        const s = document.createElement("canvas");
        s.width = 760;
        s.height = 260;
        const ctx = s.getContext("2d"),
          img = ctx.createImageData(s.width, s.height),
          airy = Lab.models[id].airy;
        const scale = m.lambdaOverD_mas,
          step = 0.005;
        const table = Array.from({ length: 3800 }, (_, j) => airy(Math.PI * step * j));
        const psf = (a, b) => table[Math.round(Math.hypot(a, b) / scale / step)] ?? 0;
        for (let j = 0; j < s.height; j++)
          for (let k = 0; k < s.width; k++) {
            const a = ((k + 0.5 - s.width / 2) * 2 * extent) / s.width,
              b = ((j + 0.5 - s.height / 2) * 2 * extent) / s.width;
            const q = Math.sqrt(
              (psf(a + p.separation / 2, b) + (p.brightness / 100) * psf(a - p.separation / 2, b)) /
                m.peak,
            );
            const at = 4 * (j * s.width + k);
            img.data[at] = 8 + 245 * q;
            img.data[at + 1] = 15 + 270 * q;
            img.data[at + 2] = 26 + 385 * q;
            img.data[at + 3] = 255;
          }
        ctx.putImageData(img, 0, 0);
        image = s;
        cache.set(d, s);
      }
      const aw = w - 74,
        ah = h * 0.39,
        scale = aw / image.width,
        sh = Math.min(image.height, ah / scale);
      c.drawImage(
        image,
        0,
        (image.height - sh) / 2,
        image.width,
        sh,
        55,
        (ah - sh * scale) / 2,
        aw,
        sh * scale,
      );
      const ax = frame(
        55,
        h * 0.49,
        w - 19,
        h - 44,
        -extent,
        extent,
        0,
        m.peak * 1.08,
        "Angular offset (mas)",
        "Relative intensity",
      );
      line(
        c,
        [
          [ax.x(r.angle_mas), 5],
          [ax.x(r.angle_mas), ah],
        ],
        "#92baff9a",
        1,
        [3, 4],
      );
      ax.trace("angle_mas", "secondary", gold, 1.6);
      ax.trace("angle_mas", "intensity");
      ax.cursor(r.angle_mas, r.intensity);
    }
    const renderers = {
      "formation-flight": formation,
      "wheel-slew": wheel,
      "thermal-orbit": thermal,
      "lagrange-map": lagrange,
      "transit-photometry": transit,
      "telescope-optics": optics,
    };
    renderers[id]();
  }
  return { paint };
})();
