const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const projectRoot = path.resolve(__dirname, "..");
const sessionBase = path.join(projectRoot, ".qualification-runs");
const sessionId =
  new Date().toISOString().replaceAll(/[:.]/g, "-") + "-" + process.pid;
const root = path.join(sessionBase, sessionId);
for (const name of ["screenshots", "exports", "logs", "native-temp"])
  fs.mkdirSync(path.join(root, name), { recursive: true, mode: 0o700 });
const revision = spawnSync("git", ["rev-parse", "--short", "HEAD"], {
  cwd: projectRoot,
  encoding: "utf8",
}).stdout.trim();
const session = {
  sessionId,
  createdAt: new Date().toISOString(),
  projectVersion: JSON.parse(
    fs.readFileSync(path.join(projectRoot, "package.json"), "utf8"),
  ).version,
  gitRevision: revision || "unknown",
  platform: process.platform,
  architecture: process.arch,
  nodeVersion: process.version,
  electronVersion: JSON.parse(
    fs.readFileSync(
      path.join(projectRoot, "node_modules/electron/package.json"),
      "utf8",
    ),
  ).version,
  qualificationRoot: root,
  providers: "disabled; no external provider calls",
};
fs.writeFileSync(
  path.join(root, "session.json"),
  JSON.stringify(session, null, 2) + "\n",
  { mode: 0o600 },
);
console.log(`Mode qualification · données et preuves : ${root}`);

module.exports = { projectRoot, root, revision, session, sessionId };
