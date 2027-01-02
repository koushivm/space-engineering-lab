"use strict";

// Bundle from the checked-in sources so file:// works without a server or a build toolchain.
const fs = require("node:fs");
const path = require("node:path");
const { models } = require("./models");
const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
function bundle(id) {
  if (id && !Object.hasOwn(models, id)) throw Error("Unknown model: " + id);
  return read("index.html")
    .replace(
      /<link rel="stylesheet" href="([^"]+)"\s*\/?>/,
      (_, src) => "<style>\n" + read(src) + "\n</style>",
    )
    .replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
      if (id && src.startsWith("projects/") && !src.startsWith("projects/" + id + "/")) return "";
      return "<script>\n" + read(src) + "\n</script>";
    });
}
if (require.main === module) {
  const dir = path.join(root, "dist");
  fs.mkdirSync(dir, { recursive: true });
  const mission = read("projects/cubesat-power/mission.html").replace(
    '<script src="mission.js"></script>',
    () => "<script>\n"+read("projects/cubesat-power/mission.js")+"\n</script>",
  );
  fs.writeFileSync(path.join(dir,"CubeSat-Mission.html"), mission);
  console.log(path.join("dist", "CubeSat-Mission.html"));
  for (const id of ["", ...Object.keys(models)]) {
    const file = path.join(dir, (id || "Space-Engineering-Lab") + ".html");
    fs.writeFileSync(file, bundle(id));
    console.log(path.relative(root, file));
  }
}
module.exports = bundle;
