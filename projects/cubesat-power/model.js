"use strict";

(() => {
  const { define, number, rad, earth, clamp } =
    typeof require === "function" ? require("../../core") : Lab;

  function lighting(altitude, beta) {
    const r = earth.radius + altitude;
    const period = 2 * Math.PI * Math.sqrt(r ** 3 / earth.mu);
    const limb = Math.sqrt(1 - (earth.radius / r) ** 2);
    const halfShadow = Math.acos(clamp(limb / Math.cos(beta * rad), 0, 1));
    const dark = (period * halfShadow) / Math.PI;
    return { period, dark, light: period - dark };
  }

  function solve(p) {
    const { period, light, dark } = lighting(p.altitude, p.beta);
    const eta = p.efficiency / 100;
    const reserve = (p.reserve / 100) * p.capacity;
    let stored = (p.initial / 100) * p.capacity;
    let lowest = stored,
      curtailed = 0,
      unmet = 0,
      time = 0;
    const rows = [];
    const shadows = [];
    function sample(mode, orbit, array_W, load_W) {
      rows.push({
        time_min: time / 60,
        orbit,
        mode,
        array_W,
        load_W,
        stored_Wh: stored,
        soc_pct: (100 * stored) / p.capacity,
        unmet_Wh: unmet,
        curtailed_Wh: curtailed,
      });
    }
    function step(duration, generation, load, mode, orbit) {
      if (duration <= 0) return;
      const n = Math.ceil(duration / 60);
      const dt = duration / n;
      const net = ((generation - load) * dt) / 3600;
      if (mode === "Eclipse") shadows.push([time / 60, (time + duration) / 60]);
      for (let i = 0; i < n; i++) {
        // Curtailment and shortfall are measured on the bus side of the battery.
        if (net >= 0) {
          const accepted = Math.min(net, (p.capacity - stored) / eta);
          curtailed += net - accepted;
          stored += accepted * eta;
        } else {
          const supplied = Math.min(-net, stored * eta);
          unmet += -net - supplied;
          stored -= supplied / eta;
        }
        stored = clamp(stored, 0, p.capacity);
        lowest = Math.min(lowest, stored);
        time += dt;
        sample(mode, orbit, generation, load);
      }
    }
    sample("Start", 1, p.array, p.sunLoad);
    for (let orbit = 1; orbit <= p.orbits; orbit++) {
      step(light, p.array, p.sunLoad, "Sunlight", orbit);
      step(dark, 0, p.darkLoad, "Eclipse", orbit);
    }
    const required = p.sunLoad + (p.darkLoad * dark) / (light * eta ** 2);
    const requiredBattery = (p.darkLoad * dark) / (3600 * eta * (1 - p.reserve / 100));
    const metrics = {
      period_min: period / 60,
      shadow_min: dark / 60,
      minimum_pct: (lowest / p.capacity) * 100,
      final_pct: (stored / p.capacity) * 100,
      reserveMargin_Wh: lowest - reserve,
      unmet_Wh: unmet,
      curtailed_Wh: curtailed,
      sustainableArray_W: required,
      eclipseBattery_Wh: requiredBattery,
      energyBalance_Wh_per_orbit:
        ((p.array - p.sunLoad) * light * (p.array >= p.sunLoad ? eta : 1 / eta) -
          (p.darkLoad * dark) / eta) /
        3600,
    };
    return { metrics, rows, shadows };
  }
  const reference = {
    altitude: 500,
    beta: 15,
    array: 18,
    sunLoad: 10,
    darkLoad: 8,
    capacity: 24,
    initial: 70,
    reserve: 25,
    efficiency: 93,
    orbits: 5,
  };
  const model = define({
    id: "cubesat-power",
    title: "CubeSat power",
    tag: "Electrical power",
    intro: "Trace battery charge across repeated eclipses and size a sustainable solar array.",
    fields: [
      number("altitude", "Orbit altitude", "km", 160, 36000),
      number("beta", "Sun beta angle", "°", -90, 90),
      number("orbits", "Orbits to simulate", "", 1, 20, 1),
      number("array", "Sunlit array output", "W", 0, 500),
      number("sunLoad", "Sunlit load", "W", 0, 500),
      number("darkLoad", "Eclipse load", "W", 0, 500),
      number("capacity", "Battery capacity", "Wh", 0.1, 2000),
      number("initial", "Initial charge", "%", 0, 100),
      number("reserve", "Reserve threshold", "%", 0, 99),
      number("efficiency", "Efficiency each way", "%", 10, 100),
    ],
    presets: {
      "6U baseline": reference,
      "Heavy payload": { ...reference, array: 14, darkLoad: 14, sunLoad: 12 },
      "Continuous sunlight": { ...reference, beta: 80, initial: 35 },
    },
    note: "Circular Earth orbit with a cylindrical shadow. Constant phase loads, symmetric charge and discharge efficiency, no battery rate limits or aging. The reserve is a warning threshold. Each run begins in sunlight.",
    solve,
    lighting,
  });
  if (typeof module === "object") module.exports = model;
})();
