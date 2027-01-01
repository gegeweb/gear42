const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { prepareRuntime } = require("../scripts/electron-runtime.cjs");

function testDevelopmentRuntime() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gear42-electron-start-"));
  try {
    const source = path.join(root, "source");
    const userData = path.join(root, "Gear42");
    const executable = path.join(
      "Electron.app",
      "Contents",
      "MacOS",
      "Electron",
    );
    fs.mkdirSync(path.dirname(path.join(source, executable)), {
      recursive: true,
    });
    const frameworkVersions = path.join(
      source,
      "Electron.app",
      "Contents",
      "Frameworks",
      "Electron Framework.framework",
      "Versions",
    );
    fs.mkdirSync(path.join(frameworkVersions, "A", "Resources"), {
      recursive: true,
    });
    fs.writeFileSync(
      path.join(frameworkVersions, "A", "Resources", "icudtl.dat"),
      "icu data",
    );
    fs.symlinkSync("A", path.join(frameworkVersions, "Current"), "dir");
    fs.writeFileSync(path.join(source, "version"), "45.8.3\n");
    fs.writeFileSync(path.join(source, executable), "first runtime");
    fs.mkdirSync(path.join(userData, "catalogs"), { recursive: true });
    fs.writeFileSync(path.join(userData, "catalogs", "preserved.db"), "data");

    const first = prepareRuntime(
      source,
      path.join(userData, "DevelopmentRuntime"),
      executable,
    );
    assert.equal(first.version, "45.8.3");
    assert.equal(fs.readFileSync(first.executable, "utf8"), "first runtime");
    const copiedCurrent = path.join(
      first.targetDist,
      "Electron.app",
      "Contents",
      "Frameworks",
      "Electron Framework.framework",
      "Versions",
      "Current",
    );
    assert.equal(fs.lstatSync(copiedCurrent).isSymbolicLink(), true);
    assert.equal(path.isAbsolute(fs.readlinkSync(copiedCurrent)), false);
    const copiedFramework = path.relative(
      fs.realpathSync(first.targetDist),
      fs.realpathSync(copiedCurrent),
    );
    assert.ok(!copiedFramework.startsWith(".." + path.sep));
    assert.notEqual(copiedFramework, "..");
    assert.equal(
      fs.readFileSync(
        path.join(copiedCurrent, "Resources", "icudtl.dat"),
        "utf8",
      ),
      "icu data",
    );

    fs.writeFileSync(path.join(source, executable), "changed local runtime");
    const reused = prepareRuntime(
      source,
      path.join(userData, "DevelopmentRuntime"),
      executable,
    );
    assert.equal(reused.executable, first.executable);
    assert.equal(fs.readFileSync(reused.executable, "utf8"), "first runtime");
    assert.equal(
      fs.readFileSync(path.join(userData, "catalogs", "preserved.db"), "utf8"),
      "data",
    );

    fs.rmSync(path.join(copiedCurrent, "Resources", "icudtl.dat"));
    const repaired = prepareRuntime(
      source,
      path.join(userData, "DevelopmentRuntime"),
      executable,
    );
    assert.equal(repaired.targetDist, first.targetDist);
    assert.equal(
      fs.readFileSync(
        path.join(
          repaired.targetDist,
          "Electron.app",
          "Contents",
          "Frameworks",
          "Electron Framework.framework",
          "Versions",
          "Current",
          "Resources",
          "icudtl.dat",
        ),
        "utf8",
      ),
      "icu data",
    );
    assert.equal(
      JSON.parse(
        fs.readFileSync(
          path.join(repaired.targetDist, ".gear42-ready"),
          "utf8",
        ),
      ).format,
      "gear42-electron-runtime-v5",
    );

    fs.writeFileSync(path.join(source, "version"), "46.0.0\n");
    const upgraded = prepareRuntime(
      source,
      path.join(userData, "DevelopmentRuntime"),
      executable,
    );
    assert.equal(upgraded.version, "46.0.0");
    assert.notEqual(upgraded.targetDist, first.targetDist);
    assert.ok(fs.existsSync(first.executable));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test(
  "Electron development runtime is copied and reused by version without touching other user data",
  { skip: process.platform !== "darwin" },
  testDevelopmentRuntime,
);

test("start script uses the absolute project directory and compiled package entry", () => {
  const packageJson = require("../package.json");
  const startScript = fs.readFileSync(
    path.join(__dirname, "..", "scripts", "start-electron.cjs"),
    "utf8",
  );
  assert.equal(
    packageJson.scripts.start,
    "npm run build && node scripts/start-electron.cjs",
  );
  assert.equal(packageJson.main, "dist/desktop/main.js");
  assert.ok(fs.existsSync(path.resolve(__dirname, "..", packageJson.main)));
  assert.match(startScript, /require\.resolve\("electron\/cli\.js"\)/);
  assert.match(startScript, /electronCli,\s*projectRoot/);
  assert.match(startScript, /env\.ELECTRON_OVERRIDE_DIST_PATH = electronDist/);
});
