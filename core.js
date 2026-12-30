"use strict";

// This small adapter keeps the CLI, the offline browser and tests on the same input contract.
const Lab = (() => {
  const models = {};
  const rad = Math.PI / 180;
  const earth = { radius: 6371.0, mu: 398600.435507 };
  const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
  const number = (key, label, unit, min, max, step = "any") => ({ key, label, unit, min, max, step });
  const choice = (key, label, options) => ({ key, label, options });

  function define(spec) {
    function validate(input) {
      if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new TypeError("Expected an object of input values.");
      }
      const keys = spec.fields.map((f) => f.key);
      for (const k of Object.keys(input)) {
        if (!keys.includes(k)) throw new RangeError("Unrecognised input: " + k);
      }
      for (const f of spec.fields) {
        const value = input[f.key];
        if (f.options) {
          if (!Object.hasOwn(f.options, value) || typeof value !== "string") {
            throw new RangeError(f.label + " must be one of " + Object.keys(f.options).join(", "));
          }
        } else if (
          !Number.isFinite(value) ||
          value < f.min ||
          value > f.max ||
          (f.step === 1 && !Number.isInteger(value))
        ) {
          throw new RangeError(
            f.label +
              " requires " +
              (f.step === 1 ? "an integer" : "a number") +
              " from " +
              f.min +
              " to " +
              f.max +
              " " +
              f.unit +
              ".",
          );
        }
      }
    }
    const model = {
      ...spec,
      validate,
      solve(input) {
        validate(input);
        return spec.solve(input);
      },
    };
    for (const input of Object.values(model.presets)) validate(input);
    models[spec.id] = model;
    return model;
  }

  function csv(rows) {
    if (!rows.length) return "";
    const columns = Object.keys(rows[0]);
    const cell = (v) => (typeof v === "string" ? '"' + v.replaceAll('"', '""') + '"' : v);
    return (
      [columns.join(","), ...rows.map((row) => columns.map((k) => cell(row[k])).join(","))].join("\r\n") +
      "\r\n"
    );
  }
  return { define, models, number, choice, rad, earth, clamp, csv };
})();
if (typeof module === "object") module.exports = Lab;
