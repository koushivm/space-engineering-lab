"""Three-spacecraft demonstration. Run with Python 3.10+ and no extra packages."""
import argparse
import csv
import json
import math
from pathlib import Path

HERE = Path(__file__).resolve().parent
EPOCH = "1 Jan 2026 00:00:00.000"
NAMES = ("MotherSat", "ChildSatA", "ChildSatB")
STEP, STOP = 10, 10800
MU, RE = 398600.4418, 6378.137


def validate(p):
    expected = json.loads((HERE / "mission.json").read_text())
    if not isinstance(p, dict) or set(p) != set(expected):
        raise ValueError("Use the input fields in mission.json")
    if any(type(v) not in (int, float) or not math.isfinite(v) or not 0 <= v <= 1e6 for v in p.values()):
        raise ValueError("Use finite, nonnegative numbers")
    if not (160 <= p["altitude_km"] <= 2000 and p["inclination_deg"] <= 180
            and 0 < p["releaseA_s"] < p["releaseB_s"] < STOP
            and not (p["releaseA_s"] % STEP or p["releaseB_s"] % STEP)
            and 0 < p["efficiency"] <= 1 and p["separation_m_s"] <= 0.5
            and min(p["mother_Wh"], p["child_Wh"]) > 0
            and max(p["mother_pct"],p["child_pct"],p["reserve_pct"]) <= 100):
        raise ValueError("Check the orbit, battery parameters and ordered 10-second release times")


def state(p, j, t):
    """Circular chief and linear HCW tangential release in rotating R/T/N, returned in J2000."""
    r = RE + p["altitude_km"]
    n = math.sqrt(MU/r**3)
    inc = math.radians(p["inclination_deg"])
    release = (0, p["releaseA_s"], p["releaseB_s"])[j]
    speed = (0, 1, -1)[j]*p["separation_m_s"]/1000 if t >= release else 0
    q = n*(t-release)
    x = r + 2*speed*(1-math.cos(q))/n
    y = speed*(4*math.sin(q)-3*q)/n
    u = 2*speed*math.sin(q)-n*y
    v = speed*(4*math.cos(q)-3)+n*x
    c, s = math.cos(n*t), math.sin(n*t)
    def rotate(a,b):
        along = s*a+c*b
        return [c*a-s*b, along*math.cos(inc), along*math.sin(inc)]
    return rotate(x,y) + rotate(u,v)


def sunlight(xyz):
    # Fixed approximate Sun direction for the 1 Jan reference epoch.
    a, d = math.radians(281.5), math.radians(-23.0)
    sun = [math.cos(a)*math.cos(d), math.sin(a)*math.cos(d), math.sin(d)]
    dot = sum(x*s for x,s in zip(xyz,sun))
    return int(dot >= 0 or sum(x*x for x in xyz[:3])-dot*dot >= RE**2)


def lighting(p):
    return [[sunlight(state(p,j,t+STEP/2)) for j in range(3)] for t in range(0,STOP,STEP)]


def simulate(p, light):
    validate(p)
    if len(light)!=STOP//STEP or any(len(row)!=3 or any(x not in (0,1) for x in row) for row in light):
        raise ValueError("Expected 1080 rows of three binary sunlight flags")
    cap = [p["mother_Wh"],p["child_Wh"],p["child_Wh"]]
    energy = [c*level/100 for c,level in zip(cap,[p["mother_pct"],p["child_pct"],p["child_pct"]])]
    eta, h = p["efficiency"], STEP/3600
    deployed = [True,False,False]
    released = [True,False,False]
    missed, wasted, transferred = 0., 0., 0.
    rows = []
    for k in range(STOP//STEP+1):
        t = k*STEP
        for j, release in enumerate([p["releaseA_s"],p["releaseB_s"]],1):
            if t == release:
                released[j] = True
                if energy[j] >= p["deploy_Wh"]:
                    energy[j] -= p["deploy_Wh"]
                    deployed[j] = True
        flags = light[min(k,len(light)-1)]
        generation = [flags[j]*deployed[j]*(p["mother_W"] if j==0 else p["child_W"]) for j in range(3)]
        loads = [p["bus_W"]] + [p["active_W"] if released[j] else p["standby_W"] for j in (1,2)]
        # Ports share the mother's available bus power after housekeeping.
        budget = max(0, generation[0]-loads[0]+energy[0]*eta/h)
        want = [0 if released[j] else min(p["port_W"],loads[j]+(cap[j]-energy[j])/(eta*h)) for j in (1,2)]
        scale = min(1,budget/sum(want)) if sum(want)>0 else 0
        ports = [max(0,w*scale) for w in want]
        pct = [100*e/c for e,c in zip(energy,cap)]
        separation = [1000*math.dist(state(p,j,t)[:3],state(p,0,t)[:3]) for j in (1,2)]
        rows.append([t,*pct,*flags,*ports,int(deployed[1]),int(deployed[2]),
                     missed,wasted,transferred,*separation])
        if t == STOP:
            break
        transferred += sum(ports)*h
        for j,link in enumerate([-sum(ports),*ports]):
            net = (generation[j]+link-loads[j])*h
            if net >= 0:
                accepted = min(net,(cap[j]-energy[j])/eta)
                wasted += net-accepted
                energy[j] = min(cap[j],energy[j]+eta*accepted)
            else:
                delivered = min(-net,energy[j]*eta)
                missed += -net-delivered
                energy[j] = max(0,energy[j]-delivered/eta)
    return rows


HEADER = "time_s,mother_pct,A_pct,B_pct,sunM,sunA,sunB,portA_W,portB_W,panelA,panelB,unmet_Wh,curtailed_Wh,transfer_Wh,A_range_m,B_range_m"


def ephemeris(p, folder):
    for j,name in enumerate(NAMES):
        with (folder/(name+".e")).open("w",encoding="ascii") as f:
            f.write(f"""stk.v.11.0
BEGIN Ephemeris
NumberOfEphemerisPoints {STOP//STEP+1}
ScenarioEpoch {EPOCH}
InterpolationMethod Lagrange
InterpolationOrder 1
CentralBody Earth
CoordinateSystem J2000
DistanceUnit Kilometers
EphemerisTimePosVel
""")
            for t in range(0,STOP+1,STEP):
                print(t, *(f"{v:.12f}" for v in state(p,j,t)), file=f)
            print("END Ephemeris",file=f)


def run(p, folder, stk=None):
    validate(p)
    folder.mkdir(parents=True,exist_ok=False)
    ephemeris(p,folder)
    if stk:
        from stk_bridge import stk_lighting
        light = stk_lighting(folder, NAMES, EPOCH, STEP, STOP, stk)
    else:
        light = lighting(p)
    rows = simulate(p,light)
    case = dict(inputs=p, light=light, source="STK 13 umbra" if stk else "Cylindrical shadow")
    (folder/"replay.json").write_text(json.dumps(case,indent=None,allow_nan=False))
    with (folder/"power.csv").open("w",newline="") as f:
        writer=csv.writer(f)
        writer.writerow(HEADER.split(","))
        writer.writerows(rows)
    print("Final charge (%)",*[round(x,3) for x in rows[-1][1:4]])
    print("Unmet (Wh), curtailed (Wh), transferred (Wh)",*[round(x,4) for x in rows[-1][11:14]])
    print("Saved",folder.resolve())


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--case",type=Path,default=HERE/"mission.json")
    parser.add_argument("--out",type=Path,default=Path("mission-output"))
    parser.add_argument("--stk",choices=["engine","desktop"],help="Use actual STK 13 umbra events")
    args=parser.parse_args()
    data=json.loads(args.case.read_text(encoding="utf-8-sig"))
    run(data.get("inputs",data),args.out.resolve(),args.stk)
