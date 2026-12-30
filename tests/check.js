"use strict";
const assert = require("node:assert/strict");
function near(actual, expected, tolerance = 1e-8) {
  assert.ok(
    Math.abs(actual - expected) < tolerance,
    "Expected " + expected + " ± " + tolerance + ", got " + actual,
  );
}
module.exports = near;
