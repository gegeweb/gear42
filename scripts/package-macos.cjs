const fs = require("node:fs");
const path = require("node:path");
const { packagedUserDataPath } = require("../dist/desktop/app-paths.js");

const root = path.resolve(__dirname, "..");
const packageJson = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const output = path.join(root, "release", "local");
const appPath = path.join(output, "Gear42-darwin-arm64", "Gear42.app");
const icon = path.join(output, "Gear42.icns");
const appBundleId = "org.gegeweb.gear42";

function inside(relativePath, allowed) {
  return allowed.some(
    (entry) =>
      entry === relativePath ||
      entry.startsWith(`${relativePath}/`) ||
      relativePath.startsWith(`${entry}/`),
  );
}

async function main() {
  if (process.platform !== "darwin" || process.arch !== "arm64")
    throw new Error("Gear42 local packaging requires macOS ARM64");
  if (!fs.existsSync(path.join(root, packageJson.main)))
    throw new Error("Build Gear42 before packaging");
  if (!fs.existsSync(icon))
    throw new Error("Generate the Gear42 ICNS icon first");

  fs.mkdirSync(output, { recursive: true });
  fs.rmSync(path.join(output, "Gear42-darwin-arm64"), {
    recursive: true,
    force: true,
  });
  const allowed = [
    "package.json",
    "dist",
    "resources",
    "resources/branding",
    "desktop",
    "desktop/supplier-worker.mjs",
    "docs",
    "docs/sql",
    "node_modules",
  ];
  const { packager } = await import("@electron/packager");
  const paths = await packager({
    dir: root,
    name: "Gear42",
    platform: "darwin",
    arch: "arm64",
    out: output,
    overwrite: true,
    appBundleId,
    appVersion: packageJson.version,
    icon,
    asar: { unpack: "**/*.mjs" },
    prune: true,
    ignore: (candidate) => {
      const relativePath = candidate.replaceAll("\\", "/").replace(/^\/+/, "");
      return relativePath !== "" && !inside(relativePath, allowed);
    },
  });
  if (!Array.isArray(paths) || !fs.existsSync(appPath))
    throw new Error(`Packager did not create the expected app: ${appPath}`);

  const infoPlist = path.join(appPath, "Contents", "Info.plist");
  const executable = path.join(appPath, "Contents", "MacOS", "Gear42");
  if (!fs.existsSync(infoPlist) || !fs.existsSync(executable))
    throw new Error("Packaged Gear42.app is missing its plist or executable");
  console.log(`Created ${appPath}`);
  console.log(`Bundle ID: ${appBundleId}`);
  console.log(`Packaged data root: ${packagedUserDataPath("<appData>")}`);
}

main().catch((error) => {
  console.error("Unable to package Gear42 for macOS:", error);
  process.exitCode = 1;
});
