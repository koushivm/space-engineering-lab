"use strict";

const Plots = (() => {
  const pi = Math.PI,
    tau = 2 * pi;
  const muted = "#9badc2",
    grid = "#253242",
    gold = "#ffbd70",
    mint = "#6cebdc";
  function line(c, points, color, width = 1, dash = []) {
    if (!points.length) return;
    c.beginPath();
    c.setLineDash(dash);
    c.strokeStyle = color;
    c.lineWidth = width;
    for (const [x, y] of points) c.lineTo(x, y);
    c.stroke();
    c.setLineDash([]);
  }
  function label(c, text, x, y, color = muted, align = "left") {
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.font = "12px Consolas, monospace";
    c.fillText(text, x, y);
  }
  function circle(c, x, y, r, color, stroke = false) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    if (stroke) {
      c.strokeStyle = color;
      c.lineWidth = 1.3;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  function marker(c, x, y, color) {
    circle(c, x, y, 10, color + "33");
    circle(c, x, y, 5.3, "#09111b");
    circle(c, x, y, 3.7, color);
  }
  function orbit(c, w, h, data, p, i, accent) {
    const {
      rows,
      geometry: { radius, r1, r2, outer },
    } = data;
    const cx = w / 2,
      cy = h / 2;
    const scale = (Math.min(w, h) / 2 - 24) / outer;
    const point = (row) => [cx + row.x_km * scale, cy - (row.leg === 2 ? -1 : 1) * Math.hypot(row.y_km, row.z_km) * scale];
    for (let j = 1; j <= (w * h) / 1400; j++) {
      c.fillStyle = "rgba(170,200,235," + (0.16 + (j % 7) / 18) + ")";
      c.fillRect((j ** 3 * 0.127) % w, (j * j * 0.277) % h, j % 3 ? 1 : 1.8, 1.3);
    }
    line(
      c,
      [
        [15, cy],
        [w - 15, cy],
      ],
      grid,
      1,
      [3, 6],
    );
    line(
      c,
      [
        [cx, 10],
        [cx, h - 10],
      ],
      grid,
      1,
      [3, 6],
    );
    const R = radius * scale;
    const palette = {
      Earth: ["#67c8ef", "#2066a0", "#102842"],
      Mars: ["#feb686", "#c66346", "#462238"],
      Moon: ["#ebeff3", "#848b97", "#2a2f3e"],
    }[p.body];
    const halo = c.createRadialGradient(cx, cy, R, cx, cy, 1.42 * R);
    halo.addColorStop(0, palette[0] + "44");
    halo.addColorStop(1, palette[0] + "00");
    circle(c, cx, cy, 1.42 * R, halo);
    const sphere = c.createRadialGradient(cx - 0.42 * R, cy - 0.45 * R, 0, cx, cy, 1.04 * R);
    [0, 0.6, 1].forEach((s, j) => sphere.addColorStop(s, palette[j]));
    circle(c, cx, cy, R, sphere);
    c.save();
    c.translate(cx, cy);
    c.rotate(0.33);
    c.strokeStyle = "#dbf4ff39";
    c.lineWidth = 0.8;
    for (let d = -0.75; d <= 0.75; d += 0.25) {
      const x = R * Math.sqrt(1 - d * d);
      line(
        c,
        [
          [-x, d * R],
          [x, d * R],
        ],
        "#dbf4ff30",
        0.8,
      );
      c.beginPath();
      c.ellipse(0, 0, Math.abs(d) * R, R, 0, 0, tau);
      c.stroke();
    }
    c.restore();
    circle(c, cx, cy, r1 * scale, "#71899f", true);
    c.setLineDash([5, 5]);
    circle(c, cx, cy, r2 * scale, "#97aabf", true);
    c.setLineDash([]);
    const pts = rows.map(point);
    line(c, pts, accent + "88", 2.5);
    line(c, pts.slice(0, i + 1), accent, 3);
    // Unfold the orbital planes about the shared node line to preserve radial scale.
    const stops = [0, data.arcs.length > 1 ? rows.length / 2 - 1 : rows.length - 1, rows.length - 1];
    data.burns.forEach((burn, j) => {
      const [x,y] = pts[stops[j]], left = j === 1, above = j === 2;
      const tx = left ? 12 : w - 12, ty = y + (above ? -1 : 1) * 45;
      const bend = y + (above ? -30 : 30);
      line(c, [[x,y],[x+(left?-10:10),bend],[tx,bend]], "#967c54");
      marker(c,x,y,gold);
      label(c, "BURN 0" + burn.burn, tx, ty, gold, left ? "left" : "right");
    });
    const [x, y] = pts[i];
    marker(c, x, y, accent);
    label(c, p.body.toUpperCase(), 14, 19, "#d9e8fa");
    if (w > 490) label(c, p.plane ? "UNFOLDED PLANES" : "ORBIT PLANE", w - 14, 19, muted, "right");
  }

  function chart(c, w, h, data, p, i, accent) {
    const { rows, metrics: m, shadows } = data;
    const power = Boolean(shadows);
    const getX = power ? (a) => a.time_min : (a) => a.time_s;
    const getY = power ? (a) => a.soc_pct : (a) => a.margin_dB;
    const x0 = getX(rows[0]),
      x1 = getX(rows.at(-1));
    const y0 = power ? 0 : Math.min(-2, Math.floor(getY(rows[0]) / 2) * 2 - 1);
    const y1 = power ? 100 : Math.max(2, Math.ceil(m.maximumMargin_dB / 2) * 2 + 1);
    const L = 50,
      T = 35,
      B = h - 46,
      R = w - 22;
    const x = (v) => L + ((v - x0) / (x1 - x0)) * (R - L);
    const y = (v) => B - ((v - y0) / (y1 - y0)) * (B - T);
    const threshold = power ? p.reserve : 0;
    const bands = power ? shadows : [[-m.contact_s / 2, m.contact_s / 2]];
    c.fillStyle = power ? "#525d8444" : "#5addc21c";
    for (const [from, to] of bands) c.fillRect(x(from), T, x(to) - x(from), B - T);
    for (let j = 0; j <= 4; j++) {
      const val = y0 + ((y1 - y0) * j) / 4;
      line(
        c,
        [
          [L, y(val)],
          [R, y(val)],
        ],
        grid,
      );
      label(c, Number(val.toFixed(1)).toString(), L - 9, y(val), muted, "right");
    }
    const count = w < 540 ? 4 : 8;
    for (let j = 0; j <= count; j++) {
      const value = x0 + ((x1 - x0) * j) / count;
      line(
        c,
        [
          [x(value), T],
          [x(value), B],
        ],
        grid,
      );
      label(c, Math.round(value).toString(), x(value), B + 16, muted, "center");
    }
    label(c, power ? "Charge (%)" : "Link margin (dB)", L, 16);
    label(c, power ? "Elapsed time (min)" : "Time from peak (s)", (L + R) / 2, h - 10, muted, "center");
    line(
      c,
      [
        [L, y(threshold)],
        [R, y(threshold)],
      ],
      power ? "#ff958d" : gold,
      1.5,
      [6, 5],
    );
    const points = rows.map((a) => [x(getX(a)), y(getY(a))]);
    const area = c.createLinearGradient(0, T, 0, B);
    area.addColorStop(0, accent + "36");
    area.addColorStop(1, accent + "00");
    c.beginPath();
    c.moveTo(L, B);
    for (const [u, v] of points) c.lineTo(u, v);
    c.lineTo(R, B);
    c.closePath();
    c.fillStyle = area;
    c.fill();
    line(c, points, accent, 2.5);
    const [u, v] = points[i];
    line(
      c,
      [
        [u, T],
        [u, B],
      ],
      "#cedceb88",
      1,
      [3, 3],
    );
    marker(c, u, v, accent);
  }

  // Cache hill shading and contour bands while the user scrubs along the same path.
  let cached = null;
  function relief({ width, height, z, blocked }) {
    const surface = document.createElement("canvas");
    const s = 12;
    surface.width = width * s;
    surface.height = height * s;
    const c = surface.getContext("2d");
    const sample = (x, y) => z[Lab.clamp(y, 0, height - 1) * width + Lab.clamp(x, 0, width - 1)];
    function elevate(x, y) {
      const a = Math.floor(x),
        b = Math.floor(y),
        u = x - a,
        v = y - b;
      return (
        (1 - v) * ((1 - u) * sample(a, b) + u * sample(a + 1, b)) +
        v * ((1 - u) * sample(a, b + 1) + u * sample(a + 1, b + 1))
      );
    }
    const img = c.createImageData(surface.width, surface.height);
    for (let y = 0; y < surface.height; y++) {
      let last = 0;
      for (let x = 0; x < surface.width; x++) {
        const u = x / s - 0.5,
          v = y / s - 0.5,
          h = elevate(u, v);
        const slope = (elevate(u + 0.18, v + 0.18) - h) * 75;
        const stripe = Math.floor(h / 1.5) !== Math.floor(last / 1.5) ? -19 : 0;
        const light = Lab.clamp(102 + 4.2 * h + slope + stripe + 4 * Math.sin(x * y), 32, 225);
        const i = 4 * (y * surface.width + x);
        img.data[i] = light * 1.15;
        img.data[i + 1] = light * 0.67;
        img.data[i + 2] = light * 0.48;
        img.data[i + 3] = 255;
        last = h;
      }
    }
    c.putImageData(img, 0, 0);
    blocked.forEach((hit, i) => {
      if (!hit) return;
      const x = (i % width) * s,
        y = Math.floor(i / width) * s;
      c.fillStyle = "#231619ac";
      c.fillRect(x, y, s, s);
      line(
        c,
        [
          [x, y + s],
          [x + s, y],
        ],
        "#fa957480",
        2,
      );
    });
    for (let x = 0; x < surface.width; x += s * 5)
      line(
        c,
        [
          [x, 0],
          [x, surface.height],
        ],
        "#fff7e318",
      );
    for (let y = 0; y < surface.height; y += s * 5)
      line(
        c,
        [
          [0, y],
          [surface.width, y],
        ],
        "#fff7e318",
      );
    return surface;
  }
  function rover(c, w, h, data, p, i) {
    const { grid, rows } = data;
    if (cached?.key !== p.sector) cached = { key: p.sector, surface: relief(grid) };
    c.drawImage(cached.surface, 0, 0, w, h);
    const dx = w / grid.width,
      dy = h / grid.height;
    const point = ({ x, y }) => [(x + 0.5) * dx, (y + 0.5) * dy];
    const a = point({ x: p.sx, y: p.sy }),
      b = point({ x: p.gx, y: p.gy });
    line(c, [a, b], "#ffefcf85", 1.5, [4, 5]);
    const pts = rows.map(point);
    line(c, pts, "#1b1416cf", 6);
    line(c, pts, "#fff6d8", 3);
    line(c, pts.slice(0, i + 1), mint, 3.5);
    c.shadowColor = "#111";
    c.shadowBlur = 4;
    for (const [pos, name] of [
      [a, "A"],
      [b, "B"],
    ]) {
      circle(c, ...pos, 9, "#14212b");
      label(c, name, ...pos, "white", "center");
    }
    if (pts.length && i !== 0 && i !== pts.length - 1) marker(c, ...pts[i], mint);
    line(
      c,
      [
        [14, h - 18],
        [14 + 10 * dx, h - 18],
      ],
      "white",
      3,
    );
    label(c, "40 m", 14, h - 31, "white");
    c.shadowBlur = 0;
  }
  function render(canvas, id, data, p, i, accent) {
    const { width: w, height: h } = canvas.getBoundingClientRect();
    if (!w || !h) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const c = canvas.getContext("2d");
    c.scale(dpr, dpr);
    c.lineCap = "round";
    c.lineJoin = "round";
    if (!["orbit-transfer", "cubesat-power", "pass-link", "rover-route"].includes(id)) {
      return Instruments.paint(c, w, h, data, p, i, accent, id, { line, circle, marker, label });
    }
    const plot = id === "orbit-transfer" ? orbit : id === "rover-route" ? rover : chart;
    plot(c, w, h, data, p, i, accent);
  }
  return { render };
})();
