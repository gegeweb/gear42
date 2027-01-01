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
  if (process.env.GEAR42_QUALIFICATION_DIR) {
    const executable = path.join(sourceDist, relativeExecutable);
    return process.platform === "win32" ? executable + ".exe" : executable;
  }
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
  const qualification = process.env.GEAR42_QUALIFICATION_DIR;
  const args = qualification
    ? [
        `--disk-cache-dir=${path.join(qualification, "electron", "cache")}`,
        ...(options.args ?? []).filter(
          (arg) =>
            !arg.startsWith("--user-data-dir=") &&
            !arg.startsWith("--disk-cache-dir="),
        ),
      ]
    : options.args;
  return _electron.launch({
    ...options,
    args,
    env: qualification
      ? {
          ...(options.env ?? process.env),
          GEAR42_GIT_REVISION: process.env.GEAR42_GIT_REVISION ?? "unknown",
        }
      : options.env,
    executablePath: executablePath(),
  });
}

function catalogRoot(testRoot) {
  return process.env.GEAR42_QUALIFICATION_DIR
    ? path.join(
        process.env.GEAR42_QUALIFICATION_DIR,
        "electron",
        "userData",
        "catalogs",
      )
    : path.join(testRoot, "catalogs");
}

module.exports = { launchElectron, catalogRoot };
