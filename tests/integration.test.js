"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");
const { models, csv } = require("../tools/models");
const bundle = require("../tools/build");

for (const m of Object.values(models)) {
  test(m.id + " rejects out-of-range, missing, extra and non-finite inputs", () => {
    const base = Object.values(m.presets)[0];
    assert.throws(() => m.solve({ ...base, extra: 5 }), RangeError);
    for (const f of m.fields) {
      const bad = f.options ? ["__proto__", null, "bogus"] : [NaN, Infinity, f.min - 1, f.max + 1, "1"];
      if (f.step === 1) bad.push(f.min + 0.5);
      for (const v of [...bad, undefined])
        assert.throws(() => m.solve({ ...base, [f.key]: v }), RangeError);
    }
  });
  test(m.id + " returns finite data at boundaries and all presets", () => {
    const base = Object.values(m.presets)[0];
    const cases = Object.values(m.presets);
    for (const f of m.fields.filter((x) => !x.options))
      for (const v of [f.min, f.max]) cases.push({ ...base, [f.key]: v });
    for (const input of cases) {
      const { metrics, rows } = m.solve(input);
      for (const item of [metrics, ...rows])
        for (const v of Object.values(item)) {
          if (typeof v === "number") assert.ok(Number.isFinite(v));
        }
      if (rows.length) assert.equal(csv(rows).trimEnd().split("\r\n").length, rows.length + 1);
    }
  });
}
test("offline builds inline assets and isolate each selected solver", () => {
  for (const id of ["", ...Object.keys(models)]) {
    const html = bundle(id);
    assert.doesNotMatch(html, /src="|href="ui\//);
    for (const m of Object.values(models)) assert.equal(html.includes(m.intro), !id || m.id === id);
  }
});
function cli(...args) {
  return spawnSync(process.execPath, [path.resolve(__dirname, "../tools/run.js"), ...args], {
    encoding: "utf8",
  });
}
test("saved CLI cases round-trip to identical outputs and never overwrite exports", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "space-lab-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "custom.json"),
    out = path.join(dir, "trajectory.csv");
  const a = cli("orbit-transfer", "--set", "body=Mars", "--csv", out, "--save", file);
  assert.equal(a.status, 0, a.stderr);
  assert.equal(JSON.parse(a.stdout).inputs.body, "Mars");
  assert.equal(fs.readFileSync(out, "utf8").trim().split("\n").length, 242);
  assert.equal(cli("orbit-transfer", "--case", file).stdout, a.stdout);
  assert.notEqual(cli("orbit-transfer", "--csv", out).status, 0);
  assert.notEqual(cli("cubesat-power", "--case", file).status, 0);
});
test("CLI fails cleanly on typos and invalid fields", () => {
  for (const args of [
    ["wrong"],
    ["cubesat-power", "--set", "orbits=1.5"],
    ["pass-link", "--set", "rate=0"],
    ["rover-route", "--set", "sx=2=3"],
    ["orbit-transfer", "--unknown", "value"],
  ]) {
    const r = cli(...args);
    assert.notEqual(r.status, 0);
    assert.ok(r.stderr && !r.stdout);
  }
});
