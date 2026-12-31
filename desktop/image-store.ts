import { createHash, randomUUID } from "node:crypto";
import {
  lstatSync,
  openSync,
  closeSync,
  fsyncSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  mkdirSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import type { DatabaseSync as DB } from "node:sqlite";
import type { Photo } from "./service";

const limit = 16 * 1024 * 1024;
export function original(path: string) {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.size > limit) throw Error("Invalid image file");
  const bytes = readFileSync(path);
  if (
    !bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) &&
    bytes.readUInt16BE(0) !== 0xffd8
  )
    throw Error("Expected JPEG or PNG");
  return bytes;
}
const digest = (bytes: Buffer) =>
  createHash("sha256").update(bytes).digest("hex");
export function asset(bytes: Buffer, thumbnail: Buffer, preview: Buffer) {
  return { id: randomUUID(), hash: digest(bytes), bytes, thumbnail, preview };
}
export type Asset = ReturnType<typeof asset>;
export const url = (data: Uint8Array) =>
  "data:image/jpeg;base64," + Buffer.from(data).toString("base64");
export function readPhoto(db: DB, id: string) {
  return db
    .prepare(
      "SELECT i.id,i.hash,a.source,a.credit,a.rights FROM article_image a JOIN image_asset i ON i.id=a.asset_id WHERE a.article_id=?",
    )
    .get(id) as Photo | undefined;
}
function location(dir: string, id: string) {
  if (
    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ||
    !lstatSync(dir).isDirectory()
  )
    throw Error("Invalid media location");
  return join(dir, id + ".original");
}
export function renderPhoto(
  db: DB,
  dir: string,
  p: Photo,
  size: "thumbnail" | "preview",
  verified?: Map<string, string>,
) {
  try {
    const path = location(dir, p.id);
    const stat = lstatSync(path);
    if (!stat.isFile()) return;
    const stamp = [p.hash, stat.size, stat.ino, stat.ctimeMs].join("/");
    if (verified?.get(p.id) !== stamp) {
      if (digest(original(path)) !== p.hash) return;
      verified?.set(p.id, stamp);
    }
    const data = db
      .prepare(
        "SELECT " + size + " AS data FROM image_asset WHERE id=? AND hash=?",
      )
      .get(p.id, p.hash)?.data;
    if (data instanceof Uint8Array && data.length) return url(data);
  } catch {
    return;
  }
}
export function storePhoto(
  db: DB,
  dir: string,
  id: string,
  p: Photo | null,
  pending?: Asset,
) {
  if (p === null) {
    db.prepare("DELETE FROM article_image WHERE article_id=?").run(id);
    return;
  }
  if (
    [p.source, p.credit].some((s) => typeof s !== "string" || s.length > 500) ||
    !["allowed", "unknown", "denied"].includes(p.rights)
  )
    throw Error("Invalid image metadata");
  const fresh = pending && pending.id === p.id && pending.hash === p.hash;
  if (fresh) {
    db.prepare("INSERT INTO image_asset VALUES(?,?,?,?,?)").run(
      p.id,
      id,
      p.hash,
      pending.thumbnail,
      pending.preview,
    );
  } else if (
    !db
      .prepare(
        "SELECT 1 FROM image_asset WHERE id=? AND hash=? AND article_id=?",
      )
      .get(p.id, p.hash, id)
  )
    throw Error("Unknown asset");
  db.prepare("INSERT OR REPLACE INTO article_image VALUES(?,?,?,?,?)").run(
    id,
    p.id,
    p.source,
    p.credit,
    p.rights,
  );
  if (fresh) {
    if (!existsSync(dir)) mkdirSync(dir);
    const path = location(dir, p.id);
    const fd = openSync(path, "wx", 0o600);
    try {
      try {
        writeFileSync(fd, pending.bytes);
        fsyncSync(fd);
      } finally {
        closeSync(fd);
      }
    } catch (error) {
      unlinkSync(path);
      throw error;
    }
    return () => unlinkSync(path);
  }
}
