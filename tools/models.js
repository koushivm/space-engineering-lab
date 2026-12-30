"use strict";
// Use the same project manifest for the CLI, offline builds and the test suite.
const fs = require("node:fs");
const path = require("node:path");
const lab = require("../core");
const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
for (const [, id] of html.matchAll(/<script src="projects\/([a-z0-9-]+)\/model\.js"><\/script>/g)) {
  const loaded = require("../projects/" + id + "/model");
  if (loaded.id !== id) throw Error("Project slug mismatch: " + id);
}
if (!Object.keys(lab.models).length) throw Error("No projects found in index.html.");
module.exports = lab;
