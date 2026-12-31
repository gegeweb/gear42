const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { _electron } = require("playwright-core");

function executablePath() {
  const electronPackage = path.dirname(require.resolve("electron"));
  const sourceDist = path.join(electronPackage, "dist");
  const relativeExecutable = fs
    .readFileSync(path.join(electronPackage, "path.txt"), "utf8")
    .trim();
  if (process.platform !== "darwin") return require("electron");

  const { prepareRuntime } = require("../scripts/electron-runtime.cjs");
  const runtimeRoot = path.join(
    os.homedir(),
    "Library",
    "Application Support",
    "Gear42",
    "DevelopmentRuntime",
  );
  return prepareRuntime(sourceDist, runtimeRoot, relativeExecutable).executable;
}

async function launchElectron(options) {
  return _electron.launch({ ...options, executablePath: executablePath() });
}

module.exports = { launchElectron };
