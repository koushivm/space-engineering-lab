"use strict";

// The same file runs in Node for verification and in the offline browser.
const CubeMission = (() => {
  const defaults = {"altitude_km":550,"inclination_deg":51.6,"releaseA_s":1800,"releaseB_s":5400,"separation_m_s":0.1,"mother_Wh":42,"child_Wh":12,"mother_pct":75,"child_pct":40,"mother_W":24,"child_W":6,"bus_W":9,"standby_W":0.8,"active_W":3,"port_W":3,"deploy_Wh":0.12,"efficiency":0.93,"reserve_pct":20};
  const header = "time_s,mother_pct,A_pct,B_pct,sunM,sunA,sunB,portA_W,portB_W,panelA,panelB,unmet_Wh,curtailed_Wh,transfer_Wh,A_range_m,B_range_m";
  const rad = Math.PI/180, R = 6378.137, dt = 10, N = 1080;
  function state(p,j,t) {
    const r = R+p.altitude_km, n = Math.sqrt(398600.4418/r**3);
    const rel = [0,p.releaseA_s,p.releaseB_s][j], q = n*Math.max(0,t-rel);
    const dv = [0,1,-1][j]*p.separation_m_s/1000;
    const x = r+2*dv*(1-Math.cos(q))/n, y = dv*(4*Math.sin(q)-3*q)/n;
    const v = x*Math.sin(n*t)+y*Math.cos(n*t), i = p.inclination_deg*rad;
    return [x*Math.cos(n*t)-y*Math.sin(n*t),v*Math.cos(i),v*Math.sin(i),1000*Math.hypot(x-r,y)];
  }
  function lit(p,j,t) {
    const [x,y,z] = state(p,j,t), a = rad*281.5, d = rad*(-23);
    const dot = (x*Math.cos(a)+y*Math.sin(a))*Math.cos(d)+z*Math.sin(d);
    return +(dot>=0 || x*x+y*y+z*z-dot*dot>=R*R);
  }
  function simulate(p, light=null) {
    if (Object.keys(p).length!==Object.keys(defaults).length || Object.keys(defaults).some(k=>
        !Number.isFinite(p[k]) || p[k]<0 || p[k]>1e6)) throw Error("Use finite, nonnegative mission inputs.");
    const eta = p.efficiency, h = dt/3600, rel = [0,p.releaseA_s,p.releaseB_s];
    if (rel[1]<=0 || rel[1]>=rel[2] || rel[2]>=10800 || rel.some(v=>v%10))
      throw Error("Set A before B, on 10 s boundaries inside the mission.");
    if (!(p.altitude_km>=160 && p.altitude_km<=2000 && p.inclination_deg<=180 && p.separation_m_s<=0.5))
      throw Error("Use 160–2,000 km altitude, 0–180° inclination and 0–0.5 m/s separation speed.");
    if (eta<=0 || eta>1 || Math.min(p.mother_Wh,p.child_Wh)<=0 || Math.max(p.mother_pct,p.child_pct,p.reserve_pct)>100)
      throw Error("Check capacity, efficiency and charge percentages.");
    if (light!==null && (!Array.isArray(light) || light.length!==N || light.some(r=>
        !Array.isArray(r) || r.length!==3 || r.some(v=>v!==0 && v!==1)))) throw Error("Expected 1,080 lighting triples.");
    const cap = [p.mother_Wh,p.child_Wh,p.child_Wh];
    const energy = cap.map((c,j)=>c*(j?p.child_pct:p.mother_pct)/100), opened = [1,0,0];
    let missed=0, wasted=0, transferred=0;
    const rows=[];
    for (let k=0; k<=N; k++) {
      const t = k*dt, interval = Math.min(k,N-1);
      for (const j of [1,2]) if (t===rel[j] && energy[j]>=p.deploy_Wh) {
        energy[j]-=p.deploy_Wh;
        opened[j]=1;
      }
      const flags = light ? light[interval] : [0,1,2].map(j=>lit(p,j,interval*dt+5));
      const sun = flags.map((s,j)=>s*opened[j]*(j?p.child_W:p.mother_W));
      const load = [p.bus_W,...[1,2].map(j=>t<rel[j]?p.standby_W:p.active_W)];
      const available = Math.max(0,sun[0]-load[0]+energy[0]*eta/h);
      const want = [1,2].map(j=>t<rel[j]?Math.min(p.port_W,load[j]+(cap[j]-energy[j])/(eta*h)):0);
      const scale = Math.min(1,available/Math.max(want[0]+want[1],Number.EPSILON));
      const [a,b] = want.map(w=>Math.max(0,w*scale));
      rows.push([t,...energy.map((e,j)=>100*e/cap[j]),...flags,a,b,opened[1],opened[2],
        missed,wasted,transferred,state(p,1,t)[3],state(p,2,t)[3]]);
      if (k===N) break;
      transferred+=(a+b)*h;
      for (const j of [0,1,2]) {
        const net=(sun[j]+[-a-b,a,b][j]-load[j])*h;
        if (net>=0) {
          const accepted=Math.min(net,(cap[j]-energy[j])/eta);
          wasted+=net-accepted;
          energy[j]=Math.min(cap[j],energy[j]+eta*accepted);
        } else {
          const delivered=Math.min(-net,energy[j]*eta);
          missed+=-net-delivered;
          energy[j]=Math.max(0,energy[j]-delivered/eta);
        }
      }
    }
    return rows;
  }
  return {defaults,state,simulate,header,R};
})();
if (typeof module==="object") module.exports=CubeMission;


if (typeof document !== "undefined") (() => {
  const {simulate,defaults,state,header,R}=CubeMission;
  const single = !!document.getElementById("mission-root");
  const host = document.getElementById("mission-root") || document.createElement("div");
  const root = host.attachShadow({mode:"open"});
  const $ = id => root.getElementById(id);
  const names = ["MotherSat","ChildSat A","ChildSat B"], colors = ["#70e9da","#ffc574","#baa6ff"];
  const labels = ["Altitude · km","Inclination · °","Release A · s","Release B · s","Separation · m/s",
    "Mother · Wh","Each child · Wh","Mother start · %","Child start · %","Mother solar · W","Child solar · W",
    "Mother load · W","Docked load · W","Free load · W","Each port · W","Deployment · Wh","Efficiency · 0–1","Reserve · %"];
  root.innerHTML=`
  <style>
    :host{display:block;background:#09121d;color:#eaf2f9;font:14px/1.4 'Segoe UI',sans-serif;color-scheme:dark}
    *{box-sizing:border-box} [hidden]{display:none!important}
    .shell{max-width:1440px;margin:auto;padding:clamp(12px,2.3vw,36px)}
    header,.row,.toolbar,.clock{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    header,.row{justify-content:space-between}
    .over,h3{font:600 11px/1.5 Consolas,monospace;letter-spacing:1.6px;color:#70e9da;margin:0;text-transform:uppercase}
    h1{font-weight:570;letter-spacing:-1px;font-size:clamp(23px,3vw,34px);margin:4px 0}
    h2{font-size:16px;font-weight:600;margin:0} p,small,label{color:#afc1d4}p{margin:7px 0} small{font-size:12px}
    button,input{font:inherit;border:1px solid #324759;border-radius:6px;color:inherit;padding:8px 12px;background:#182739;min-width:0}
    button{cursor:pointer} button:hover{border-color:#70e9da} button:disabled{opacity:.4;cursor:default}
    .accent{color:#062325;background:#70e9da;font-weight:600;border-color:#70e9da}
    .grid{display:grid;grid-template-columns:minmax(245px,285px) minmax(0,1fr);gap:16px;margin-top:22px;align-items:start}
    .panel{border:1px solid #233849;border-radius:12px;background:#101e2d;overflow:hidden}
    .pad{padding:16px} .inputs{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .inputs label{font-size:12px;min-width:0}input[type=number]{margin-top:4px;width:100%;background:#0a1521;font:14px Consolas,monospace;padding:8px}
    details{margin-top:14px}summary{cursor:pointer;font-weight:600;padding:5px 0 12px}
    .tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px}
    .tile{padding:14px;min-width:0}.tile b{display:block;font:600 clamp(18px,2.3vw,28px) Consolas,monospace;margin:6px 0}
    .meter{height:4px;background:#23364b;margin:10px 0 6px;border-radius:3px}.meter div{height:100%;border-radius:3px}
    .views{display:grid;grid-template-columns:1.1fr 1fr;align-items:center;background:#08131f}
    canvas{width:100%;min-width:0;display:block;height:296px;touch-action:none} #orbit{cursor:grab}#trace{cursor:crosshair}
    .clock{padding:14px 16px;background:#132336}#time{accent-color:#70e9da;flex:1;min-width:90px;padding:0}
    output{font:600 16px Consolas,monospace} .message{color:#ffc574;margin-top:10px}
    .report{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:16px 0 4px}
    .report b{display:block;color:#edf8ff;font:600 16px Consolas,monospace;margin-top:4px}
    .dot{color:#ffc574}#source{color:#9bb5c9} .meta{color:#b7c5d8;font-size:12px}
    @media(max-width:1080px){.views{grid-template-columns:1fr}canvas{height:260px}#trace{height:210px}}
    @media(max-width:760px){.grid{grid-template-columns:1fr}aside{grid-row:2}.report{grid-template-columns:1fr 1fr}.tile{padding:8px}.tiles{gap:5px}.tile small{font-size:11px}.clock{padding:10px} .toolbar{gap:5px}button{padding:8px;font-size:13px}}
  </style>
  <div class="shell">
   <header><div><div class="over">Space Engineering Lab &nbsp; / &nbsp; 02</div><h1>CubeSat power &amp; deployment</h1>
   <div class="meta">01 Jan 2026 &nbsp; · &nbsp; 00:00–03:00 UTC &nbsp; · &nbsp; 10 s samples</div></div>
   <div class="toolbar"><button id="back">Back to lab</button><button id="mission-load">Open JSON</button>
   <input hidden type="file" accept=".json" id="file"><button id="mission-save">Save case</button><button id="mission-csv" class="accent">Export CSV</button></div></header>
   <div id="mission-error" role="alert" class="message"></div>
   <div class="grid">
   <aside class="panel pad"><div class="row"><h2>Mission inputs</h2><button id="mission-reset">Reset</button></div>
   <p>4U carrier · Two 2U satellites</p><div class="inputs" id="geo"></div>
   <details open><summary>Energy storage and arrays</summary><div class="inputs" id="power"></div></details>
   <details><summary>Loads and charging</summary><div class="inputs" id="loads"></div></details>
   <p id="source"></p><button hidden id="unlock">Switch to analytical lighting</button>
   </aside>
   <main><div class="tiles" id="tiles"></div>
   <section class="panel"><div class="row pad"><h2>Orbit and battery timeline</h2><span class="dot" id="phase"></span></div>
   <div class="views"><canvas id="orbit" aria-label="Orbit, drag to rotate"></canvas><canvas id="trace" aria-label="State of charge versus elapsed time. Select a time to inspect it."></canvas></div>
   <div class="clock"><button class="accent" id="mission-play">Play</button><output id="utc"></output><input id="time" type="range" min="0" max="1080" value="360" aria-label="Mission time">
   <select id="speed" aria-label="Playback speed"><option>30</option><option selected>120</option><option>360</option></select>×</div></section>
   <section class="panel pad" style="margin-top:12px">
   <div class="row"><h2>Deployment events</h2><div class="toolbar"><button id="a"></button><button id="b"></button></div></div>
   <p id="ranges"></p><p id="ports"></p>
   <div class="report" id="report"></div><p class="message" id="risk"></p></section>
   <details><summary>Model and data sources</summary>
   <p>Drag the orbit to rotate. Select a point on the charge plot to seek. Shading marks MotherSat eclipse. The orbit is shown to scale, so the three vehicles share a marker at this zoom. Ranges use linear Hill–Clohessy–Wiltshire motion.</p>
   <p>Port power comes from the carrier bus. Each child uses stored energy to open its own panels once at release. Reserve is a warning only. A replay supplies fixed illumination from Python or STK. The original orbit and release times remain locked until you switch lighting models.</p>
   <p>Educational simulation. No collision detection, attitude control, cell temperature, degradation or partial shadow power model.</p></details>
   </main></div></div>`;
  const keys=Object.keys(defaults);
  keys.forEach((key,i)=>{
    const label=document.createElement("label"), input=document.createElement("input");
    label.textContent=labels[i];input.id=key;input.type="number";input.step=i===2||i===3?10:"any";
    input.oninput=run;label.append(input);$(i<5?"geo":i<11?"power":"loads").append(label);
  });
  $("tiles").innerHTML=names.map((n,j)=>'<div class="panel tile"><strong style="color:'+colors[j]+'">'+n+'</strong><b id="soc'+j+'"></b><small id="status'+j+'"></small><div class="meter"><div id="bar'+j+'" style="background:'+colors[j]+'"></div></div><small id="min'+j+'"></small></div>').join("");
  let p,rows,external=null,lightingSource="",yaw=-0.6,pitch=0.22,frame=0;
  const clock=t=>[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(v=>String(v).padStart(2,"0")).join(":");
  function apply(values,light=null,source="") {
    simulate(values,light);
    external=light;lightingSource=source;
    keys.forEach((key,i)=>{$(key).value=values[key];$(key).disabled=!!light && i<5;});
    $("unlock").hidden=!light;
    run();
  }
  function run() {
    stop();
    try {
      p=Object.fromEntries(keys.map(k=>[k,$(k).valueAsNumber]));
      rows=simulate(p,external);
      $("mission-error").textContent="";
      $("unlock").disabled=$("mission-save").disabled=$("mission-csv").disabled=false;
      root.querySelector("main").hidden=false;
    } catch(e) {
      rows=null;$("unlock").disabled=true;$("mission-error").textContent=e.message;$("mission-save").disabled=$("mission-csv").disabled=true;
      root.querySelector("main").hidden=true;return;
    }
    $("source").textContent=external?"Replay · "+lightingSource:"Analytical · Fixed Sun, cylindrical shadow";
    $("a").textContent="A · "+clock(p.releaseA_s);$("b").textContent="B · "+clock(p.releaseB_s);
    const last=rows.at(-1),warnings=[];
    names.forEach((name,j)=>{
      const low=Math.min(...rows.map(r=>r[j+1]));
      $("min"+j).textContent="Min "+low.toFixed(1)+"%";
      if(low<p.reserve_pct)warnings.push(name+" below reserve.");
      if(j && !last[8+j])warnings.push(name+" panel failed to open.");
    });
    if(last[11]>1e-8)warnings.push("Bus demand exceeds available energy.");
    $("risk").textContent=warnings.join(" ");
    $("report").innerHTML=[["Transferred",last[13]],["Unmet load",last[11]],["Curtailed",last[12]],["Eclipse (min)",rows.slice(0,-1).filter(r=>!r[4]).length/6]]
      .map(([k,v],i)=>"<small>"+k+"<b>"+v.toFixed(2)+(i<3?" Wh":"")+"</b></small>").join("");
    draw();
  }
  function canvas(id) {
    const c=$(id),w=c.clientWidth,h=c.clientHeight,d=Math.min(2,window.devicePixelRatio||1);
    if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=w*d;c.height=h*d;}
    const g=c.getContext("2d");g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
    g.font="11px Consolas,monospace";
    return [g,w,h];
  }
  function path(g,pts,color,lw=1) {
    g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.strokeStyle=color;g.lineWidth=lw;g.stroke();
  }
  function disk(g,x,y,r,color) {
    g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
  }
  function scene(r) {
    const [g,w,h]=canvas("orbit"), cx=w/2,cy=h/2,scale=(Math.min(w,h)/2-22)/(R+p.altitude_km);
    const project=([x,y,z])=>{
      const u=x*Math.cos(yaw)-y*Math.sin(yaw),v=x*Math.sin(yaw)+y*Math.cos(yaw);
      return [cx+scale*u,cy-scale*(z*Math.cos(pitch)+v*Math.sin(pitch)),v*Math.cos(pitch)-z*Math.sin(pitch)];
    };
    for(let j=1;j<94;j++)disk(g,j*j*13.723%w,j*71.29%h,0.65,"#7892ad83");
    const T=2*Math.PI*Math.sqrt((R+p.altitude_km)**3/398600.4418);
    const orbit=Array.from({length:241},(_,i)=>project(state(p,0,T*i/240)));
    const [x,y,z]=project(state(p,0,r[0]));
    const arc=(front)=>{
      for(let i=1;i<orbit.length;i++)if((orbit[i][2]>=0)===front)
        path(g,[orbit[i-1],orbit[i]],front?"#75edda":"#576d88",1.8);
      if ((z>=0)===front) {disk(g,x,y,8,"#ffc57455");disk(g,x,y,4,r[4]?"#ffc574":"#abb4ee");}
    };
    arc(false);
    const a=R*scale,grad=g.createRadialGradient(cx-a*0.45,cy-a*0.45,a*0.1,cx,cy,a);
    grad.addColorStop(0,"#479fbd");grad.addColorStop(0.66,"#144671");grad.addColorStop(1,"#0b233b");
    disk(g,cx,cy,a+1.2,"#639bbe");disk(g,cx,cy,a,grad);
    for(let j=-4;j<=4;j++){
      const b=j/5;
      path(g,[[cx-a*Math.sqrt(1-b*b),cy+b*a],[cx+a*Math.sqrt(1-b*b),cy+b*a]],"#94dbff33");
      g.beginPath();g.ellipse(cx,cy,Math.abs(b)*a,a,0,0,2*Math.PI);g.strokeStyle="#94dbff33";g.stroke();
    }
    arc(true);
    g.fillStyle="#b3c7dc";g.fillText("J2000   /   DRAG TO ROTATE",14,18);
    g.fillText(p.altitude_km+" km    "+p.inclination_deg+"°",14,h-10);
    if(z<0 && Math.hypot(x-cx,y-cy)<a)g.fillText("Far side",w-75,h-10);
  }
  function plot(k) {
    const [g,w,h]=canvas("trace"),x=i=>35+(w-52)*i/1080,y=v=>h-30-(h-68)*v/100;
    g.fillStyle="#283953";
    for(let i=0;i<1080;i++)if(!rows[i][4])g.fillRect(x(i),38,x(i+1)-x(i)+0.4,h-68);
    g.fillStyle="#9cb2c9";g.fillText("CHARGE  /  %",35,20);
    for(let v=0;v<=100;v+=25){
      path(g,[[35,y(v)],[w-17,y(v)]],"#45617b65");g.fillText(v,7,y(v)+4);
    }
    for(let i=0;i<=1080;i+=270)g.fillText((i/6)+"m",x(i)-11,h-10);
    g.setLineDash([4,4]);path(g,[[35,y(p.reserve_pct)],[w-17,y(p.reserve_pct)]],"#ff958d");
    for(const v of [p.releaseA_s,p.releaseB_s])path(g,[[x(v/10),38],[x(v/10),h-30]],"#b4c6da88");
    g.setLineDash([]);
    for(let j=0;j<3;j++){
      path(g,rows.map((r,i)=>[x(i),y(r[j+1])]),colors[j],2);
      disk(g,x(k),y(rows[k][j+1]),4,colors[j]);
    }
    path(g,[[x(k),32],[x(k),h-30]],"#f3f8ff");
  }
  function draw(){
    if(!rows || !host.clientWidth)return;
    const k=+$("time").value,r=rows[k];
    $("utc").textContent=clock(r[0]);
    $("phase").textContent=r[4]?"● Sunlight":"◐ Eclipse";
    for(let j=0;j<3;j++){
      $("soc"+j).textContent=r[j+1].toFixed(1)+"%";$("bar"+j).style.width=r[j+1]+"%";
      $("status"+j).textContent=j===0?"Carrier":r[0]<(j===1?p.releaseA_s:p.releaseB_s)?"Docked":r[8+j]?"Panel open":"Panel failed";
    }
    $("ranges").textContent="Range from carrier   ·   A "+r[14].toFixed(1)+" m   /   B "+r[15].toFixed(1)+" m";
    $("ports").textContent="Power through ports   ·   A "+r[7].toFixed(2)+" W   /   B "+r[8].toFixed(2)+" W";
    scene(r);plot(k);
  }
  function stop(){cancelAnimationFrame(frame);frame=0;$("mission-play").textContent="Play";}
  function seek(i){stop();$("time").value=Math.round(i);draw();}
  $("a").onclick=()=>seek(p.releaseA_s/10);$("b").onclick=()=>seek(p.releaseB_s/10);
  $("time").oninput=()=>seek(+$("time").value);
  $("mission-play").onclick=()=>{
    if(frame)return stop();
    let i=+$("time").value,prev=performance.now();
    if(i===1080)i=0;
    $("mission-play").textContent="Pause";
    function tick(now){
      i+=(now-prev)*Number($("speed").value)/10000;prev=now;
      if(Math.floor(i)!==+$("time").value){$("time").value=Math.floor(i);draw();}
      if(i>=1080)return stop();
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  };
  $("trace").onclick=e=>seek(1080*(e.offsetX-35)/($("trace").clientWidth-52));
  $("orbit").onpointerdown=e=>$("orbit").setPointerCapture(e.pointerId);
  $("orbit").onpointermove=e=>{
    if(!$("orbit").hasPointerCapture(e.pointerId))return;
    yaw+=e.movementX/100;pitch+=e.movementY/100;draw();
  };
  function download(name,s) {
    const a=document.createElement("a");a.download=name;
    a.href=URL.createObjectURL(new Blob([s],{type:"text/plain"}));a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  }
  $("mission-save").onclick=()=>download("mission.json",JSON.stringify(external?{inputs:p,light:external,source:lightingSource}:p,null,2));
  $("mission-csv").onclick=()=>download("power.csv",header+"\n"+rows.map(r=>r.join(",")).join("\n")+"\n");
  $("mission-load").onclick=()=>$("file").click();
  $("file").onchange=async()=>{
    try{
      const f=$("file").files[0];if(!f)return;
      if(f.size>500000)throw Error("Choose a mission JSON file under 500 KB.");
      const value=JSON.parse(await f.text());
      apply(value.inputs || value,value.light ?? null,String(value.source||"Imported flags").slice(0,60));
    }catch(e){$("mission-error").textContent=e.message;}finally{$("file").value="";}
  };
  $("unlock").onclick=()=>apply(p);
  $("mission-reset").onclick=()=>{apply(defaults);seek(0);};
  $("back").hidden=single;
  if(!single) {
    const launch=document.createElement("button");
    launch.textContent="Open 8U mission";launch.className="primary";
    document.getElementById("method").before(launch);
    const dialog=document.createElement("dialog");
    dialog.style.cssText="width:97vw;max-width:1500px;height:94vh;max-height:96vh;padding:0;background:#09121d;overflow:auto";
    document.body.append(dialog);dialog.append(host);
    launch.onclick=()=>{dialog.showModal();draw();};
    dialog.onclose=stop;$("back").onclick=()=>dialog.close();
    const sync=()=>{launch.hidden=document.querySelector("nav [aria-current]")?.hash!=="#cubesat-power";};
    window.addEventListener("hashchange",sync);sync();
  }
  new ResizeObserver(draw).observe(host);
  apply(defaults);
})();
