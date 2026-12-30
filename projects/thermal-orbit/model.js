"use strict";
(() => {
  const { define, number } = typeof require === "function" ? require("../../core") : Lab;
  const sigma = 5.670374419e-8;
  function solve(p) {
    const k = sigma * p.emissivity * p.area;
    const sink = 3;
    const sunPower = 1361 * p.projected * p.absorptivity;
    const radiated = (T) => k * (T ** 4 - sink ** 4);
    const eq = (q) => (q / k + sink ** 4) ** 0.25 - 273.15;
    let T = p.initial + 273.15,
      t = 0,
      lowest = T,
      highest = T,
      absorbed = 0,
      emitted = 0;
    const rows = [],
      shadows = [];
    function sample(orbit, lit) {
      rows.push({
        time_min: t / 60,
        orbit,
        phase: lit ? "Sunlight" : "Eclipse",
        temperature_C: T - 273.15,
        absorbedSun_W: lit ? sunPower : 0,
        internal_W: p.internal,
        radiated_W: radiated(T),
        net_W: p.internal + (lit ? sunPower : 0) - radiated(T),
      });
    }
    function integrate(seconds, lit, orbit) {
      if (seconds <= 0) return;
      const heat = p.internal + (lit ? sunPower : 0);
      if (!lit) shadows.push([t / 60, (t + seconds) / 60]);
      const count = Math.ceil(seconds / 15),
        dt = seconds / count;
      // RK4 stages in watts. Short substeps keep high-emissivity, low-mass cases stable.
      const steps = Math.ceil(dt / 2),
        h = dt / steps,
        ratio = h / p.capacity;
      for (let j = 0; j < count; j++) {
        for (let s = 0; s < steps; s++) {
          const a = radiated(T);
          const b = radiated(T + ((heat - a) * ratio) / 2);
          const c = radiated(T + ((heat - b) * ratio) / 2);
          const d = radiated(T + (heat - c) * ratio);
          const out = (a + 2 * b + 2 * c + d) / 6;
          T += (heat - out) * ratio;
          emitted += h * out;
          absorbed += h * heat;
        }
        t += dt;
        lowest = Math.min(lowest, T);
        highest = Math.max(highest, T);
        sample(orbit, lit);
      }
    }
    sample(1, true);
    for (let i = 1; i <= p.orbits; i++) {
      integrate(p.period * 60 * (1 - p.dark / 100), true, i);
      integrate((p.period * 60 * p.dark) / 100, false, i);
    }
    return {
      rows,
      shadows,
      metrics: {
        minimum_C: lowest - 273.15,
        maximum_C: highest - 273.15,
        swing_K: highest - lowest,
        final_C: T - 273.15,
        dayEquilibrium_C: eq(sunPower + p.internal),
        nightEquilibrium_C: eq(p.internal),
        absorbedSun_W: sunPower,
        emitted_Wh: emitted / 3600,
        received_Wh: absorbed / 3600,
      },
    };
  }
  const base = {
    period: 95,
    dark: 36,
    orbits: 4,
    capacity: 4200,
    area: 0.09,
    projected: 0.055,
    emissivity: 0.79,
    absorptivity: 0.48,
    internal: 9,
    initial: 15,
  };
  const model = define({
    id: "thermal-orbit",
    title: "Thermal cycles",
    tag: "Spacecraft thermal control",
    intro:
      "Trace the temperature of a spacecraft panel as absorbed sunlight competes with infrared cooling.",
    fields: [
      number("period", "Orbit duration", "min", 30, 240),
      number("dark", "Eclipse fraction", "%", 0, 60),
      number("orbits", "Orbits", "", 1, 8, 1),
      number("capacity", "Heat capacity", "J/K", 300, 50000),
      number("area", "Radiating area", "m²", 0.01, 0.8),
      number("projected", "Sun-facing area", "m²", 0, 0.4),
      number("emissivity", "IR emissivity", "", 0.1, 1),
      number("absorptivity", "Solar absorptivity", "", 0, 1),
      number("internal", "Internal heat", "W", 0, 200),
      number("initial", "Start temperature", "°C", -150, 150),
    ],
    presets: {
      "Orbital cycling": base,
      "Reflective coating": { ...base, absorptivity: 0.19, emissivity: 0.86 },
      "High thermal inertia": { ...base, capacity: 21000, orbits: 6 },
    },
    note: "Single isothermal node, 3 K sink and constant 1 AU illumination when sunlit. Ignores planetary infrared, reflected sunlight, heaters and thermal gradients. Equilibria are infinite-duration limits.",
    solve,
  });
  if (typeof module === "object") module.exports = model;
})();
