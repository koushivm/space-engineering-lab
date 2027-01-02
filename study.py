"""Seeded one-input uncertainty studies for all ten lab projects, using their Node solvers."""
import argparse
import csv
import json
import math
import random
import statistics
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
# Use constant program text and pass all user data as JSON on stdin.
BATCH = """
const {models} = require('./tools/models');
const q=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
if (!Object.hasOwn(models,q.project)) throw Error('Unknown project');
const m=models[q.project], base=Object.values(m.presets)[0];
const f=m.fields.find(x=>x.key===q.field && !x.options);
if (!f) throw Error('Select a numeric input');
if (!Object.hasOwn(m.solve(base).metrics,q.metric)) throw Error('Unknown metric');
const inputs=q.inputs || base;
m.validate(inputs);
const rows=q.samples.map(sample=>{
  const value=f.step===1 ? Math.round(sample) : sample;
  try {
    const {metrics}=m.solve({...inputs,[q.field]:value});
    const y=metrics[q.metric];
    if (metrics.feasible===false || !Number.isFinite(y)) return [value,null,'unavailable'];
    return [value,y,metrics.fuelFeasible===false?'fuel deficit':'computed'];
  } catch(e) {
    if (!(e instanceof RangeError)) throw e;
    return [value,null,'invalid input'];
  }
});
console.log(JSON.stringify(rows));
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project")
    parser.add_argument("field")
    parser.add_argument("metric")
    parser.add_argument("mean", type=float)
    parser.add_argument("sigma", type=float)
    parser.add_argument("--count", type=int, default=100)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--case", type=Path)
    parser.add_argument("--csv", type=Path)
    args = parser.parse_args()
    if not (2 <= args.count <= 5000 and args.sigma >= 0 and
            all(map(math.isfinite, [args.mean, args.sigma]))):
        parser.error("Use 2–5000 samples and finite parameters with nonnegative sigma.")
    rng = random.Random(args.seed)
    request = dict(project=args.project, field=args.field, metric=args.metric,
                   samples=[rng.gauss(args.mean, args.sigma) for _ in range(args.count)])
    if args.case:
        case = json.loads(args.case.read_text(encoding="utf8"))
        if case["project"] != args.project or case["version"] != 1 or not isinstance(case["inputs"],dict):
            parser.error("Use a version 1 case matching the requested project.")
        request["inputs"] = case["inputs"]
    result = subprocess.run(["node", "-e", BATCH], cwd=ROOT, text=True, capture_output=True,
                            input=json.dumps(request, allow_nan=False))
    if result.returncode:
        parser.error(result.stderr.strip())
    rows = json.loads(result.stdout)
    values = [v for _, v, _ in rows if v is not None]
    if args.csv:
        with args.csv.open("x", newline="", encoding="utf8") as out:
            writer = csv.writer(out)
            writer.writerow([args.field, args.metric, "status"])
            writer.writerows(rows)
    if not values:
        parser.error("No numeric outputs. Check the metric, input range and feasibility.")
    quantiles = statistics.quantiles(values, n=20, method="inclusive") if len(values)>1 else None
    print(json.dumps(dict(project=args.project, seed=args.seed, metric=args.metric,
                          computed=len(values), excluded=len(rows)-len(values),
                          fuel_deficits=sum(r[2]=="fuel deficit" for r in rows),
                          mean=statistics.fmean(values), stdev=statistics.pstdev(values),
                          p05=quantiles[0] if quantiles else None, p50=statistics.median(values),
                          p95=quantiles[-1] if quantiles else None), indent=2))


if __name__ == "__main__":
    try:
        main()
    except (OSError, KeyError, ValueError, TypeError) as error:
        sys.exit(str(error))
