import { seedPresentation } from "./presentation-store";
import { DatabaseSync as DB } from "node:sqlite";
import { randomUUID } from "node:crypto";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  statfsSync,
  lstatSync,
  statSync,
  readdirSync,
  writeFileSync,
  unlinkSync,
  linkSync,
} from "node:fs";
import { join, dirname, basename } from "node:path";
import { deepStrictEqual as equal } from "node:assert";
import {
  articles,
  body,
  families,
  keyword,
  record,
  terms,
} from "./identification";

const ddl = readFileSync(
  join(__dirname, "../../docs/sql/catalog-v3.sql"),
  "utf8",
);
export function addDetails(db: DB) {
  db.exec(`ALTER TABLE article ADD COLUMN description TEXT NOT NULL DEFAULT '';
 ALTER TABLE article ADD COLUMN impedance REAL CHECK(impedance>=0);
 ALTER TABLE article ADD COLUMN net_kg REAL CHECK(net_kg>=0);
 PRAGMA user_version=2;`);
}
function check(db: DB) {
  if (
    db.prepare("PRAGMA integrity_check").get()?.integrity_check !== "ok" ||
    db.prepare("PRAGMA foreign_key_check").get()
  )
    throw Error("Invalid SQLite catalog");
}
function version(db: DB) {
  return db.prepare("PRAGMA user_version").get()!.user_version;
}
function inspect<T>(path: string, fn: (db: DB) => T) {
  const db = new DB(path, { readOnly: true });
  try {
    return fn(db);
  } finally {
    db.close();
  }
}
function source(db: DB) {
  check(db);
  const v = version(db);
  if (v !== 1 && v !== 2) throw Error("Unsupported schema");
  const expected = {
    catalog: ["singleton", "name", "locale", "theme"],
    family: ["id", "parent_id", "fr", "en"],
    article: [
      "id",
      "code",
      "name",
      "family_id",
      ...(v === 2 ? ["description", "impedance", "net_kg"] : []),
    ],
  };
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all();
  equal(
    tables.map((t) => t.name),
    Object.keys(expected).sort(),
  );
  for (const [name, columns] of Object.entries(expected))
    equal(
      db
        .prepare("SELECT name FROM pragma_table_info(?)")
        .all(name)
        .map((c) => c.name),
      columns,
    );
  const [catalog, ...extra] = db.prepare("SELECT * FROM catalog").all();
  if (!catalog || extra.length || catalog.singleton !== 1)
    throw Error("Invalid catalog");
  const tree = db.prepare("SELECT * FROM family ORDER BY rowid").all();
  const rows = db
    .prepare("SELECT * FROM article ORDER BY code COLLATE BINARY,id")
    .all();
  const keys = new Set<string>();
  const valid = (id: unknown) =>
    typeof id === "string" &&
    /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);
  const parents = new Map(tree.map((f) => [f.id, f.parent_id]));
  for (const f of tree) {
    if (
      !valid(f.id) ||
      typeof f.fr !== "string" ||
      !f.fr.trim() ||
      typeof f.en !== "string" ||
      !f.en.trim()
    )
      throw Error("Invalid family " + f.id);
    const seen = new Set();
    for (let p = f.id; p !== null; p = parents.get(p)!) {
      if (seen.has(p) || !parents.has(p))
        throw Error("Invalid hierarchy " + f.id);
      seen.add(p);
    }
  }
  for (const r of rows) {
    const key = String(r.code).trim().normalize("NFC");
    if (
      !valid(r.id) ||
      !parents.has(r.family_id) ||
      typeof r.name !== "string" ||
      !r.name.trim() ||
      typeof r.code !== "string" ||
      !key ||
      keys.has(key)
    )
      throw Error("Invalid or duplicate article " + r.id);
    keys.add(key);
    for (const n of [r.net_kg, r.impedance])
      if (n != null && (!Number.isFinite(n) || Number(n) < 0))
        throw Error("Invalid measurement " + r.id);
  }
  return { catalog, tree, rows };
}
type Source = ReturnType<typeof source>;
function verify(db: DB, s: Source, demo = false) {
  check(db);
  const c = db.prepare("SELECT * FROM catalog").get()!;
  equal(
    [c.name, c.locale, c.theme, c.reference_locale, c.next_ref],
    [
      s.catalog.name,
      s.catalog.locale,
      s.catalog.theme,
      "fr",
      s.rows.length + 1,
    ],
  );
  equal(families(db), s.tree);
  const result = articles(db);
  equal(result.length, s.rows.length);
  const query = db.prepare(
    "SELECT field,term FROM search_term WHERE article_id=? ORDER BY field,term",
  );
  const journal = db.prepare(
    "SELECT changes FROM article_revision WHERE article_id=? AND revision=1 AND origin=?",
  );
  result.forEach((a, i) => {
    const r = s.rows[i];
    equal(
      [
        a.id,
        a.code,
        a.name,
        a.family_id,
        a.description,
        a.impedance,
        a.net_kg,
        a.identification.reference,
        a.identification.review,
      ],
      [
        r.id,
        r.code,
        r.name,
        r.family_id,
        demo && !i ? a.description : r.description,
        r.impedance,
        r.net_kg,
        String(i + 1).padStart(6, "0"),
        demo && !i ? 2 : 0,
      ],
    );
    equal(
      JSON.parse(
        String(journal.get(a.id, demo ? "create" : "migration")!.changes),
      ).events[0].after,
      a,
    );
    equal(
      query
        .all(a.id)
        .map((x) => JSON.stringify(x))
        .sort(),
      terms(a)
        .map((x) => JSON.stringify(x))
        .sort(),
    );
  });
  equal(
    db.prepare("SELECT count(*) n FROM code_history").get()!.n,
    result.length,
  );
  equal(
    db.prepare("SELECT count(*) n FROM article_code").get()!.n,
    result.length,
  );
}
export function populate(db: DB, src: DB, demo = false) {
  const s = source(src);
  const batch = randomUUID();
  const end = ddl.lastIndexOf("PRAGMA user_version=3;");
  if (end < 0) throw Error("Invalid schema script");
  db.exec(ddl.slice(0, end));
  try {
    const c = s.catalog;
    db.prepare(
      "INSERT INTO catalog(singleton,name,locale,theme,next_ref) VALUES(1,?,?,?,?)",
    ).run(c.name, c.locale, c.theme, s.rows.length + 1);
    keyword(db, 0);
    keyword(db, 1);
    s.tree.forEach((f, i) => {
      db.prepare("INSERT INTO family(id,position) VALUES(?,?)").run(f.id, i);
      db.prepare("INSERT INTO family_label VALUES(?,'fr',?),(?,'en',?)").run(
        f.id,
        f.fr,
        f.id,
        f.en,
      );
    });
    for (const f of s.tree)
      if (f.parent_id)
        db.prepare("UPDATE family SET parent_id=? WHERE id=?").run(
          f.parent_id,
          f.id,
        );
    s.rows.forEach((r, i) => {
      const key = String(r.code).trim().normalize("NFC");
      db.prepare(
        "INSERT INTO article(id,internal_ref,code_key,name,family_id,kind) VALUES(?,?,?,?,?,'equipment')",
      ).run(r.id, i + 1, key, r.name, r.family_id);
      db.prepare("INSERT INTO article_code VALUES(?,?,?)").run(
        key,
        r.id,
        r.code,
      );
      db.prepare(
        "INSERT INTO article_measure(article_id,net_kg,impedance_ohm) VALUES(?,?,?)",
      ).run(r.id, r.net_kg, r.impedance);
      if (r.description)
        db.prepare("INSERT INTO description VALUES(?,'detailed',?,1)").run(
          r.id,
          body(String(r.description)),
        );
    });
    if (demo) {
      seedPresentation(db, String(s.rows[0].id));
      const brand = randomUUID(),
        sourceId = randomUUID();
      db.prepare("INSERT INTO brand VALUES(?,'L-Acoustics','LA')").run(brand);
      db.prepare(
        "UPDATE article SET brand_id=?,model='X8',review_status='validated',last_validated_at=?,sku_reason='none' WHERE internal_ref=1",
      ).run(brand, new Date().toISOString());
      db.exec(
        "UPDATE article_measure SET width_mm=250,height_mm=424,depth_mm=264 WHERE article_id=(SELECT id FROM article WHERE internal_ref=1)",
      );
      db.prepare(
        "INSERT INTO external_source VALUES(?,'other','Studio 42')",
      ).run(sourceId);
      db.prepare(
        "INSERT INTO external_ref SELECT ?,id,?,'004587',NULL,NULL,'active' FROM article WHERE internal_ref=1",
      ).run(randomUUID(), sourceId);
    }
    for (const a of articles(db))
      record(db, a, batch, demo ? "create" : "migration");
    verify(db, s, demo);
    db.exec("PRAGMA user_version=3; COMMIT");
    return s;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
function size(path: string): number {
  const info = lstatSync(path, { bigint: true });
  if (info.isSymbolicLink() || (!info.isFile() && !info.isDirectory()))
    throw Error("Unsupported backup entry");
  return info.isDirectory()
    ? readdirSync(path).reduce((sum, name) => sum + size(join(path, name)), 0)
    : Number(info.size);
}
export function upgrade(path: string) {
  const marker = path + ".pending";
  if (existsSync(marker)) throw Error("Interrupted migration: " + marker);
  if (
    lstatSync(path).isSymbolicLink() ||
    lstatSync(dirname(path)).isSymbolicLink()
  )
    throw Error("Unsupported catalog link");
  const v = inspect(path, (db) => {
    const n = version(db);
    if (n === 3) {
      check(db);
      db.prepare("SELECT code FROM article_directory LIMIT 1").get();
    } else source(db);
    return n;
  });
  if (v === 3) return;
  const dir = dirname(path);
  const fs = statfsSync(dir);
  if (fs.bavail * fs.bsize < size(dir) + statSync(path).size * 4 + 1048576)
    throw Error("Insufficient space");
  const work = mkdtempSync(
    join(dirname(dir), ".migration-" + basename(dir) + "-"),
  );
  const backup = join(work, "backup");
  const candidate = join(work, "candidate.sqlite");
  const clone = join(work, "source.sqlite");
  const original = join(work, "original.sqlite");
  const lock = new DB(path);
  try {
    // Fold committed WAL pages into the database before copying or replacing it.
    if (
      lock.prepare("PRAGMA journal_mode=DELETE").get()?.journal_mode !==
      "delete"
    )
      throw Error("Catalog busy");
    lock.exec("BEGIN EXCLUSIVE");
    if (version(lock) !== v) throw Error("Catalog changed");
    const baseline = source(lock);
    cpSync(dir, backup, { recursive: true });
    const saved = join(backup, basename(path));
    equal(inspect(saved, source), baseline);
    copyFileSync(saved, clone);
    const src = new DB(clone);
    let data: Source;
    try {
      if (v === 1) {
        src.exec("BEGIN IMMEDIATE");
        addDetails(src);
        src.exec("COMMIT");
      }
      const db = new DB(candidate);
      try {
        data = populate(db, src);
      } finally {
        db.close();
      }
    } finally {
      src.close();
    }
    const validate = (db: DB) => {
      equal(version(db), 3);
      verify(db, data);
    };
    inspect(candidate, validate);
    linkSync(path, original);
    writeFileSync(marker, work, { flag: "wx", flush: true });
    try {
      renameSync(candidate, path);
      inspect(path, validate);
      writeFileSync(
        join(work, "report.json"),
        JSON.stringify({
          from: v,
          to: 3,
          articles: data.rows.length,
          families: data.tree.length,
          verified: true,
        }),
      );
      unlinkSync(marker);
    } catch (error) {
      if (!existsSync(candidate)) renameSync(original, path);
      lock.exec("ROLLBACK");
      equal(inspect(path, source), baseline);
      unlinkSync(marker);
      throw error;
    }
  } finally {
    lock.close();
  }
}
