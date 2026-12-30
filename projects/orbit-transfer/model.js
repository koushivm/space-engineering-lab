"use strict";

(() => {
  const { define, number, choice, earth } = typeof require === "function" ? require("../../core") : Lab;
  const bodies = {
    Earth: earth,
    Mars: { radius: 3389.5, mu: 42828.37362 },
    Moon: { radius: 1737.4, mu: 4902.800118 },
  };

  // Signed eccentricity lets departure be either apsis, with the body at (0, 0).
  function propagate(a, e, mu, fraction) {
    const M = Math.PI * fraction;
    let low = 0,
      high = Math.PI;
    for (let i = 0; i < 54; i++) {
      const E = (low + high) / 2;
      if (E - e * Math.sin(E) < M) low = E;
      else high = E;
    }
    const E = (low + high) / 2;
    const x_km = a * (Math.cos(E) - e);
    const y_km = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const radius_km = Math.hypot(x_km, y_km);
    const speed_km_s = Math.sqrt(mu * (2 / radius_km - 1 / a));
    return { x_km, y_km, radius_km, speed_km_s };
  }

  function solve({ body, start, end, mass, isp }) {
    const { radius, mu } = bodies[body];
    const r1 = start + radius,
      r2 = end + radius;
    const a = (r1 + r2) / 2;
    const e = (r2 - r1) / (r1 + r2);
    const departure = Math.sqrt(mu / r1) * (Math.sqrt(r2 / a) - 1);
    const arrival = Math.sqrt(mu / r2) * (1 - Math.sqrt(r1 / a));
    const deltaV = (Math.abs(departure) + Math.abs(arrival)) * 1000;
    const seconds = start === end ? 0 : Math.PI * Math.sqrt(a ** 3 / mu);
    const propellant = -mass * Math.expm1(-deltaV / (9.80665 * isp));
    const rows = Array.from({ length: seconds ? 241 : 1 }, (_, i) => {
      const fraction = i / 240;
      const state = propagate(a, e, mu, fraction);
      return { time_s: seconds * fraction, ...state, altitude_km: state.radius_km - radius };
    });
    return {
      metrics: {
        deltaV_m_s: deltaV,
        coast_s: seconds,
        propellant_kg: propellant,
        final_kg: mass * Math.exp(-deltaV / (9.80665 * isp)),
        departure_m_s: departure * 1000,
        arrival_m_s: arrival * 1000,
        semimajor_km: a,
        eccentricity: Math.abs(e),
      },
      rows,
      geometry: { radius, r1, r2, mu },
    };
  }

  const model = define({
    id: "orbit-transfer",
    title: "Orbit transfer",
    tag: "Astrodynamics",
    intro: "Plan a two-burn transfer between circular orbits and estimate the propellant cost.",
    fields: [
      choice("body", "Central body", { Earth: "Earth", Mars: "Mars", Moon: "Moon" }),
      number("start", "Departure altitude", "km", 1, 150000),
      number("end", "Arrival altitude", "km", 1, 150000),
      number("mass", "Initial wet mass", "kg", 0.1, 1000000),
      number("isp", "Specific impulse", "s", 30, 10000),
    ],
    presets: {
      "LEO to GEO altitude": { body: "Earth", start: 400, end: 35793, mass: 1200, isp: 325 },
      "Mars orbit lowering": { body: "Mars", start: 6000, end: 300, mass: 580, isp: 315 },
      "Lunar orbit raising": { body: "Moon", start: 100, end: 1000, mass: 150, isp: 230 },
    },
    note: "Coplanar circular endpoints, instantaneous burns and two-body gravity. No plane change, drag, thrust losses or dry-mass constraint. The coast samples exclude the burns.",
    solve,
    bodies,
  });
  if (typeof module === "object") module.exports = model;
})();
