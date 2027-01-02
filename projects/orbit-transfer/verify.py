"""Check all preset burns and propagate each coast with the independent C++ solver."""
import argparse
import json
import math
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent
STATE = ("x_km", "y_km", "z_km", "vx_km_s", "vy_km_s", "vz_km_s")


def check(condition, message):
    if not condition:
        raise ValueError(message)


def verify(exe):
    script = """
    const m = require('./model');
    console.log(JSON.stringify(Object.entries(m.presets).map(([name,p])=>[name,p,m.solve(p)])));
    """
    cases = json.loads(subprocess.check_output(["node", "-e", script], cwd=HERE))
    for name, p, result in cases:
        mu = result["geometry"]["mu"]
        mass = p["mass"]
        total = 0.0
        for burn in result["burns"]:
            v, w = burn["before_km_s"], burn["after_km_s"]
            angle = math.radians(burn["turn_deg"])
            dv = 1000 * math.dist([v, 0], [w*math.cos(angle), w*math.sin(angle)])
            total += dv
            mass *= math.exp(-dv / (9.80665 * p["isp"]))
            check(abs(mass-burn["remaining_kg"]) < 1e-8, name+" mass mismatch")
        check(abs(total-result["metrics"]["deltaV_m_s"]) < 1e-7, name+" delta-v mismatch")
        max_m = max_mm_s = 0.0
        for i, arc in enumerate(result["arcs"], 1):
            rows = [r for r in result["rows"] if r["leg"] == i]
            args = [mu, arc["duration"], *(rows[0][k] for k in STATE)]
            raw = subprocess.check_output([str(exe)], text=True, input=" ".join(map(str, args)))
            lines = raw.splitlines()
            check(len(lines) == len(rows)-1 == 240, "Incomplete propagation")
            for row, line in zip(rows[1:], lines):
                actual = list(map(float, line.split()))
                expected = [row[k] for k in STATE]
                check(len(actual)==6 and all(map(math.isfinite, actual)), "Bad C++ state")
                max_m = max(max_m, 1000*math.dist(actual[:3], expected[:3]))
                max_mm_s = max(max_mm_s, 1e6*math.dist(actual[3:], expected[3:]))
        label = (f"max error {max_m:.6g} m, {max_mm_s:.6g} mm/s"
                 if result["arcs"] else "impulse only")
        print(f"{name}: {total:.4f} m/s | {label}")
        check(max_m < 0.1 and max_mm_s < 0.1, name+" trajectory mismatch")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("integrator", type=Path)
    verify(parser.parse_args().integrator.resolve())
