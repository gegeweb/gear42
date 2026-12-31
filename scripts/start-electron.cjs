const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { prepareRuntime } = require("./electron-runtime.cjs");

const projectRoot = path.resolve(__dirname, "..");
const packageJson = JSON.parse(
  fs.readFileSync(path.join(projectRoot, "package.json"), "utf8"),
);
const mainPath = path.resolve(projectRoot, packageJson.main);
if (!fs.existsSync(mainPath)) {
  console.error("Gear42 main process is missing: " + mainPath);
  process.exit(1);
}

const electronPackage = path.dirname(require.resolve("electron"));
const electronCli = require.resolve("electron/cli.js");
const sourceDist = path.join(electronPackage, "dist");
const relativeExecutable = fs
  .readFileSync(path.join(electronPackage, "path.txt"), "utf8")
  .trim();
const runtimeRoot =
  process.platform === "darwin"
    ? path.join(
        os.homedir(),
        "Library",
        "Application Support",
        "Gear42",
        "DevelopmentRuntime",
      )
    : sourceDist;

let electronDist = sourceDist;
if (process.platform === "darwin") {
  const runtime = prepareRuntime(sourceDist, runtimeRoot, relativeExecutable);
  electronDist = runtime.targetDist;
  console.log(
    "Using local Electron " + runtime.version + " from persistent user data.",
  );
}

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
if (process.platform === "darwin")
  env.ELECTRON_OVERRIDE_DIST_PATH = electronDist;
else delete env.ELECTRON_OVERRIDE_DIST_PATH;
const child = spawn(
  process.execPath,
  [electronCli, projectRoot, ...process.argv.slice(2)],
  {
    cwd: projectRoot,
    env,
    stdio: "inherit",
  },
);

for (const signal of ["SIGINT", "SIGTERM", "SIGUSR2"]) {
  process.on(signal, () => {
    if (!child.killed) child.kill(signal);
  });
}

child.on("error", (error) => {
  console.error("Unable to start Gear42 with local Electron:", error.message);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
