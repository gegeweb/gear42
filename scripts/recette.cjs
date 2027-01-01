const path = require("node:path");
const { spawn } = require("node:child_process");
const { projectRoot, root, revision } = require("./qualification-session.cjs");

const electronPackage = path.dirname(require.resolve("electron"));
const sourceDist = path.join(electronPackage, "dist");
const env = {
  ...process.env,
  GEAR42_QUALIFICATION_DIR: root,
  GEAR42_GIT_REVISION: revision,
  ELECTRON_OVERRIDE_DIST_PATH: sourceDist,
  TMPDIR: path.join(root, "native-temp"),
  TMP: path.join(root, "native-temp"),
  TEMP: path.join(root, "native-temp"),
};
delete env.ELECTRON_RUN_AS_NODE;
const child = spawn(
  process.execPath,
  [require.resolve("electron/cli.js"), projectRoot],
  {
    cwd: projectRoot,
    env,
    stdio: "inherit",
  },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("error", (error) => {
  console.error(
    "Échec du lancement de Gear42 en qualification :",
    error.message,
  );
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
  console.log(`Session conservée : ${root}`);
});
