"use strict";

(() => {
  const { define, number, rad, earth, clamp } =
    typeof require === "function" ? require("../../core") : Lab;
  const c = 299792458;
  const boltzmann = 1.380649e-23;
  const loss = (range_km, frequency_MHz) =>
    20 * Math.log10((4 * Math.PI * range_km * 1000 * frequency_MHz * 1e6) / c);

  function solve(p) {
    const R = earth.radius,
      r = R + p.altitude;
    const omega = Math.sqrt(earth.mu / r ** 3);
    const central = (el) => Math.acos((R / r) * Math.cos(el * rad)) - el * rad;
    const closest = Math.cos(central(p.peak));
    const halfWindow = (cosLimit) => Math.acos(clamp(cosLimit / closest, -1, 1)) / omega;
    // Always plot the entire geometric pass, even if it misses the station mask.
    const horizon = halfWindow(R / r);
    const visible = p.peak > p.mask ? halfWindow(Math.cos(central(p.mask))) : 0;
    const freeBudget = p.eirp + p.gt - p.losses - 10 * Math.log10(boltzmann);
    const rateDb = 10 * Math.log10(p.rate * 1000);
    const limitLoss = freeBudget - rateDb - p.required;
    const maxRange = (c * 10 ** (limitLoss / 20)) / (4 * Math.PI * p.frequency * 1e9);
    const radio = halfWindow((r * r + R * R - maxRange * maxRange) / (2 * r * R));
    const usable = Math.min(visible, radio);

    function sample(t) {
      const cosPsi = closest * Math.cos(omega * t);
      const range_km = Math.sqrt(r ** 2 + R ** 2 - 2 * r * R * cosPsi);
      const elevation_deg = Math.asin(clamp((r * cosPsi - R) / range_km, -1, 1)) / rad;
      const fspl_dB = loss(range_km, p.frequency);
      const cn0_dBHz = freeBudget - fspl_dB;
      const ebn0_dB = cn0_dBHz - rateDb;
      const margin_dB = ebn0_dB - p.required;
      return {
        time_s: t,
        elevation_deg,
        range_km,
        fspl_dB,
        cn0_dBHz,
        ebn0_dB,
        margin_dB,
        usable: usable > 0 && Math.abs(t) <= usable,
      };
    }

    const rows = Array.from({ length: 361 }, (_, i) => sample(horizon * ((i - 180) / 180)));
    const peak = rows[180];
    return {
      metrics: {
        horizon_s: 2 * horizon,
        aboveMask_s: visible * 2,
        contact_s: usable * 2,
        maximumMargin_dB: peak.margin_dB,
        closest_km: peak.range_km,
        delivered_MB: ((2 * usable * p.rate) / 8000) * (1 - p.overhead / 100),
        edgeMargin_dB: visible > 0 ? sample(visible).margin_dB : null,
        peakRate_kbps: 10 ** ((peak.cn0_dBHz - p.required) / 10) / 1000,
      },
      rows,
    };
  }

  const base = {
    altitude: 550,
    peak: 65,
    mask: 10,
    frequency: 2250,
    eirp: 2,
    gt: 3,
    losses: 3,
    rate: 2000,
    required: 6,
    overhead: 15,
  };
  const model = define({
    id: "pass-link",
    title: "Downlink pass",
    tag: "Communications",
    intro: "Check link margin across a satellite pass and estimate how much data reaches the ground.",
    fields: [
      number("altitude", "Orbit altitude", "km", 160, 5000),
      number("peak", "Peak elevation", "°", 0.1, 90),
      number("mask", "Station mask", "°", 0, 90),
      number("frequency", "Frequency", "MHz", 50, 60000),
      number("eirp", "Transmit EIRP", "dBW", -60, 70),
      number("gt", "Receiver G/T", "dB/K", -50, 70),
      number("losses", "Additional losses", "dB", 0, 80),
      number("rate", "Channel rate", "kb/s", 0.1, 1000000),
      number("required", "Required Eb/N₀", "dB", -10, 50),
      number("overhead", "Protocol overhead", "%", 0, 100),
    ],
    presets: {
      "S-band science": base,
      "UHF telemetry": { ...base, peak: 40, frequency: 437, rate: 19.2, eirp: -1, gt: -17, required: 9 },
      "Low pass": { ...base, peak: 12, mask: 15 },
    },
    note: "Ideal circular orbit over a stationary spherical Earth. EIRP, receiver G/T, rate and other losses stay fixed. The window requires both elevation and link margin. This is a hypothetical pass, with no tracking data.",
    solve,
    loss,
  });
  if (typeof module === "object") module.exports = model;
})();
