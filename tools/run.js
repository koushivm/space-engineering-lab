#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const { models, csv } = require("./models");
function run(args) {
  const [project, ...tail] = args;
  if (!project || project === "--help") {
    console.log(
      "node tools/run.js <project> [--case file.json] [--set name=value] [--csv out.csv] [--save out.json]",
    );
    for (const model of Object.values(models)) {
      console.log(model.id, JSON.stringify(Object.values(model.presets)[0]));
    }
    return;
  }
  if (!Object.hasOwn(models, project)) throw Error("Unknown project. Use --help for available IDs.");
  const model = models[project];
  let inputs = { ...Object.values(model.presets)[0] };
  let out, save;
  const overrides = [];
  for (let i = 0; i < tail.length; i += 2) {
    const option = tail[i],
      value = tail[i + 1];
    if (!value || value.startsWith("--")) throw Error("Provide a value for " + option);
    if (option === "--case") {
      const input = JSON.parse(fs.readFileSync(value, "utf8"));
      if (input?.project !== project || input.version !== 1)
        throw Error("Case project or version mismatch.");
      model.validate(input.inputs);
      inputs = input.inputs;
    } else if (option === "--csv") out = value;
    else if (option === "--save") save = value;
    else if (option === "--set") overrides.push(value);
    else throw Error("Unknown option " + option);
  }
  for (const pair of overrides) {
    const [key, value, ...extra] = pair.split("=");
    const f = model.fields.find((field) => field.key === key);
    if (!f || !value?.trim() || extra.length) throw Error("Invalid override: " + pair);
    inputs[key] = f.options ? value : Number(value);
  }
  const { metrics, rows, reason } = model.solve(inputs);
  const result = { version: 1, project, inputs };
  if (out && !rows.length) throw Error(reason || "No samples available");
  if (out && save && require("node:path").resolve(save) === require("node:path").resolve(out))
    throw Error("Choose separate CSV and JSON paths.");
  if (out) fs.writeFileSync(out, csv(rows), { flag: "wx" });
  if (save) fs.writeFileSync(save, JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify({ ...result, metrics, reason }, null, 2));
}
try {
  run(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
