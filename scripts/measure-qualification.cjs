const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { performance } = require("node:perf_hooks");

const command = process.argv[2];
const args = process.argv.slice(3);
if (!command) {
  console.error(
    "Usage: node scripts/measure-qualification.cjs <command> [...args]",
  );
  process.exit(2);
}

const executable = process.platform === "win32" ? command + ".cmd" : command;
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const npmVersion = spawnSync(npmCommand, ["--version"], {
  encoding: "utf8",
  shell: process.platform === "win32",
});
const environment = JSON.stringify(
  {
    os: process.platform,
    release: require("node:os").release(),
    arch: process.arch,
    node: process.version,
    npm: npmVersion.status === 0 ? npmVersion.stdout.trim() : "unavailable",
    electron: require("electron/package.json").version,
    command: [command, ...args],
  },
  null,
  2,
);
console.log(environment);

async function run() {
  const logRoot = path.join(process.cwd(), ".qualification-logs");
  fs.mkdirSync(logRoot, { recursive: true });
  const logName =
    Date.now() +
    "-" +
    [command, ...args]
      .join("-")
      .replace(/[^A-Za-z0-9._-]+/g, "_")
      .slice(0, 120) +
    ".log";
  const log = fs.createWriteStream(path.join(logRoot, logName));
  log.write(environment + "\n");
  const started = performance.now();
  const child = spawn(executable, args, {
    stdio: ["inherit", "pipe", "pipe"],
    shell: process.platform === "win32",
  });
  child.stdout.on("data", (chunk) => {
    process.stdout.write(chunk);
    log.write(chunk);
  });
  child.stderr.on("data", (chunk) => {
    process.stderr.write(chunk);
    log.write(chunk);
  });
  let spawnError;
  const childClosed = new Promise((resolve) => {
    child.once("close", (code, signal) => resolve({ code, signal }));
  });
  child.once("error", (error) => {
    spawnError = error;
    console.error(error);
    log.write("\nSpawn error: " + error.stack + "\n");
  });
  const { code, signal } = await childClosed;
  const durationSeconds = (performance.now() - started) / 1000;
  const exitCode = spawnError ? 1 : (code ?? (signal ? 1 : 0));
  const summary =
    "\nMeasured duration: " +
    durationSeconds.toFixed(3) +
    " s\nExit code: " +
    exitCode +
    "\n";
  console.log(summary.trim());
  log.write(summary);

  const webRoot = path.join(process.cwd(), "dist", "web");
  if (fs.existsSync(webRoot)) {
    let bytes = 0;
    function visit(directory) {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        const file = path.join(directory, entry.name);
        if (entry.isDirectory()) visit(file);
        else bytes += fs.statSync(file).size;
      }
    }
    visit(webRoot);
    const bundleSize = "dist/web total: " + bytes + " bytes\n";
    console.log(bundleSize.trim());
    log.write(bundleSize);
  }
  log.end();
  await new Promise((resolve, reject) => {
    log.once("finish", resolve);
    log.once("error", reject);
  });
  process.exitCode = exitCode;
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
