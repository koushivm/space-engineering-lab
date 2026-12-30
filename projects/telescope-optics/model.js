"use strict";
(() => {
  const { define, number } = typeof require === "function" ? require("../../core") : Lab;
  // Midpoint quadrature of the integer-order Bessel integral (NIST DLMF 10.9.2).
  const nodes = Array.from({ length: 64 }, (_, i) => ((i + 0.5) * Math.PI) / 64);
  const sin = nodes.map(Math.sin);
  function airy(z) {
    if (Math.abs(z) < 1e-5) return 1 - (z * z) / 4;
    let sum = 0;
    for (let i = 0; i < nodes.length; i++) sum += Math.cos(z * sin[i] - nodes[i]);
    return ((2 * sum) / (nodes.length * z)) ** 2;
  }
  const firstZero = 3.8317059702075125;
  const masPerRadian = (180 / Math.PI) * 3600000;
  function solve(p) {
    const scale = ((p.wavelength * 1e-9) / p.diameter) * masPerRadian;
    const rayleigh = (firstZero / Math.PI) * scale;
    const extent = p.separation / 2 + 3.2 * scale;
    const ratio = p.brightness / 100;
    const rows = Array.from({ length: 641 }, (_, i) => {
      const angle_mas = (extent * (i - 320)) / 320;
      const primary = airy((Math.PI * (angle_mas + p.separation / 2)) / scale);
      const secondary = ratio * airy((Math.PI * (angle_mas - p.separation / 2)) / scale);
      return { angle_mas, primary, secondary, intensity: primary + secondary };
    });
    return {
      rows,
      initial: 320,
      metrics: {
        rayleigh_mas: rayleigh,
        separationInRadii: p.separation / rayleigh,
        rayleighAperture_m: p.separation ? (p.diameter * rayleigh) / p.separation : null,
        projected_AU: (p.separation * p.distance) / 1000,
        lambdaOverD_mas: scale,
        midpoint: rows[320].intensity,
        peak: Math.max(...rows.map((r) => r.intensity)),
      },
    };
  }
  const base = { diameter: 2.4, wavelength: 550, separation: 65, brightness: 88, distance: 22 };
  const model = define({
    id: "telescope-optics",
    title: "Telescope optics",
    tag: "Diffraction imaging",
    intro:
      "Resolve a binary star with a circular aperture and inspect the diffraction pattern across the focal plane.",
    fields: [
      number("diameter", "Clear diameter", "m", 0.1, 8),
      number("wavelength", "Wavelength", "nm", 380, 2000),
      number("separation", "Angular separation", "mas", 0, 95),
      number("brightness", "Companion intensity", "%", 0, 100),
      number("distance", "System distance", "pc", 0.1, 10000),
    ],
    presets: {
      "Visible pair": base,
      "Infrared blend": { ...base, wavelength: 1500 },
      "Faint companion": { ...base, brightness: 7, diameter: 6.5, wavelength: 800, separation: 80 },
    },
    note: "Ideal unobscured circular pupil with incoherent monochromatic point sources. The Rayleigh comparison is a guide for similar-brightness stars. Actual detection also depends on noise, aberrations and sampling.",
    solve,
    airy,
  });
  if (typeof module === "object") module.exports = model;
})();
