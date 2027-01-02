"use strict";

(() => {
  const el = (id) => document.getElementById(id);
  const { models } = Lab;
  const entries = Object.values(models);
  const format = (number, digits = 1) =>
    number == null
      ? "—"
      : number.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits });
  const signed = (n) => (n > 0 ? "+" : "") + format(n);
  const state = {};
  let model,
    view,
    data,
    values,
    clock = 0,
    playing = false;
  const gold = "#ffbd70";
  const views = {
    ...(typeof scienceViews === "function" ? scienceViews(format) : {}),
    "orbit-transfer": {
      accent: "#66e5dc",
      plot: "Transfer trajectory",
      icon: '<circle cx="12" cy="12" r="5"/><ellipse cx="12" cy="12" rx="12" ry="4" transform="rotate(-38 12 12)"/>',
      legend: [["Transfer"], ["Circular orbits", "#97aabf"], ["Burns", gold]],
      metrics: (m) => [
        ["Total Δv", format(m.deltaV_m_s), "m/s"],
        ["Coast time", format(m.coast_s / 3600, 2), "h"],
        ["Propellant", format(m.propellant_kg), "kg"],
        ["Final mass", format(m.final_kg), "kg"],
      ],
      details: (m) => [
        ["Departure Δv", signed(m.departure_m_s) + " m/s along track"],
        ["Arrival Δv", signed(m.arrival_m_s) + " m/s along track"],
        ["First semi-major axis", format(m.semimajor_km) + " km"],
        ["First eccentricity", format(m.eccentricity, 4)],
        ["Total firing time", format(m.firing_s,2) + " s"],
        ["Required propellant", format(m.propellant_kg,4) + " kg"],
        ["Remaining margin", format(m.reserve_kg,4) + " kg"],
        ["Axial stress", format(m.stress_MPa,3) + " MPa"],
      ],
      read: row => [
        format(row.time_s/60,1) + " min",
        ["Altitude",format(row.altitude_km)+" km"],
        ["Speed",format(row.speed_km_s,3)+" km/s"],
        ["Out of plane",format(row.z_km,1)+" km"],
      ],
      status: (m,p) => {
        const warnings = [];
        if (!m.fuelFeasible) warnings.push("Insufficient fuel. Final mass falls below dry mass.");
        if (m.yieldUtilization>=1) warnings.push("Axial stress reaches or exceeds yield.");
        if (m.maxBurnFraction>0.05) warnings.push("Long firing time. Check the impulsive assumption.");
        if (p.body==="Earth" && Math.min(p.start,p.end)<150) warnings.push("Very low altitude. Atmospheric effects are omitted.");
        if (warnings.length) return [true,warnings.join(" ")];
        if (!m.burnCount) return [false,"Same orbit. No burn required."];
        const note = p.strategy==="high" ? "Plane rotation occurs at the intermediate apoapsis." :
          p.plane && m.burnCount===2 ? "Plane change split for minimum combined Δv." :
          p.plane ? "Pure rotation at the common node." : "Coplanar Hohmann transfer.";
        return [false,note+" Propellant uses "+format(100*m.propellant_kg/p.mass)+"% of wet mass."];
      },
      method: "The direct transfer searches for a low-cost split of the plane change between two impulses. Bi-elliptic mode uses two half-ellipses. The map unfolds inclined planes around the horizontal node line. Export CSV for inertial position and velocity. Both velocity limits at the middle burn share one time.",
      formula: "a = (r₁ + r₂)/2 · v² = μ(2/r − 1/a) · Δv² = (v₂ − v₁)² + 4v₁v₂ sin²(θ/2) · t = π√(a³/μ). Each burn multiplies mass by exp(−Δv/(g₀ Isp)). A firing longer than 5% of the local circular period flags a modelling concern.",
    },
    "cubesat-power": {
      accent: "#ffca76",
      plot: "Battery state of charge",
      icon: '<path d="M13 2 5 14h6l-1 8 9-12h-7z"/>',
      legend: [["Charge"], ["Eclipse", "#656fa0"], ["Reserve", "#ff958d"]],
      metrics: (m) => [
        ["Lowest charge", format(m.minimum_pct), "%"],
        ["End charge", format(m.final_pct), "%"],
        ["Eclipse / orbit", format(m.shadow_min), "min"],
        ["Unmet load", format(m.unmet_Wh, 2), "Wh"],
      ],
      details: (m) => [
        ["Minimum steady array", format(m.sustainableArray_W, 2) + " W"],
        ["Eclipse battery at full start", format(m.eclipseBattery_Wh, 2) + " Wh"],
        ["Unclipped balance / orbit", signed(m.energyBalance_Wh_per_orbit) + " Wh"],
        ["Curtailed generation", format(m.curtailed_Wh, 2) + " Wh"],
        ["Orbit duration", format(m.period_min) + " min"],
        ["Lowest reserve margin", signed(m.reserveMargin_Wh) + " Wh"],
      ],
      read: (r) => [
        format(r.time_min) + " min",
        ["Phase", r.mode],
        ["Charge", format(r.soc_pct) + "%"],
        ["Bus balance", signed(r.array_W - r.load_W) + " W"],
      ],
      status: (m, p) =>
        m.unmet_Wh > 1e-8
          ? [true, "The battery empties before the run ends. Increase generation or reduce demand."]
          : m.reserveMargin_Wh < -1e-8
            ? [
                true,
                "Charge falls below the reserve threshold. Review the initial charge, array and storage capacity.",
              ]
            : m.energyBalance_Wh_per_orbit < -1e-8
              ? [true, "This run stays above reserve, but the battery loses energy each orbit."]
              : [
                  false,
                  "Charge stays at or above the selected reserve. The array provides " +
                    format(Math.max(0, p.array - m.sustainableArray_W), 2) +
                    " W above the steady-cycle requirement.",
                ],
      method:
        "The Sun beta angle measures the Sun’s direction above the orbit plane. The shadow interval shrinks at high beta. The array first serves the load. Surplus power charges the battery up to capacity.",
      formula:
        "Steady array power = day load + night load × night duration / (day duration × efficiency²). Eclipse capacity assumes a full battery at shadow entry and includes the reserve.",
    },
    "pass-link": {
      accent: "#bcacff",
      plot: "Pass link margin",
      icon: '<path d="M4 6a9.9 9.9 0 0 0 14 14L4 6Zm8 6 6-6m-3-3a6 6 0 0 1 6 6M6 18l-3 4h10"/>',
      legend: [["Margin"], ["Usable contact", "#62d3c0"], ["0 dB", gold]],
      metrics: (m) => [
        ["Payload data", format(m.delivered_MB, 2), "MB"],
        ["Usable time", format(m.contact_s), "s"],
        ["Above mask", format(m.aboveMask_s), "s"],
        ["Peak margin", format(m.maximumMargin_dB), "dB"],
      ],
      details: (m) => [
        ["Horizon to horizon", format(m.horizon_s) + " s"],
        ["Closest approach", format(m.closest_km) + " km"],
        ["Margin at mask", m.edgeMargin_dB == null ? "No crossing" : signed(m.edgeMargin_dB) + " dB"],
        ["Peak link-limited rate", format(m.peakRate_kbps, 2) + " kb/s"],
      ],
      read: (r) => [
        format(r.time_s) + " s",
        ["Elevation", format(r.elevation_deg) + "°"],
        ["Range", format(r.range_km) + " km"],
        ["Margin", signed(r.margin_dB) + " dB"],
      ],
      status: (m, p) =>
        m.aboveMask_s === 0
          ? [
              true,
              "This pass never rises above the station mask. Reduce the mask or choose a higher pass.",
            ]
          : !m.contact_s
            ? [
                true,
                "The link has no usable interval. Try reducing the data rate or increasing the antenna gain.",
              ]
            : [
                false,
                format((100 * m.contact_s) / m.aboveMask_s, 0) +
                  "% of the time above the mask meets the required signal level. Payload volume accounts for " +
                  format(p.overhead, 1) +
                  "% protocol overhead.",
              ],
      method:
        "The ground track passes a fixed station at a specified peak elevation. Slant range and free-space path loss vary throughout the pass. The station mask is its lowest usable elevation.",
      formula:
        "C/N₀ = EIRP + G/T − path loss − other losses − 10 log₁₀(k). Subtract 10 log₁₀(bit rate) and the required Eb/N₀ to obtain the margin in dB. G/T is receiver gain divided by noise temperature.",
    },
    "rover-route": {
      accent: "#ffa583",
      plot: "Traverse map",
      icon: '<circle cx="5" cy="18" r="2.5"/><circle cx="12" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M5 15V9h12l3 6M9 9V4h5v2H9"/>',
      legend: [
        ["Path", "#fff6d8"],
        ["Travelled", "#6cebdc"],
        ["Keep-out", "#cd7961"],
      ],
      metrics: (m) => [
        ["Path length", m.feasible ? format(m.length_m) : "—", "m"],
        ["Ascent", m.feasible ? format(m.ascent_m) : "—", "m"],
        ["Peak slope", m.feasible ? format(m.maximumSlope_deg) : "—", "°"],
        ["Waypoints", m.waypoints, ""],
      ],
      details: (m) => [
        ["Direct ground distance", format(m.straightLine_m) + " m"],
        ["Weighted cost", m.feasible ? format(m.cost_m) + " m" : "—"],
        ["Grid spacing", "4 m"],
        ["Grid dimensions", "81 × 49"],
      ],
      read: (r) => [
        "Step " + r.step,
        ["Distance", format(r.distance_m) + " m"],
        ["Height", format(r.elevation_m) + " m"],
        ["Slope", signed(r.slope_deg) + "°"],
      ],
      status: (m, p, d) => [
        !m.feasible,
        (d.reason ? d.reason + ". " : "") +
          "Select a point on the map to move goal B. Shift-click to move start A.",
      ],
      method:
        "Each grid cell connects to up to eight neighbors. The rover cannot cross the hatched zones, cut across their corners, or drive on slopes that exceed the limit. Coordinates count from the top left.",
      formula:
        "Step cost = three-dimensional distance + penalty × positive climb. The A* search uses straight-line horizontal distance as its lower bound. Choose zero penalty to optimize distance alone.",
    },
  };
  const item = (tag, text) => {
    const child = document.createElement(tag);
    child.textContent = text;
    return child;
  };
  function stop() {
    playing = false;
    cancelAnimationFrame(clock);
    el("play").textContent = "▶︎";
    el("play").setAttribute("aria-label", "Play simulation");
  }
  function inspect() {
    if (!data) return;
    const i = Number(el("sample").value);
    Plots.render(el("plot"), model.id, data, values, i, view.accent);
    if (!data.rows.length) return;
    const [time, ...pairs] = view.read(data.rows[i]);
    el("counter").textContent = time;
    el("readout").replaceChildren(
      ...pairs.map(([label, value]) => {
        const span = item("span", label);
        span.append(item("strong", value));
        return span;
      }),
    );
  }
  function play() {
    if (playing) return stop();
    if (!data || data.rows.length < 2) return;
    const slider = el("sample");
    if (slider.value === slider.max) slider.value = 0;
    playing = true;
    el("play").textContent = "Ⅱ";
    el("play").setAttribute("aria-label", "Pause simulation");
    const start = performance.now(),
      initial = Number(slider.value),
      max = Number(slider.max);
    let last = -1;
    function tick(now) {
      if (!playing) return;
      let next = Math.min(max, initial + Math.floor((max * (now - start)) / 12000));
      if (model.id === "orbit-transfer" && data.arcs.length === 2) {
        const elapsed = data.rows[initial].time_s + data.metrics.coast_s * (now-start)/12000;
        const at = data.rows.findIndex(r => r.time_s >= elapsed);
        next = at < 0 ? max : at;
      }
      if (next !== last) {
        slider.value = next;
        inspect();
        last = next;
      }
      if (next === max) return stop();
      clock = requestAnimationFrame(tick);
    }
    clock = requestAnimationFrame(tick);
  }
  // Keep one comparison per project. It survives tab switches within this session.
  const baselines = new Map();
  function compare() {
    const ref = baselines.get(model.id);
    el("comparison").hidden = el("clear").hidden = !ref;
    el("pin").textContent = ref ? "Replace baseline" : "Compare with this case";
    if (!ref) return;
    const title = item("h2", "Baseline · " + ref.title);
    const lines = item("div", "");
    lines.className = "reference";
    const current = view.metrics(data.metrics);
    ref.metrics.forEach(([key, value, unit], i) => {
      const line = item("div", "");
      line.append(
        item("span", key),
        item("strong", value + " " + unit),
        item("span", "Now " + current[i][1] + " " + unit),
      );
      lines.append(line);
    });
    const diff = model.fields
      .filter((f) => values[f.key] !== ref.inputs[f.key])
      .map((f) => {
        const val = (x) => (f.options ? f.options[x] : x + " " + f.unit);
        return f.label + " " + val(ref.inputs[f.key]) + " → " + val(values[f.key]);
      });
    el("comparison").replaceChildren(
      title,
      lines,
      item("p", diff.join(" · ") || "Choose another scenario or edit an input to compare the two cases."),
    );
  }
  if (el("pin")) {
    el("pin").onclick = () => {
      if (!data) return;
      baselines.set(model.id, {
        inputs: { ...values },
        title: el("preset").value || "Custom case",
        metrics: view.metrics(data.metrics),
      });
      compare();
    };
    el("clear").onclick = () => {
      baselines.delete(model.id);
      if (data) compare();
    };
  }
  const engineering = item("section", "");
  engineering.className = "panel engineering";
  el("status").after(engineering);
  const study = item("details", "");
  study.className = "panel breakdown study";
  el("detail").parentNode.before(study);

  function table(headers, rows) {
    const scroll = item("div", "");
    scroll.className = "table-scroll";
    const t = item("table", "");
    for (const [i, values] of [headers, ...rows].entries()) {
      const row = t.insertRow();
      for (const value of values) {
        const cell = item(i ? "td" : "th", "");
        if (value instanceof Node) cell.append(value);
        else cell.textContent = value;
        row.append(cell);
      }
    }
    scroll.append(t);
    return scroll;
  }
  function action(label, fn) {
    const button = item("button", label);
    button.type = "button";
    button.onclick = fn;
    return button;
  }
  function section(label) {
    const h = item("div", "");
    h.className = "row";
    h.append(item("h2", label));
    return h;
  }

  function showTransfer() {
    const {metrics:m, burns, fluid} = data;
    const heading = section("Transfer comparison");
    const options = [["direct","Direct",m.direct_m_s,m.direct_s],["high","Bi-elliptic",m.high_m_s,m.high_s]];
    const compare = item("div", "");
    compare.className = "strategies";
    for (const [key,name,cost,time] of options) {
      const button = action("", () => {
        el("field-strategy").value = key;
        custom();
      });
      button.setAttribute("aria-pressed", String(values.strategy === key));
      button.disabled = cost == null;
      button.append(item("span",name),item("strong",cost == null ? "Raise intermediate altitude" :
        format(cost) + " m/s"),item("span", cost == null ? "Above both endpoints" : format(time/3600,2) + " h coast"));
      compare.append(button);
    }
    const title = section("Burn schedule");
    if (burns.length) title.append(action("Burn CSV", () =>
      download("-burns.csv", Lab.csv(burns), "text/csv")));
    engineering.replaceChildren(heading,compare,title);
    if (burns.length) {
      engineering.append(table(["Event","Time (min)","Turn (°)","Δv (m/s)","Fuel (kg)","Firing (s)"],
        burns.map(b => [action("Burn "+b.burn, () => {
          stop();
          el("sample").value = b.burn === 1 ? 0 : b.burn === 2 && data.arcs.length === 2 ? data.rows.length/2 - 1 : data.rows.length-1;
          inspect();
          el("plot").scrollIntoView({block:"nearest"});
        }),format(b.time_s/60,2),format(b.turn_deg,3),format(b.dv_m_s,2),
        format(b.fuel_kg,4),format(b.duration_s,2)])));
      engineering.append(item("p","Select a burn to inspect its location. Firing times assume constant thrust. The trajectory treats each burn as instantaneous."));
    } else engineering.append(item("p","No burns required."));
    const hardware = item("details","");
    hardware.open = true;
    hardware.append(item("summary","Structure and feed line"));
    const info = item("div","");
    info.className = "checks";
    for (const [name,value,warn] of [
      ["Dry mass margin",format(m.reserve_kg,3)+" kg",!m.fuelFeasible],
      ["Axial stress",format(m.stress_MPa,2)+" MPa",m.yieldUtilization>=1],
      ["Yield utilisation",format(100*m.yieldUtilization,1)+"%",m.yieldUtilization>=1],
      ["Elastic extension",m.yieldUtilization>=1 ? "Beyond yield" : format(m.extension_mm,5)+" mm",m.yieldUtilization>=1],
      ["Mass flow",format(m.massFlow_kg_s,5)+" kg/s"],
      ["Reynolds number",format(m.reynolds,0),!fluid.applicable],
      ["Pressure drop",fluid.applicable ? format(fluid.drop_Pa,3)+" Pa" : "Outside model",!fluid.applicable],
      ["Longest relative burn",format(100*m.maxBurnFraction,2)+"% of period",m.maxBurnFraction>0.05],
    ]) {
      const cell = item("div",name);
      if (warn) cell.className = "flag";
      cell.append(item("strong",value));
      info.append(cell);
    }
    hardware.append(info,item("p","Axial tension only. Adjust Young’s modulus and yield stress for your material. The tube carries a single illustrative fluid at the engine mass flow."));
    if (fluid.applicable && burns.length) {
      hardware.append(item("p","48 annular finite volumes · Fully developed laminar flow. Analytical pressure drop "+
        format(fluid.exact_Pa,3)+" Pa. Relative difference "+format(100*Math.abs(fluid.drop_Pa/fluid.exact_Pa-1),4)+"%."),
        action("Velocity profile CSV",()=>download("-flow.csv",Lab.csv(fluid.profile),"text/csv")));
    } else if (!fluid.applicable) hardware.append(item("p","Re ≥ 2,300. This laminar model cannot predict the pressure drop."));
    engineering.append(hardware);
  }

  const studies = {
    "orbit-transfer": ["plane","deltaV_m_s",0,60],
    "cubesat-power": ["array","minimum_pct",5,25],
    "pass-link": ["rate","delivered_MB",1000,10000],
    "rover-route": ["grade","length_m",5,25],
    "formation-flight": ["drift","closest_m",-30,30],
    "wheel-slew": ["torque","ready_s",1,10],
    "thermal-orbit": ["emissivity","swing_K",0.2,0.95],
    "lagrange-map": ["mu","inner_km",0.001,0.05],
    "transit-photometry": ["ratio","depth_ppm",1,15],
    "telescope-optics": ["diameter","rayleigh_mas",0.5,5],
  };
  function setupStudy() {
    const [key,result,min,max] = studies[model.id];
    const fields = model.fields.filter(f=>!f.options);
    const metricLabel = key => {
      const [name,...suffix] = key.split("_");
      const units = {m_s:"m/s",kg_s:"kg/s",deg_s:"°/s",pct:"%",C:"°C",deg:"°",Wh_per_orbit:"Wh/orbit"};
      const unit = suffix.join("_");
      const title = name.replace("deltaV","Δv").replace(/([a-z])([A-Z])/g,"$1 $2");
      return title.charAt(0).toUpperCase()+title.slice(1)+(unit ? " ("+(units[unit] || unit)+")" : "");
    };
    const controls = item("div","");
    controls.className = "study-controls";
    function control(name,tag) {
      const label = item("label", name);
      const input = item(tag,"");
      if (tag === "input") { input.type = "number"; input.step = "any"; }
      label.append(input);
      controls.append(label);
      return input;
    }
    const axis = control("Vary input","select"), output = control("Measure","select");
    const start = control("From","input"), end = control("To","input");
    for (const f of fields) axis.add(new Option(f.label+" ("+f.unit+")",f.key));
    axis.value=key;
    for (const [k,v] of Object.entries(data.metrics))
      if (typeof v === "number" || v === null) output.add(new Option(metricLabel(k),k));
    if (Array.from(output.options).some(o=>o.value===result)) output.value=result;
    const panel = item("div","");
    panel.setAttribute("aria-live","polite");
    function limits(initial) {
      const f = fields.find(f=>f.key===axis.value);
      const center = values[f.key], span = Math.max(1,Math.abs(center)*0.5);
      start.value = Math.max(f.min,initial ? min : center-span);
      end.value = Math.min(f.max,initial ? max : center+span);
      panel.replaceChildren();
    }
    limits(true);
    axis.onchange = () => limits(false);
    output.onchange = start.oninput = end.oninput = () => panel.replaceChildren();
    function run() {
      const f = fields.find(f=>f.key===axis.value);
      const lo = start.valueAsNumber, hi = end.valueAsNumber;
      if (!(lo>=f.min && hi<=f.max && lo<hi) || (f.step===1 && !(Number.isInteger(lo)&&Number.isInteger(hi)))) {
        panel.replaceChildren(item("p","Use increasing "+(f.step===1?"integer ":"")+"values from "+f.min+" to "+f.max+" "+f.unit+"."));
        return;
      }
      const samples = [], metric = output.value;
      for (let i=0;i<=20;i++) {
        const x = i===20 ? hi : lo+(hi-lo)*i/20;
        const value = f.step===1 ? Math.round(x) : x;
        if (samples.at(-1)?.input===value) continue;
        try {
          const d = model.solve({...values,[f.key]:value}), m = d.metrics;
          const valid = m.feasible !== false && Number.isFinite(m[metric]);
          samples.push({input:value, result:valid ? m[metric] : null,
            status:!valid ? "Unavailable" : m.fuelFeasible===false ? "Dry mass deficit" : "Computed"});
        } catch (e) {
          if (!(e instanceof RangeError)) throw e;
          samples.push({input:value,result:null,status:"Invalid combination"});
        }
      }
      const valid = samples.filter(s=>s.result!=null);
      const fmt = x=>x==null ? "—" : Number(x.toPrecision(6)).toString();
      const head = section(valid.length+" of "+samples.length+" results");
      head.append(action("Sweep CSV",()=>download("-sweep.csv",Lab.csv(samples.map(s=>({
        [f.key]:s.input,[metric]:s.result,status:s.status}))),"text/csv")));
      panel.replaceChildren(head);
      const low = Math.min(...valid.map(s=>s.result)), high = Math.max(...valid.map(s=>s.result));
      if (valid.length) panel.append(item("p","Range "+fmt(low)+" to "+fmt(high)+". Bar lengths are scaled to this range. Select an input to apply it."));
      panel.append(table([f.label+" ("+f.unit+")",metricLabel(metric),"Relative value","Status"],samples.map(s=>{
        const bar = item("div","");
        bar.className="study-bar";
        if (s.result!=null) bar.style.width=(high===low ? 100 : (s.result-low)/(high-low)*100)+"%";
        const choose = action(fmt(s.input),()=>{
          el("field-"+f.key).value=s.input;
          custom();
          el("title").scrollIntoView({block:"start"});
        });
        choose.disabled = s.status==="Invalid combination";
        return [choose,fmt(s.result),bar,s.status];
      })));
    }
    controls.append(action("Run sweep",run));
    study.replaceChildren(item("summary","Parameter sweep"),item("p","Change one input across up to 21 values. All other inputs stay at the current case."),controls,panel);
  }


  function update() {
    engineering.hidden = study.hidden = true;
    stop();
    if (el("pin")) el("pin").disabled = true;
    el("message").hidden = true;
    const input = {};
    for (const f of model.fields) {
      const field = el("field-" + f.key);
      if (!field.validity.valid && field.closest("details")) field.closest("details").open = true;
      input[f.key] = f.options ? field.value : field.valueAsNumber;
      field.setAttribute("aria-invalid", String(!field.validity.valid));
    }
    try {
      data = model.solve(input);
    } catch (error) {
      data = null;
      el("error").textContent = error.message;
      el("error").hidden = false;
      el("save").disabled = el("csv").disabled = true;
      el("output").hidden = el("detail").parentNode.hidden = true;
      return;
    }
    values = input;
    engineering.hidden = model.id !== "orbit-transfer";
    if (!engineering.hidden) showTransfer();
    study.hidden = false;
    setupStudy();
    state[model.id].input = input;
    el("output").hidden = el("detail").parentNode.hidden = el("save").disabled = false;
    el("error").hidden = true;
    if (el("pin")) {
      el("pin").disabled = false;
      compare();
    }
    const m = data.metrics;
    el("metrics").replaceChildren(
      ...view.metrics(m).map(([name, value, unit]) => {
        const block = item("div", "");
        block.className = "metric";
        const v = item("div", value);
        v.append(item("small", unit));
        block.append(item("span", name), v);
        return block;
      }),
    );
    el("detail").replaceChildren(
      ...view.details(m).map(([name, value]) => {
        const cell = item("div", "");
        cell.append(item("dt", name), item("dd", value));
        return cell;
      }),
    );
    const [warn, info] = view.status(m, input, data);
    el("status").textContent = info;
    el("status").classList.toggle("warn", warn);
    el("csv").disabled = !data.rows.length;
    el("sample").max = Math.max(0, data.rows.length - 1);
    el("sample").value =
      data.initial ?? Math.round((data.rows.length - 1) * (model.id === "pass-link" ? 0.5 : 0.36));
    el("sample").disabled = el("play").disabled = data.rows.length < 2;
    el("sample").closest(".scrub").hidden = !data.rows.length;
    inspect();
  }
  function display(id) {
    model = models[id];
    view = views[id];
    stop();
    const saved = (state[id] ??= {
      preset: Object.keys(model.presets)[0],
      input: Object.values(model.presets)[0],
    });
    document.title = model.title + " · Space Engineering Lab";
    document.documentElement.style.setProperty("--accent", view.accent);
    el("title").textContent = model.title;
    el("intro").textContent = model.intro;
    for (const link of el("tabs").children) {
      if (link.hash === "#" + id) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    el("stage").classList.toggle("map", id === "rover-route");
    el("plot").style.cursor = ["orbit-transfer", "formation-flight", "lagrange-map"].includes(id)
      ? "default"
      : "crosshair";
    el("plotname").textContent = view.plot;
    el("plot").setAttribute(
      "aria-label",
      view.plot + ". Use the slider below to inspect individual samples.",
    );
    el("legend").replaceChildren(
      ...view.legend.map(([name, color]) => {
        const span = item("span", name),
          swatch = item("i", "");
        swatch.style.background = color || view.accent;
        span.prepend(swatch);
        return span;
      }),
    );
    el("preset").replaceChildren(
      ...Object.keys(model.presets).map((name) => new Option(name, name)),
      new Option("Custom case", ""),
    );
    el("preset").lastChild.disabled = true;
    el("preset").value = saved.preset;
    el("inputs").replaceChildren(
      ...model.fields.map((f) => {
        const label = item("label", f.label);
        label.className = "field";
        const wrap = item("span", "");
        const field = document.createElement(f.options ? "select" : "input");
        field.id = "field-" + f.key;
        if (f.options)
          for (const [key, title] of Object.entries(f.options)) field.add(new Option(title, key));
        else {
          Object.assign(field, { type: "number", required: true, min: f.min, max: f.max, step: f.step });
          field.style.paddingRight = f.unit.length * 7 + 12 + "px";
          const unit = item("small", f.unit);
          unit.className = "unit";
          wrap.append(unit);
        }
        field.value = saved.input[f.key] ?? model.defaults?.[f.key];
        wrap.prepend(field);
        label.append(wrap);
        return label;
      }),
    );
    if (id === "orbit-transfer") {
      for (const [title, keys] of [
        ["Structure and material", ["area","length","modulus","yieldMPa"]],
        ["Feed line", ["diameter","pipe","viscosity","density"]],
      ]) {
        const group = item("details","");
        group.className="input-group";
        group.append(item("summary",title));
        for (const k of keys) group.append(el("field-"+k).closest("label"));
        el("inputs").append(group);
      }
    }
    el("subject").textContent = model.title;
    el("explanation").replaceChildren(
      item("p", view.method),
      item("p", view.formula),
      item("p", model.note),
      item(
        "p",
        "Use Save case to keep your inputs as JSON. Open case restores them. Export CSV saves the computed samples.",
      ),
    );
    update();
  }
  function loadPreset(name) {
    state[model.id] = { input: model.presets[name], preset: name };
    display(model.id);
  }
  function custom() {
    state[model.id].preset = "";
    el("preset").value = "";
    update();
  }
  function download(name, text, type) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type }));
    link.download = model.id + name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  }
  function openProject() {
    const hash = location.hash.slice(1);
    display(Object.hasOwn(models, hash) ? hash : entries[0].id);
  }
  for (const m of entries) {
    const link = item("a", m.title);
    link.href = "#" + m.id;
    // Icons are constant SVG paths from this file. No uploaded text enters the markup.
    link.insertAdjacentHTML(
      "afterbegin",
      '<svg aria-hidden="true" viewBox="0 0 24 24">' + views[m.id].icon + "</svg>",
    );
    el("tabs").append(link);
  }
  if (entries.length === 1) el("tabs").hidden = true;
  el("inputs").onsubmit = (e) => e.preventDefault();
  el("inputs").oninput = custom;
  el("reset").onclick = () => loadPreset(Object.keys(model.presets)[0]);
  el("preset").onchange = (e) => loadPreset(e.target.value);
  el("play").onclick = play;
  el("sample").oninput = () => {
    stop();
    inspect();
  };
  el("save").onclick = () =>
    download(
      ".json",
      JSON.stringify({ version: 1, project: model.id, inputs: values }, null, 2) + "\n",
      "application/json",
    );
  el("csv").onclick = () => download(".csv", Lab.csv(data.rows), "text/csv;charset=utf-8");
  el("load").onclick = () => el("upload").click();
  el("upload").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 65536) throw Error("Choose a case file smaller than 64 KB.");
      const parsed = JSON.parse(await file.text());
      if (
        parsed?.version !== 1 ||
        typeof parsed.project !== "string" ||
        !Object.hasOwn(models, parsed.project)
      )
        throw Error("Choose a version 1 case for an available project.");
      models[parsed.project].validate(parsed.inputs);
      state[parsed.project] = { input: parsed.inputs, preset: "" };
      if (location.hash === "#" + parsed.project) display(parsed.project);
      else location.hash = parsed.project;
    } catch (error) {
      el("message").hidden = false;
      el("message").textContent = "Cannot open case. " + error.message;
    } finally {
      e.target.value = "";
    }
  };
  el("plot").onclick = (e) => {
    if (!data) return;
    const w = el("plot").clientWidth,
      h = el("plot").clientHeight;
    if (model.id === "rover-route") {
      const key = e.shiftKey ? "s" : "g";
      el("field-" + key + "x").value = Lab.clamp(
        Math.floor((e.offsetX / w) * data.grid.width),
        0,
        data.grid.width - 1,
      );
      el("field-" + key + "y").value = Lab.clamp(
        Math.floor((e.offsetY / h) * data.grid.height),
        0,
        data.grid.height - 1,
      );
      custom();
    } else if (
      ["transit-photometry", "telescope-optics", "thermal-orbit", "wheel-slew"].includes(model.id)
    ) {
      stop();
      const start = {
        "transit-photometry": 67,
        "telescope-optics": 55,
        "thermal-orbit": 62,
        "wheel-slew": w > 550 ? w * 0.44 : 53,
      }[model.id];
      const f = Lab.clamp((e.offsetX - start) / (w - start - 18), 0, 1);
      const key = {
        "transit-photometry": "time_h",
        "telescope-optics": "angle_mas",
        "thermal-orbit": "time_min",
        "wheel-slew": "time_s",
      }[model.id];
      const arr = data.rows,
        target = arr[0][key] * (1 - f) + arr.at(-1)[key] * f;
      el("sample").value = arr.reduce(
        (best, row, j) => (Math.abs(row[key] - target) < Math.abs(arr[best][key] - target) ? j : best),
        0,
      );
      inspect();
    } else if (model.id === "cubesat-power" || model.id === "pass-link") {
      stop();
      const f = Lab.clamp((e.offsetX - 50) / (w - 72), 0, 1);
      const last = data.rows.at(-1);
      const key = model.id === "pass-link" ? "time_s" : "time_min";
      const t = data.rows[0][key] * (1 - f) + last[key] * f;
      const i = data.rows.findIndex((r) => r[key] >= t);
      el("sample").value = i > 0 && t - data.rows[i - 1][key] < data.rows[i][key] - t ? i - 1 : i;
      inspect();
    }
  };
  el("method").onclick = () => el("notes").showModal();
  el("close").onclick = () => el("notes").close();
  window.addEventListener("hashchange", openProject);
  new ResizeObserver(inspect).observe(el("stage"));
  openProject();
})();
