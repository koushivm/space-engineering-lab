"""Verify JS vs Python, interval conversion and STK ephemeris units with no STK dependency."""
import json
import math
import subprocess
import tempfile
from pathlib import Path

from mission import HERE, NAMES, STOP, STEP, lighting, simulate, state, ephemeris
from stk_bridge import sample_intervals

p = json.loads((HERE/"mission.json").read_text())
flags = sample_intervals([[(0,5),(15,25)],[],[(15,20)]],10,30)
assert flags == [[1,1,1],[0,1,0],[1,1,1]]
script = """
const m=require('./mission');
const data=JSON.parse(require('fs').readFileSync(0,'utf8'));
console.log(JSON.stringify(m.simulate(data.p,data.light)));
"""
cases = [(p,None),({**p,"releaseA_s":10,"releaseB_s":10790,"inclination_deg":86},None),
         ({**p,"mother_pct":0,"child_pct":0},[[0,0,0]]*1080),
         ({**p,"mother_pct":100,"child_pct":100},[[1,1,1]]*1080),
         ({**p,"port_W":20,"mother_W":2},[[i%2,(i//4)%2,1] for i in range(1080)])]
for config, flags in cases:
    ref = simulate(config,flags or lighting(config))
    js = json.loads(subprocess.check_output(["node","-e",script],cwd=HERE,
                    input=json.dumps({"p":config,"light":flags}).encode()))
    assert len(ref)==len(js)==1081 and all(len(row)==16 for row in js)
    err = max(abs(a-b) for x,y in zip(ref,js) for a,b in zip(x,y))
    assert err<1e-7,err
    print("1081 states matched, largest absolute difference",err)
with tempfile.TemporaryDirectory() as tmp:
    folder=Path(tmp)
    ephemeris(p,folder)
    for j,name in enumerate(NAMES):
        text=(folder/(name+".e")).read_text()
        rows=text.split("EphemerisTimePosVel\n")[1].split("END Ephemeris")[0].splitlines()
        assert len(rows)==STOP//STEP+1 and "DistanceUnit Kilometers" in text
        for k,line in enumerate(rows):
            time,*xyz=map(float,line.split())
            assert time==k*STEP and math.dist(xyz,state(p,j,time)) < 1e-9
print("Three ephemerides and 3243 position/velocity records checked")
