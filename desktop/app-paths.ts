import { app } from "electron";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

export function packagedUserDataPath(appData: string): string {
  return join(appData, "Gear42", "Packaged");
}

export function packagedSessionDataPath(appData: string): string {
  return join(packagedUserDataPath(appData), "Session");
}

const qualificationPathNames = [
  "appData",
  "userData",
  "sessionData",
  "cache",
  "temp",
  "logs",
] as const;

function prospectivePath(value: string) {
  const requested = resolve(value);
  let ancestor = requested;
  while (!existsSync(ancestor)) {
    const parent = resolve(ancestor, "..");
    if (parent === ancestor) throw Error("Path has no existing ancestor");
    ancestor = parent;
  }
  return resolve(realpathSync(ancestor), relative(ancestor, requested));
}

function overlaps(left: string, right: string) {
  const a = prospectivePath(left),
    b = prospectivePath(right);
  const contains = (parent: string, child: string) => {
    const path = relative(parent, child);
    return (
      path === "" ||
      (path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path))
    );
  };
  return contains(a, b) || contains(b, a);
}

export type QualificationPaths = Record<
  (typeof qualificationPathNames)[number],
  string
>;

export function validateQualificationRoot(
  requestedRoot: string,
  productionPaths: Partial<QualificationPaths>,
) {
  if (!isAbsolute(requestedRoot))
    throw Error("Qualification directory must be an absolute path");
  const requested = resolve(requestedRoot);
  const candidate = prospectivePath(requested);
  if (candidate === sep || candidate === resolve(process.env.HOME ?? "/"))
    throw Error("Unsafe qualification directory");
  for (const name of qualificationPathNames) {
    const production = productionPaths[name];
    if (production && overlaps(candidate, production))
      throw Error(`Qualification directory overlaps production ${name}`);
  }
  mkdirSync(requested, { recursive: true, mode: 0o700 });
  const root = realpathSync(requested);
  if (root !== candidate)
    throw Error("Qualification path changed while it was being prepared");
  return root;
}

export function qualificationPathInside(value: string, root: string) {
  if (!isAbsolute(value)) return false;
  try {
    const path = relative(prospectivePath(root), prospectivePath(value));
    return (
      path === "" ||
      (path !== ".." && !path.startsWith(`..${sep}`) && !isAbsolute(path))
    );
  } catch {
    return false;
  }
}

export function configureQualification(
  requestedRoot: string,
  productionPaths: Partial<QualificationPaths>,
  details: { version: string; revision: string; schema: number },
) {
  const root = validateQualificationRoot(requestedRoot, productionPaths);
  const paths = Object.fromEntries(
    qualificationPathNames.map((name) => [name, join(root, "electron", name)]),
  ) as QualificationPaths;
  for (const path of Object.values(paths))
    mkdirSync(path, { recursive: true, mode: 0o700 });
  for (const [name, path] of Object.entries(paths)) {
    const observed = realpathSync(path);
    if (observed !== path || relative(root, observed).startsWith(`..${sep}`))
      throw Error(`Qualification path escaped its root: ${name}`);
  }
  const setPath = (name: string, value: string) =>
    app.setPath(name as Parameters<typeof app.setPath>[0], value);
  const getPath = (name: string) =>
    app.getPath(name as Parameters<typeof app.getPath>[0]);
  setPath("appData", paths.appData);
  setPath("userData", paths.userData);
  setPath("sessionData", paths.sessionData);
  setPath("cache", paths.cache);
  setPath("temp", paths.temp);
  setPath("logs", paths.logs);
  const manifest = {
    sessionId: root.split(sep).at(-1),
    createdAt: new Date().toISOString(),
    launchCount: 1,
    lastLaunchAt: new Date().toISOString(),
    applicationVersion: details.version,
    gitRevision: details.revision || "unknown",
    schemaVersion: details.schema,
    platform: process.platform,
    architecture: process.arch,
    nodeVersion: process.versions.node,
    electronVersion: process.versions.electron ?? "unknown",
    configuredPaths: paths,
    nativeTemporaryDirectory: process.env.TMPDIR ?? process.env.TMP ?? null,
    observedPaths: Object.fromEntries(
      qualificationPathNames.map((name) => [name, getPath(name)]),
    ),
    providers: "disabled; local deterministic fixtures only",
    isolation: "passed",
    limitations: [
      "macOS system services and operating-system temporary files outside Electron app paths are not controlled by Gear42",
      "the Electron development runtime may be shared; it contains no catalogue or user preference data",
    ],
  };
  const target = join(root, "isolation.json");
  let contents = manifest;
  if (existsSync(target)) {
    const info = lstatSync(target);
    if (!info.isFile() || info.isSymbolicLink())
      throw Error("Qualification manifest is not a regular file");
    const previous = JSON.parse(
      readFileSync(target, "utf8"),
    ) as typeof manifest;
    if (
      previous.sessionId !== manifest.sessionId ||
      previous.schemaVersion !== manifest.schemaVersion ||
      JSON.stringify(previous.configuredPaths) !==
        JSON.stringify(manifest.configuredPaths)
    )
      throw Error(
        "Qualification manifest does not match the requested session",
      );
    contents = {
      ...previous,
      launchCount: (previous.launchCount ?? 1) + 1,
      lastLaunchAt: manifest.lastLaunchAt,
    };
  }
  const temporary = `${target}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(contents, null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
  renameSync(temporary, target);
  return { root, paths };
}
