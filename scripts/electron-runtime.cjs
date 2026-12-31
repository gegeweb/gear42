const fs = require("node:fs");
const path = require("node:path");

function rewriteInternalSymlinks(sourceDist, targetDist) {
  const sourceRoot = fs.realpathSync(sourceDist);
  const targetRoot = fs.realpathSync(targetDist);
  function visit(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const targetPath = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) {
        const link = fs.readlinkSync(targetPath);
        const resolved = fs.realpathSync(
          path.resolve(path.dirname(targetPath), link),
        );
        const relativeSource = path.relative(sourceRoot, resolved);
        if (
          relativeSource === "" ||
          (!relativeSource.startsWith(".." + path.sep) &&
            relativeSource !== ".." &&
            !path.isAbsolute(relativeSource))
        ) {
          const internalTarget = path.join(targetRoot, relativeSource);
          const relativeTarget = path.relative(
            fs.realpathSync(path.dirname(targetPath)),
            internalTarget,
          );
          fs.unlinkSync(targetPath);
          fs.symlinkSync(relativeTarget || ".", targetPath);
        }
      } else if (entry.isDirectory()) {
        visit(targetPath);
      }
    }
  }
  visit(targetDist);
}

function prepareRuntime(sourceDist, runtimeRoot, relativeExecutable) {
  const version = fs
    .readFileSync(path.join(sourceDist, "version"), "utf8")
    .trim();
  if (!version || path.basename(version) !== version)
    throw new Error("Invalid local Electron version file");

  const sourceExecutable = path.join(sourceDist, relativeExecutable);
  if (!fs.statSync(sourceExecutable).isFile())
    throw new Error("Local Electron executable is missing");

  const targetDist = path.join(runtimeRoot, "electron-" + version);
  const readyMarker = path.join(targetDist, ".gear42-ready");
  const targetExecutable = path.join(targetDist, relativeExecutable);
  const markerValue = "gear42-electron-runtime-v4:" + version + "\n";
  if (
    fs.existsSync(readyMarker) &&
    fs.readFileSync(readyMarker, "utf8") === markerValue &&
    fs.existsSync(targetExecutable) &&
    fs.readFileSync(path.join(targetDist, "version"), "utf8").trim() === version
  )
    return { version, targetDist, executable: targetExecutable };

  fs.mkdirSync(runtimeRoot, { recursive: true, mode: 0o700 });
  fs.rmSync(targetDist, { recursive: true, force: true });
  fs.cpSync(sourceDist, targetDist, {
    recursive: true,
    dereference: false,
    preserveTimestamps: true,
  });
  rewriteInternalSymlinks(sourceDist, targetDist);
  if (!fs.existsSync(targetExecutable))
    throw new Error("Electron runtime copy is incomplete");
  fs.writeFileSync(readyMarker, markerValue, { mode: 0o600 });
  return { version, targetDist, executable: targetExecutable };
}

module.exports = { prepareRuntime, rewriteInternalSymlinks };
