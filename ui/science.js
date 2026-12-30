"use strict";
// UI descriptors are independent of the numerical models and can be loaded offline.
function scienceViews(f) {
  const gold = "#ffbd70",
    aqua = "#67e4d5";
  const n = (x, d = 1) => (x == null ? "—" : f(x, d));
  const short = (x, d = 2) =>
    x == null
      ? "—"
      : Math.abs(x) >= 1e5 || (Math.abs(x) > 0 && Math.abs(x) < 0.01)
        ? x.toExponential(2)
        : f(x, d);
  return {
    "formation-flight": {
      accent: "#7ae2fa",
      plot: "Relative motion in the orbit plane",
      icon: '<ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-30 12 12)"/><circle cx="12" cy="12" r="2"/><circle cx="18" cy="5" r="2.5"/>',
      legend: [["Deputy path"], ["Chief", gold], ["Exclusion zone", "#f79290"]],
      metrics: (m) => [
        ["Closest approach", n(m.closest_m, 2), "m"],
        ["Zone clearance", n(m.clearance_m, 2), "m"],
        ["Total drift", n(m.finalDrift_m), "m"],
        ["End range", n(m.finalRange_m), "m"],
      ],
      details: (m) => [
        ["Closest approach time", n(m.closest_s / 60, 2) + " min"],
        ["Reference period", n(m.period_s / 60, 2) + " min"],
        ["Initial along-track rate", n(m.initialAlong_mm_s, 2) + " mm/s"],
        ["Largest sampled range", n(m.sampledMax_m) + " m"],
      ],
      read: (r) => [
        n(r.time_s / 60) + " min",
        ["Radial", n(r.radial_m) + " m"],
        ["Along track", n(r.along_m) + " m"],
        ["Range", n(r.range_m, 2) + " m"],
      ],
      status: (m) => [
        m.clearance_m <= 0,
        (m.clearance_m <= 0
          ? "The path touches or enters the exclusion zone. "
          : "The path stays outside the exclusion zone. ") +
          "Set drift to zero to close the relative path after one orbit.",
      ],
      method:
        "The gold chief satellite is stationary in a rotating frame. The deputy moves freely under the gravity gradient. The diagram uses the same distance scale along both axes.",
      formula:
        "The planar Hill equations use mean motion n = √(μ/r³). The initial along-track velocity is −2nx₀ − nΔy/(6π), where Δy is the requested drift per revolution.",
    },
    "wheel-slew": {
      accent: "#73d2ff",
      plot: "Pointing maneuver",
      icon: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M11 1 15 4l-4 3m1 8v5m3-8h5M4 12h5"/>',
      legend: [["Body rate"], ["Coast", "#7388ac"], ["Target", gold]],
      metrics: (m) => [
        ["Ready to image", short(m.ready_s), "s"],
        ["Time margin", short(m.margin_s), "s"],
        ["Peak body rate", short(m.peak_deg_s), "°/s"],
        ["Peak storage", short(m.peakMomentum_mNms), "mN·m·s"],
      ],
      details: (m) => [
        ["Limiting factor", m.limiter],
        ["Each ramp", short(m.ramp_s, 3) + " s"],
        ["Constant-rate phase", short(m.coast_s, 3) + " s"],
        ["Turn without settling", short(m.turn_s, 3) + " s"],
      ],
      read: (r) => [
        short(r.time_s) + " s",
        ["Phase", r.phase],
        ["Angle", n(r.angle_deg, 2) + "°"],
        ["Wheel momentum", short(r.wheelMomentum_mNms) + " mN·m·s"],
      ],
      status: (m) => [
        m.margin_s < 0,
        (m.margin_s < 0
          ? "The maneuver exceeds the imaging window. "
          : "The turn and settling fit the window. ") +
          m.limiter +
          " sets the peak rate.",
      ],
      method:
        "The spacecraft accelerates at full torque, coasts if necessary, then brakes to rest. The reaction wheel carries equal and opposite angular momentum. The dial shows the moving boresight and requested angle.",
      formula:
        "Acceleration is torque / inertia. Peak speed is the minimum of the specified body rate, momentum capacity / inertia and √(rotation × acceleration).",
    },
    "thermal-orbit": {
      accent: "#ff9f71",
      plot: "Panel temperature",
      icon: '<path d="M8 14V6a4 4 0 0 1 8 0v8a6 6 0 1 1-8 0Zm4-6v10m7-12h3m-3 4h2"/><circle cx="12" cy="18" r="2"/>',
      legend: [["Temperature"], ["Eclipse", "#6f80bb"]],
      metrics: (m) => [
        ["Warmest", n(m.maximum_C), "°C"],
        ["Coldest", n(m.minimum_C), "°C"],
        ["Total swing", n(m.swing_K), "K"],
        ["End temperature", n(m.final_C), "°C"],
      ],
      details: (m) => [
        ["Sunlit equilibrium", n(m.dayEquilibrium_C) + " °C"],
        ["Dark equilibrium", n(m.nightEquilibrium_C) + " °C"],
        ["Total energy in", n(m.received_Wh, 2) + " Wh"],
        ["Energy radiated", n(m.emitted_Wh, 2) + " Wh"],
      ],
      read: (r) => [
        n(r.time_min) + " min",
        ["Phase", r.phase],
        ["Panel", n(r.temperature_C) + " °C"],
        ["Heat balance", n(r.net_W) + " W"],
      ],
      status: (m, p) => [
        false,
        "The panel absorbs " +
          n(m.absorbedSun_W, 2) +
          " W from the Sun when illuminated. Try increasing heat capacity to damp temperature changes.",
      ],
      method:
        "Sunlight and internal waste heat warm a single thermal mass. During eclipse only internal heat remains. A fourth-order Runge–Kutta solver steps through each phase separately.",
      formula:
        "Heat capacity × dT/dt = absorbed power + internal power − εσA(T⁴ − 3⁴). Temperatures in the radiation law are in kelvin.",
    },
    "lagrange-map": {
      accent: "#a69aff",
      plot: "Zero-velocity boundaries",
      icon: '<circle cx="7" cy="12" r="4"/><circle cx="19" cy="12" r="2"/><path d="M7 8 13 2l6 8m0 4-6 8-6-6M11 12h6"/>',
      legend: [
        ["Allowed", "#4d8eae"],
        ["Forbidden", "#372c59"],
        ["Equilibria", gold],
      ],
      metrics: (m) => [
        ["L1 to secondary", short(m.inner_km, 0), "km"],
        ["L2 to secondary", short(m.outer_km, 0), "km"],
        ["L1 threshold", n(m.L1_C, 4), ""],
        ["L2 threshold", n(m.L2_C, 4), ""],
      ],
      details: (m) => [
        ["Primary to barycenter", n(m.barycenter_km, 1) + " km"],
        ["L3 critical C", n(m.L3_C, 5)],
        ["L4 and L5 critical C", n(m.L4_C, 5)],
        ["L4 and L5 linear stability", m.triangleStable ? "Stable" : "Not stable"],
      ],
      read: (r) => [
        "C = " + n(r.jacobi, 4),
        ...["L1", "L2", "L3"].map((k) => [k, r[k + "_open"] ? "Open" : "Closed"]),
      ],
      status: () => [
        false,
        "Drag the slider to lower the Jacobi constant. Watch passages open around L1, L2 and L3. The two masses remain stationary in this rotating frame.",
      ],
      method:
        "The map shows a sequence of energy levels, not a flight path. Each frame compares the selected Jacobi constant C with the local effective potential. The center of mass is the origin.",
      formula:
        "In normalized units, v² = x² + y² + 2(1−μ)/r₁ + 2μ/r₂ − C. Negative values mark forbidden regions. A passage has positive width only below its critical C.",
    },
    "transit-photometry": {
      accent: "#ffc075",
      plot: "Stellar brightness",
      icon: '<circle cx="12" cy="12" r="8"/><circle cx="15" cy="10" r="2.5"/><path d="M1 10h11m6 0h5"/>',
      legend: [["Model"], ["Samples", "#88cce4"]],
      metrics: (m) => [
        ["True depth", short(m.depth_ppm, 1), "ppm"],
        ["Fitted depth", short(m.fitted_ppm, 1), "ppm"],
        ["Uncertainty", short(m.uncertainty_ppm, 1), "ppm"],
        ["Duration", short(m.duration_h), "h"],
      ],
      details: (m) => [
        ["Geometry", m.geometry],
        ["Inclination", n(m.inclination_deg, 3) + "°"],
        ["Full overlap", n(m.full_h, 3) + " h"],
        ["Sample interval", short(m.cadence_min) + " min"],
        ["Expected signal to noise", short(m.expectedSNR, 1)],
      ],
      read: (r) => [
        n(r.time_h, 3) + " h",
        ["Blocked", n(r.depth_ppm, 0) + " ppm"],
        ["Observed flux", n(r.observed_ppm / 10000, 4) + "%"],
        ["Model flux", n(r.flux_ppm / 10000, 4) + "%"],
      ],
      status: (m) => [
        !m.duration_h,
        m.duration_h
          ? m.geometry +
            ". The fitted depth uses the known transit shape. Change the seed to repeat the observation with different noise."
          : "The planet misses the stellar disc. No transit depth can be fitted.",
      ],
      method:
        "The planet crosses a uniform stellar disk. Each sample uses the true overlap of two circles, including partial overlap at ingress and egress. The lower plot measures brightness relative to the unobscured star in parts per million.",
      formula:
        "The blocked fraction is overlap area divided by stellar area. Least squares fits the amplitude of the known unit-depth template. The reported one-sigma uncertainty uses the specified noise per sample.",
    },
    "telescope-optics": {
      accent: "#91b9ff",
      plot: "Binary star diffraction",
      icon: '<path d="m2 10 15-7 3 7-15 6zm10 4-4 8m4-8 5 8M20 3l2 5"/>',
      legend: [["Total intensity"], ["Companion", gold]],
      metrics: (m) => [
        ["Rayleigh angle", short(m.rayleigh_mas), "mas"],
        ["Separation", n(m.separationInRadii, 2), "× limit"],
        ["Aperture at limit", short(m.rayleighAperture_m), "m"],
        ["Projected gap", short(m.projected_AU), "AU"],
      ],
      details: (m) => [
        ["λ / D", n(m.lambdaOverD_mas, 3) + " mas"],
        ["Midpoint intensity", n(m.midpoint, 5)],
        ["Sampled peak", n(m.peak, 5)],
        ["Image scale", "Square-root intensity"],
      ],
      read: (r) => [
        n(r.angle_mas, 2) + " mas",
        ["Primary", n(r.primary, 4)],
        ["Companion", n(r.secondary, 4)],
        ["Total", n(r.intensity, 4)],
      ],
      status: (m, p) => [
        false,
        !p.brightness
          ? "The companion is dark. Only the primary contributes to the image."
          : (m.separationInRadii >= 1
              ? "The angular separation reaches the Rayleigh criterion. "
              : "The pair lies below the Rayleigh criterion. ") +
            "The profile is linear. The image uses square-root intensity to reveal faint rings.",
      ],
      method:
        "An ideal lens spreads each point into an Airy pattern. Intensities add for independent stars. Milliarcseconds (mas) measure angle. System distance converts that angle into projected separation.",
      formula:
        "Intensity = [2 J₁(z)/z]², with z = πDθ/λ. The first dark ring occurs at z ≈ 3.8317. The image uses a sampled radial lookup and the section below uses direct quadrature.",
    },
  };
}
