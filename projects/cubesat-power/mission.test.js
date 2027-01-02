"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const near = require("../../tests/check");
const {defaults:p,simulate,state} = require("./mission");
const light = flag=>Array.from({length:1080},()=>[flag,flag,flag]);

test("docked children share the chief's position and receive power until release",()=>{
  assert.deepEqual(p,require("./mission.json"));
  const rows=simulate(p);
  assert.equal(rows.length,1081);
  for(const [j,t] of [[1,1800],[2,5400]]) {
    const k=t/10;
    assert.deepEqual(state(p,j,t),state(p,0,t));
    near(rows[k-1][6+j],3);
    near(rows[k][6+j],0);
    near(rows[k-1][8+j],0);
    near(rows[k][8+j],1);
    near(rows[k][13+j],0);
    assert.ok(rows[k+1][13+j]>0);
    const change=(3-p.standby_W)*p.efficiency/360-p.deploy_Wh;
    near((rows[k][1+j]-rows[k-1][1+j])*p.child_Wh/100,change);
  }
  near(rows.at(-1)[13],6);
});
test("dark, empty bus cannot donate power or deploy panels",()=>{
  const r=simulate({...p,mother_pct:0,child_pct:0},light(0)).at(-1);
  assert.deepEqual(r.slice(1,4),[0,0,0]);
  assert.deepEqual(r.slice(9,11),[0,0]);
  near(r[13],0);
  near(r[11],3*p.bus_W+2*p.standby_W+4*p.active_W);
});
test("full batteries curtail excess and the three-bus energy ledger closes",()=>{
  const x={...p,mother_pct:100,child_pct:100,efficiency:1};
  const r=simulate(x,light(1)).at(-1);
  const stored=(r[1]-100)*p.mother_Wh/100+(r[2]+r[3]-200)*p.child_Wh/100;
  const energy=3*(p.mother_W-p.bus_W)+4*(p.child_W-p.active_W)-2*p.standby_W-2*p.deploy_Wh;
  assert.ok(r[12]>0);
  near(stored,energy-r[12]+r[11]);
});
test("external lighting, ordered events and short-range bounds",()=>{
  const rows=simulate(p,light(0));
  assert.ok(rows.at(-1)[1] < simulate(p,light(1)).at(-1)[1]);
  for(const changes of [{releaseA_s:1801},{releaseB_s:1800},{separation_m_s:2},{child_Wh:0},{mother_pct:101}])
    assert.throws(()=>simulate({...p,...changes}));
  assert.throws(()=>simulate(p,[[1,0,1]]));
});
test("replay can be reinserted without changing results",()=>{
  const r=simulate(p);
  assert.deepEqual(simulate(p,r.slice(0,-1).map(row=>row.slice(4,7))),r);
});
