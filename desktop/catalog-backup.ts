import { createHash, randomUUID } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  closeSync,
  openSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";

const format = "gear42.catalog-backup/1" as const;
const maxManifestBytes = 2 * 1024 * 1024;
const maxFiles = 10_000;
const maxTotalBytes = 10 * 1024 * 1024 * 1024;
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

type FileEntry = { path: string; size: number; sha256: string };
type Manifest = {
  format: typeof format;
  catalogId: string;
  catalogName: string;
  createdAt: string;
  appVersion: string;
  schemaVersion: number;
  files: FileEntry[];
};

function digest(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

function fileEntry(path: string, bytes: Uint8Array): FileEntry {
  return { path, size: bytes.byteLength, sha256: digest(bytes) };
}

function fileEntryFromPath(path: string, filePath: string): FileEntry {
  const size = lstatSync(filePath).size;
  const descriptor = openSync(filePath, "r");
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  const hash = createHash("sha256");
  try {
    let position = 0;
    while (position < size) {
      const length = readSync(
        descriptor,
        buffer,
        0,
        Math.min(buffer.length, size - position),
        position,
      );
      if (length === 0) throw Error("Backup file changed during verification");
      hash.update(buffer.subarray(0, length));
      position += length;
    }
    if (lstatSync(filePath).size !== size)
      throw Error("Backup file changed during verification");
    return { path, size, sha256: hash.digest("hex") };
  } finally {
    closeSync(descriptor);
  }
}

function relativePath(path: string) {
  const normalized = path.split(sep).join("/");
  if (
    !normalized ||
    normalized.startsWith("/") ||
    normalized.includes("\\") ||
    normalized
      .split("/")
      .some((part) => !part || part === "." || part === "..") ||
    !(normalized === "catalog.sqlite" || normalized.startsWith("media/"))
  )
    throw Error("Invalid backup path");
  return normalized;
}

function collectAndCopy(source: string, destination: string, prefix: string) {
  const entries: FileEntry[] = [];
  let total = 0;
  if (!existsSync(source)) return entries;
  const rootStat = lstatSync(source);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink())
    throw Error("Invalid media directory");
  mkdirSync(destination, { recursive: true });
  const walk = (from: string, to: string, relativePrefix: string) => {
    for (const entry of readdirSync(from, { withFileTypes: true }).sort(
      (a, b) => a.name.localeCompare(b.name, "en"),
    )) {
      const input = join(from, entry.name);
      const output = join(to, entry.name);
      const itemStat = lstatSync(input);
      if (itemStat.isSymbolicLink())
        throw Error("Backup does not allow symbolic links");
      if (itemStat.isDirectory()) {
        mkdirSync(output);
        walk(input, output, `${relativePrefix}/${entry.name}`);
      } else if (itemStat.isFile()) {
        const path = relativePath(`${relativePrefix}/${entry.name}`);
        total += itemStat.size;
        if (total > maxTotalBytes) throw Error("Backup exceeds size limit");
        copyFileSync(input, output);
        entries.push(fileEntryFromPath(path, output));
      } else throw Error("Backup does not allow special files");
      if (entries.length > maxFiles)
        throw Error("Backup contains too many files");
    }
  };
  walk(source, destination, prefix);
  return entries;
}

function actualFiles(root: string) {
  const paths: string[] = [];
  const walk = (directory: string, prefix: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (prefix === "" && entry.name === "manifest.json") continue;
      const full = join(directory, entry.name);
      const stat = lstatSync(full);
      if (stat.isSymbolicLink())
        throw Error("Backup does not allow symbolic links");
      if (stat.isDirectory())
        walk(full, prefix ? `${prefix}/${entry.name}` : entry.name);
      else if (stat.isFile())
        paths.push(
          relativePath(prefix ? `${prefix}/${entry.name}` : entry.name),
        );
      else throw Error("Backup does not allow special files");
      if (paths.length > maxFiles)
        throw Error("Backup contains too many files");
    }
  };
  walk(root, "");
  return paths.sort();
}

function validateManifest(value: unknown): Manifest {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid backup manifest");
  const manifest = value as Partial<Manifest>;
  if (
    manifest.format !== format ||
    typeof manifest.catalogId !== "string" ||
    !uuid.test(manifest.catalogId) ||
    typeof manifest.catalogName !== "string" ||
    !manifest.catalogName.trim() ||
    manifest.catalogName.length > 120 ||
    typeof manifest.createdAt !== "string" ||
    !Number.isFinite(Date.parse(manifest.createdAt)) ||
    typeof manifest.appVersion !== "string" ||
    manifest.appVersion.length > 32 ||
    !Number.isSafeInteger(manifest.schemaVersion) ||
    manifest.schemaVersion !== 16 ||
    !Array.isArray(manifest.files) ||
    manifest.files.length < 1 ||
    manifest.files.length > maxFiles
  )
    throw Error("Invalid backup manifest");
  const seen = new Set<string>();
  let total = 0;
  for (const entry of manifest.files) {
    if (
      !entry ||
      typeof entry.path !== "string" ||
      relativePath(entry.path) !== entry.path ||
      seen.has(entry.path) ||
      !Number.isSafeInteger(entry.size) ||
      entry.size < 0 ||
      entry.size > maxTotalBytes ||
      typeof entry.sha256 !== "string" ||
      !/^[\da-f]{64}$/.test(entry.sha256)
    )
      throw Error("Invalid backup file record");
    seen.add(entry.path);
    total += entry.size;
    if (total > maxTotalBytes) throw Error("Backup exceeds size limit");
  }
  if (!seen.has("catalog.sqlite")) throw Error("Backup database is missing");
  return manifest as Manifest;
}

function inspectDatabase(path: string, expectedName: string) {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    if (
      Number(database.prepare("PRAGMA user_version").get()!.user_version) !== 16
    )
      throw Error("Unsupported backup schema");
    if (
      database.prepare("PRAGMA integrity_check").get()!.integrity_check !== "ok"
    )
      throw Error("Backup database integrity check failed");
    if (database.prepare("PRAGMA foreign_key_check").get())
      throw Error("Backup database has foreign key violations");
    const row = database
      .prepare("SELECT name FROM catalog WHERE singleton=1")
      .get();
    if (!row || row.name !== expectedName)
      throw Error("Backup catalog identity mismatch");
  } finally {
    database.close();
  }
}

function verifyFileList(root: string, files: FileEntry[]) {
  const expected = files.map((item) => item.path).sort();
  const actual = actualFiles(root);
  if (
    actual.length !== expected.length ||
    actual.some((path, index) => path !== expected[index])
  )
    throw Error("Backup file list mismatch");
  let total = 0;
  for (const entry of files) {
    const actual = fileEntryFromPath(
      entry.path,
      join(root, ...entry.path.split("/")),
    );
    if (actual.size !== entry.size || actual.sha256 !== entry.sha256)
      throw Error(`Backup file verification failed: ${entry.path}`);
    total += actual.size;
    if (total > maxTotalBytes) throw Error("Backup exceeds size limit");
  }
}

export function createCatalogBackup(
  parent: string,
  database: Uint8Array,
  mediaDirectory: string,
  metadata: {
    catalogId: string;
    catalogName: string;
    appVersion: string;
    schemaVersion: number;
  },
) {
  if (!uuid.test(metadata.catalogId) || metadata.schemaVersion !== 16)
    throw Error("Unsupported catalog backup source");
  const destinationParent = resolve(parent);
  const timestamp = new Date().toISOString().replaceAll(":", "-");
  const base = `Gear42-${metadata.catalogId}-${timestamp}`;
  let destination = join(destinationParent, base);
  for (let suffix = 1; existsSync(destination); suffix++)
    destination = join(destinationParent, `${base}-${suffix}`);
  const temporary = join(destinationParent, `.${base}.tmp-${randomUUID()}`);
  mkdirSync(temporary, { recursive: false });
  try {
    writeFileSync(join(temporary, "catalog.sqlite"), database, { flag: "wx" });
    const files = [fileEntry("catalog.sqlite", database)];
    files.push(
      ...collectAndCopy(mediaDirectory, join(temporary, "media"), "media"),
    );
    const manifest: Manifest = {
      format,
      catalogId: metadata.catalogId,
      catalogName: metadata.catalogName,
      createdAt: new Date().toISOString(),
      appVersion: metadata.appVersion,
      schemaVersion: metadata.schemaVersion,
      files,
    };
    writeFileSync(
      join(temporary, "manifest.json"),
      JSON.stringify(manifest, null, 2) + "\n",
      { flag: "wx" },
    );
    verifyFileList(temporary, manifest.files);
    inspectDatabase(join(temporary, "catalog.sqlite"), metadata.catalogName);
    renameSync(temporary, destination);
    return destination;
  } catch (error) {
    rmSync(temporary, { recursive: true, force: true });
    throw error;
  }
}

export function verifyCatalogBackup(directory: string) {
  const root = resolve(directory);
  const stat = lstatSync(root);
  if (!stat.isDirectory() || stat.isSymbolicLink())
    throw Error("Invalid backup directory");
  const manifestPath = join(root, "manifest.json");
  const manifestStat = lstatSync(manifestPath);
  if (
    !manifestStat.isFile() ||
    manifestStat.isSymbolicLink() ||
    manifestStat.size > maxManifestBytes
  )
    throw Error("Invalid backup manifest file");
  const manifest = validateManifest(
    JSON.parse(readFileSync(manifestPath, "utf8")),
  );
  verifyFileList(root, manifest.files);
  inspectDatabase(join(root, "catalog.sqlite"), manifest.catalogName);
  return manifest;
}

export function restoreCatalogBackup(directory: string, catalogsRoot: string) {
  const manifest = verifyCatalogBackup(directory);
  mkdirSync(catalogsRoot, { recursive: true });
  const id = randomUUID();
  const temporary = join(catalogsRoot, `.${id}.restore-${randomUUID()}`);
  const destination = join(catalogsRoot, id);
  mkdirSync(temporary, { recursive: false });
  try {
    copyFileSync(
      join(directory, "catalog.sqlite"),
      join(temporary, "catalog.sqlite"),
    );
    const sourceMedia = join(directory, "media");
    if (existsSync(sourceMedia))
      collectAndCopy(sourceMedia, join(temporary, "media"), "media");
    verifyFileList(temporary, manifest.files);
    inspectDatabase(join(temporary, "catalog.sqlite"), manifest.catalogName);
    if (existsSync(destination))
      throw Error("Catalog restore destination already exists");
    renameSync(temporary, destination);
    return { id, name: manifest.catalogName };
  } catch (error) {
    rmSync(temporary, { recursive: true, force: true });
    throw error;
  }
}
