const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const outputRoot = path.join(root, "release", "local");
const source = path.join(root, "resources", "branding", "gear42-icon.png");
const output = path.join(outputRoot, "Gear42.icns");

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`${command} exited with status ${result.status}`);
}

if (process.platform !== "darwin")
  throw new Error("The local macOS icon must be generated on macOS");
if (!fs.existsSync(source))
  throw new Error("Generated Gear42 PNG icon is missing");

fs.mkdirSync(outputRoot, { recursive: true });
fs.rmSync(output, { force: true });
run("/usr/bin/sips", ["-s", "format", "icns", source, "--out", output]);
console.log(`Created ${output}`);
