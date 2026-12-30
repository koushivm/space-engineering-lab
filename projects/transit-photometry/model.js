"use strict";
(() => {
  const { define, number, clamp } = typeof require === "function" ? require("../../core") : Lab;
  const pi = Math.PI;
  // Overlap of a unit stellar disk and planet radius k, normalized by stellar area.
  function overlap(d, k) {
    if (d >= 1 + k) return 0;
    if (d <= 1 - k) return k * k;
    const arc = (x) => Math.acos(clamp(x, -1, 1));
    const triangle = Math.sqrt(Math.max(0, ((1 + k) ** 2 - d * d) * (d * d - (1 - k) ** 2)));
    return clamp(
      (arc((d * d + 1 - k * k) / (2 * d)) +
        k * k * arc((d * d + k * k - 1) / (2 * d * k)) -
        triangle / 2) /
        pi,
      0,
      k * k,
    );
  }
  // A repeatable white-noise realization supports comparisons at different precisions.
  function noiseSource(seed) {
    let s = seed;
    const uniform = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) + 0.5) / 4294967296;
    return () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * pi * uniform());
  }
  function solve(p) {
    const k = p.ratio / 100,
      b = p.impact,
      a = p.scaled,
      period = 24 * p.period;
    const duration = (radius) =>
      b >= radius ? 0 : (period / pi) * Math.asin(Math.sqrt((radius ** 2 - b * b) / (a * a - b * b)));
    const total = duration(1 + k),
      flat = duration(1 - k);
    const window = ((1.6 * period) / pi) * Math.asin((1 + k) / a);
    const noise = noiseSource(p.seed);
    const rows = Array.from({ length: 401 }, (_, i) => {
      const time_h = ((i - 200) * window) / 400;
      const phase = (2 * pi * time_h) / period;
      const x = a * Math.sin(phase),
        y = b * Math.cos(phase);
      const depth_ppm = 1e6 * overlap(Math.hypot(x, y), k);
      const flux_ppm = 1e6 - depth_ppm;
      return {
        time_h,
        x_star: x,
        y_star: y,
        depth_ppm,
        flux_ppm,
        observed_ppm: flux_ppm + p.noise * noise(),
      };
    });
    // Least-squares scaling of an already known unit-depth transit template.
    const depth = rows[200].depth_ppm;
    let denom = 0,
      numerator = 0;
    for (const r of rows) {
      const weight = depth ? r.depth_ppm / depth : 0;
      numerator += weight * (1e6 - r.observed_ppm);
      denom += weight ** 2;
    }
    const fit = denom ? numerator / denom : null;
    return {
      rows,
      initial: 200,
      metrics: {
        depth_ppm: depth,
        duration_h: total,
        full_h: flat,
        geometry: !total ? "No transit" : flat ? "Full transit" : "Grazing",
        inclination_deg: (Math.acos(b / a) * 180) / pi,
        fitted_ppm: fit,
        uncertainty_ppm: denom ? p.noise / Math.sqrt(denom) : null,
        cadence_min: (window * 60) / 400,
        expectedSNR: p.noise ? (depth * Math.sqrt(denom)) / p.noise : null,
      },
    };
  }
  const base = { ratio: 8, impact: 0.42, scaled: 10, period: 3.5, noise: 420, seed: 28 };
  const model = define({
    id: "transit-photometry",
    title: "Exoplanet transit",
    tag: "Observational astronomy",
    intro:
      "Measure a planet’s silhouette in a noisy stellar light curve and compare the fitted depth with the true one.",
    fields: [
      number("ratio", "Planet / star radius", "%", 0.1, 30),
      number("impact", "Impact parameter", "R★", 0, 1.5),
      number("scaled", "Orbit radius", "R★", 3, 300),
      number("period", "Orbit period", "days", 0.25, 500),
      number("noise", "Noise per sample", "ppm", 0, 10000),
      number("seed", "Noise seed", "", 1, 100000, 1),
    ],
    presets: {
      "Short-period giant": base,
      "Grazing silhouette": { ...base, impact: 1.045, ratio: 12, noise: 200 },
      "Earth-size analogue": {
        ratio: 0.916,
        impact: 0.2,
        scaled: 215,
        period: 365.25,
        noise: 65,
        seed: 77,
      },
    },
    note: "Synthetic light curve of a uniform star in a circular system. The fit assumes known timing, shape, baseline and independent Gaussian noise. Limb darkening, correlated noise and exposure smearing are excluded.",
    solve,
    overlap,
  });
  if (typeof module === "object") module.exports = model;
})();
