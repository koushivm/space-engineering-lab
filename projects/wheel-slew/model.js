"use strict";
(() => {
  const { define, number, rad } = typeof require === "function" ? require("../../core") : Lab;
  function solve(p) {
    const angle = p.angle * rad;
    const alpha = (p.torque * 0.001) / p.inertia;
    const speedBound = p.rate * rad,
      momentumBound = (p.storage * 0.001) / p.inertia;
    const unconstrained = Math.sqrt(angle * alpha);
    const peak = Math.min(unconstrained, speedBound, momentumBound);
    const ramp = peak / alpha;
    const cruise = peak === unconstrained ? 0 : Math.max(0, angle / peak - ramp);
    const duration = 2 * ramp + cruise;
    const limiter = !cruise
      ? "Angle and torque"
      : momentumBound <= speedBound
        ? "Wheel momentum"
        : "Body rate";
    // Mirror braking about the end to make final orientation and rest exact.
    function evaluate(t) {
      const accel = t < ramp,
        brake = t >= ramp + cruise;
      const delta = duration - t;
      const speed = accel ? alpha * t : brake ? alpha * delta : peak;
      const theta = accel
        ? (alpha * t * t) / 2
        : brake
          ? angle - (alpha * delta * delta) / 2
          : peak * (t - ramp / 2);
      return {
        time_s: t,
        phase: t === duration ? "Rest" : accel ? "Accelerate" : brake ? "Brake" : "Coast",
        angle_deg: theta / rad,
        rate_deg_s: speed / rad,
        wheelMomentum_mNms: -1000 * p.inertia * speed,
        bodyTorque_mNm: t === duration ? 0 : accel ? p.torque : brake ? -p.torque : 0,
      };
    }
    const times = new Set([0, ramp, ramp + cruise, duration]);
    for (let i = 1; i < 240; i++) times.add(duration * (i / 240));
    const rows = [...times].sort((a, b) => a - b).map(evaluate);
    const total = duration + p.settle;
    return {
      metrics: {
        turn_s: duration,
        ready_s: total,
        peak_deg_s: peak / rad,
        ramp_s: ramp,
        coast_s: cruise,
        peakMomentum_mNms: 1000 * p.inertia * peak,
        margin_s: p.window - total,
        limiter,
      },
      rows,
    };
  }
  const base = { angle: 70, inertia: 0.094, torque: 4, storage: 14, rate: 5, settle: 2, window: 20 };
  const model = define({
    id: "wheel-slew",
    title: "Reaction wheels",
    tag: "Attitude control",
    intro: "Plan a rest-to-rest pointing change and identify the constraint that sets the slew time.",
    fields: [
      number("angle", "Target rotation", "°", 0.01, 180),
      number("inertia", "Body inertia", "kg·m²", 0.001, 50),
      number("torque", "Available torque", "mN·m", 0.05, 500),
      number("storage", "Momentum limit", "mN·m·s", 0.1, 2000),
      number("rate", "Body rate limit", "°/s", 0.1, 50),
      number("settle", "Settle allowance", "s", 0, 120),
      number("window", "Available time", "s", 1, 600),
    ],
    presets: {
      "Imaging turn": base,
      "Momentum limited": { ...base, angle: 110, storage: 3, rate: 15, window: 40 },
      "Fine repointing": { ...base, angle: 0.5, rate: 10, settle: 0.5, window: 3 },
    },
    note: "One rigid axis, initially stationary wheel, symmetric torque and no disturbances. The settling allowance is an input. Structural vibration, power and controller dynamics are omitted.",
    solve,
  });
  if (typeof module === "object") module.exports = model;
})();
