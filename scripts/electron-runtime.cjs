const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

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

function fileHash(filePath) {
  const hash = crypto.createHash("sha256");
  const descriptor = fs.openSync(filePath, "r");
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  try {
    let bytesRead;
    while (
      (bytesRead = fs.readSync(descriptor, buffer, 0, buffer.length, null))
    )
      hash.update(buffer.subarray(0, bytesRead));
  } finally {
    fs.closeSync(descriptor);
  }
  return hash.digest("hex");
}

function runtimeManifest(root) {
  const realRoot = fs.realpathSync(root);
  const entries = [];
  function visit(directory) {
    for (const entry of fs
      .readdirSync(directory, { withFileTypes: true })
      .sort((left, right) => left.name.localeCompare(right.name))) {
      const absolute = path.join(directory, entry.name);
      const relative = path.relative(root, absolute).split(path.sep).join("/");
      if (relative === ".gear42-ready") continue;
      const stats = fs.lstatSync(absolute);
      // Windows does not preserve POSIX mode bits when copying distributions.
      const mode = process.platform === "win32" ? 0 : stats.mode & 0o777;
      if (entry.isSymbolicLink()) {
        const destination = fs.realpathSync(absolute);
        const internal = path.relative(realRoot, destination);
        const isInternal =
          internal === "" ||
          (!internal.startsWith(".." + path.sep) &&
            internal !== ".." &&
            !path.isAbsolute(internal));
        entries.push({
          path: relative,
          type: "symlink",
          mode,
          target: isInternal
            ? "internal:" + internal.split(path.sep).join("/")
            : "external:" + fs.readlinkSync(absolute),
        });
      } else if (entry.isDirectory()) {
        entries.push({ path: relative, type: "directory", mode });
        visit(absolute);
      } else if (entry.isFile()) {
        entries.push({
          path: relative,
          type: "file",
          mode,
          size: stats.size,
          sha256: fileHash(absolute),
        });
      } else {
        throw new Error(
          "Unsupported file in local Electron runtime: " + relative,
        );
      }
    }
  }
  visit(root);
  return entries;
}

function assertDistributionShape(sourceDist, relativeExecutable) {
  const required = [relativeExecutable, "version"];
  const appContents = path.join(sourceDist, "Electron.app", "Contents");
  if (fs.existsSync(path.join(appContents, "Resources"))) {
    required.push(
      "Electron.app/Contents/Resources/default_app.asar",
      "Electron.app/Contents/Resources/electron.icns",
      "Electron.app/Contents/Frameworks/Electron Framework.framework/Versions/Current/Electron Framework",
      "Electron.app/Contents/Frameworks/Electron Framework.framework/Versions/Current/Resources/icudtl.dat",
      "Electron.app/Contents/Frameworks/Electron Helper.app/Contents/MacOS/Electron Helper",
      "Electron.app/Contents/Frameworks/Electron Helper (GPU).app/Contents/MacOS/Electron Helper (GPU)",
      "Electron.app/Contents/Frameworks/Electron Helper (Renderer).app/Contents/MacOS/Electron Helper (Renderer)",
    );
  }
  for (const relative of required) {
    const candidate = path.join(sourceDist, relative);
    if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile())
      throw new Error("Local Electron distribution is incomplete: " + relative);
  }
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
  assertDistributionShape(sourceDist, relativeExecutable);

  const targetDist = path.join(runtimeRoot, "electron-" + version);
  const readyMarker = path.join(targetDist, ".gear42-ready");
  const targetExecutable = path.join(targetDist, relativeExecutable);
  if (fs.existsSync(readyMarker)) {
    try {
      const marker = JSON.parse(fs.readFileSync(readyMarker, "utf8"));
      if (
        marker.format === "gear42-electron-runtime-v5" &&
        marker.version === version &&
        JSON.stringify(marker.entries) ===
          JSON.stringify(runtimeManifest(targetDist)) &&
        fs.existsSync(targetExecutable) &&
        fs.readFileSync(path.join(targetDist, "version"), "utf8").trim() ===
          version
      )
        return { version, targetDist, executable: targetExecutable };
    } catch {}
  }

  fs.mkdirSync(runtimeRoot, { recursive: true, mode: 0o700 });
  const stagingDist =
    targetDist + ".staging-" + process.pid + "-" + crypto.randomUUID();
  try {
    fs.cpSync(sourceDist, stagingDist, {
      recursive: true,
      dereference: false,
      preserveTimestamps: true,
    });
    rewriteInternalSymlinks(sourceDist, stagingDist);
    const sourceEntries = runtimeManifest(sourceDist);
    const copiedEntries = runtimeManifest(stagingDist);
    if (JSON.stringify(sourceEntries) !== JSON.stringify(copiedEntries))
      throw new Error("Local Electron runtime copy failed integrity checks");
    fs.writeFileSync(
      path.join(stagingDist, ".gear42-ready"),
      JSON.stringify({
        format: "gear42-electron-runtime-v5",
        version,
        entries: copiedEntries,
      }) + "\n",
      { mode: 0o600 },
    );

    if (fs.existsSync(targetDist)) {
      const previousDist =
        targetDist + ".previous-" + Date.now() + "-" + crypto.randomUUID();
      fs.renameSync(targetDist, previousDist);
      try {
        fs.renameSync(stagingDist, targetDist);
      } catch (error) {
        fs.renameSync(previousDist, targetDist);
        throw error;
      }
    } else {
      fs.renameSync(stagingDist, targetDist);
    }
  } catch (error) {
    fs.rmSync(stagingDist, { recursive: true, force: true });
    throw error;
  }
  return { version, targetDist, executable: targetExecutable };
}

module.exports = { prepareRuntime, rewriteInternalSymlinks };
