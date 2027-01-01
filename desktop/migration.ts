import { seedAnswers } from "./answer-store";
import { seedUnits } from "./unit-store";
import { seedPresentation } from "./presentation-store";
import { DatabaseSync as DB } from "node:sqlite";
import { fieldIds } from "./presentation";
import { createHash, randomUUID } from "node:crypto";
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
const delta = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v3-v4.sql"),
  "utf8",
);

const dictionaryDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v4-v5.sql"),
  "utf8",
);
function installTechnical(db: DB) {
  db.function("new_uuid", () => randomUUID());
  db.exec(delta);
}

function structure(db: DB) {
  return db
    .prepare(
      "SELECT type,name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name",
    )
    .all();
}
const measuresDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v5-v6.sql"),
  "utf8",
);
const rulesDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v6-v7.sql"),
  "utf8",
);
const pdfDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v9-v10.sql"),
  "utf8",
);
const relationsDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v10-v11.sql"),
  "utf8",
);
const logisticsDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v11-v12.sql"),
  "utf8",
);
const plannerDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v12-v13.sql"),
  "utf8",
);
const enrichmentDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v13-v14.sql"),
  "utf8",
);
const discoveryDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v14-v15.sql"),
  "utf8",
);
const applicabilityDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v15-v16.sql"),
  "utf8",
);
const imageDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v8-v9.sql"),
  "utf8",
);
const answersDDL = readFileSync(
  join(__dirname, "../../docs/sql/migrate-v7-v8.sql"),
  "utf8",
);
function installUnits(db: DB) {
  db.exec(measuresDDL);
  seedUnits(db);
}
function seedDemoImpedanceRule(db: DB, article: string) {
  const family = db
    .prepare("SELECT family_id FROM article WHERE id=?")
    .get(article)?.family_id;
  const group = db
    .prepare(
      "SELECT group_id FROM group_label WHERE locale='fr' AND label='Électricité'",
    )
    .get()?.group_id;
  const unit = db
    .prepare(
      "SELECT unit_id FROM property_unit WHERE property_id=? AND version=1 AND quantity_id=(SELECT quantity_id FROM property_version WHERE property_id=? AND version=1) AND unit_id=(SELECT id FROM unit WHERE symbol='Ω' LIMIT 1)",
    )
    .get(fieldIds.impedance, fieldIds.impedance)?.unit_id;
  if (
    typeof family !== "string" ||
    typeof group !== "string" ||
    typeof unit !== "string"
  )
    throw Error("Missing demo impedance classification");
  const id = randomUUID();
  db.prepare("INSERT INTO property_rule VALUES(?,?,?,NULL,'add')").run(
    id,
    fieldIds.impedance,
    family,
  );
  db.prepare(
    "INSERT INTO rule_setting(rule_id,property_id,version,setting,group_id) VALUES(?,?,1,'group',?)",
  ).run(id, fieldIds.impedance, group);
  db.prepare(
    "INSERT INTO rule_setting(rule_id,property_id,version,setting,unit_id) VALUES(?,?,1,'unit',?)",
  ).run(id, fieldIds.impedance, unit);
  db.prepare(
    "INSERT INTO rule_setting(rule_id,property_id,version,setting,requirement) VALUES(?,?,1,'requirement','optional')",
  ).run(id, fieldIds.impedance);
}
function referenceSchemas() {
  const db = new DB(":memory:");
  try {
    db.exec(ddl);
    const v3 = structure(db);
    db.exec("BEGIN IMMEDIATE");
    installTechnical(db);
    db.exec("COMMIT");
    const v4 = structure(db);
    db.exec(dictionaryDDL);
    const v5 = structure(db);
    db.exec(measuresDDL);
    const v6 = structure(db);
    db.exec(rulesDDL);
    const v7 = structure(db);
    db.exec(answersDDL);
    const v8 = structure(db);
    db.exec(imageDDL);
    const v9 = structure(db);
    db.exec(pdfDDL);
    const v10 = structure(db);
    db.exec(relationsDDL);
    const v11 = structure(db);
    db.exec(logisticsDDL);
    const v12 = structure(db);
    db.exec(plannerDDL);
    const v13 = structure(db);
    db.exec(enrichmentDDL);
    const v14 = structure(db);
    db.exec(discoveryDDL);
    const v15 = structure(db);
    db.exec(applicabilityDDL);
    return {
      v3,
      v4,
      v5,
      v6,
      v7,
      v8,
      v9,
      v10,
      v11,
      v12,
      v13,
      v14,
      v15,
      v16: structure(db),
    };
  } finally {
    db.close();
  }
}
const schemas = referenceSchemas();

function validateStructure(
  db: DB,
  v: 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16,
) {
  check(db);
  equal(structure(db), schemas[`v${v}`]);
  if (!db.prepare("SELECT 1 FROM catalog WHERE singleton=1").get())
    throw Error("Missing catalog");
  if (v >= 6) {
    if (
      db
        .prepare(
          `SELECT 1 FROM unit u LEFT JOIN unit_scale s ON s.unit_id=u.id WHERE s.unit_id IS NULL LIMIT 1`,
        )
        .get()
    )
      throw Error("Missing unit scale");
    if (
      db
        .prepare(
          `SELECT 1 FROM property_version p LEFT JOIN numeric_policy n USING(property_id,version)
     WHERE p.kind IN ('integer','decimal') AND n.property_id IS NULL LIMIT 1`,
        )
        .get()
    )
      throw Error("Missing numeric policy");
  }
  if (v >= 4) {
    if (
      db
        .prepare(
          `SELECT 1 FROM property_occurrence o LEFT JOIN article_impedance i ON i.occurrence_id=o.id
      WHERE o.property_id=? AND i.cell_id IS NULL LIMIT 1`,
        )
        .get(fieldIds.impedance)
    )
      throw Error("Incomplete impedance");
    equal(
      db
        .prepare(
          `SELECT p.id,p.storage,u.code,c.factor,c.offset FROM technical_property p
      JOIN property_unit pu ON pu.property_id=p.id AND pu.version=1
      JOIN unit u ON u.id=pu.unit_id JOIN unit_conversion c ON c.unit_id=u.id AND c.version=1
      WHERE p.id IN (?,?) AND u.id=(SELECT reference_unit FROM quantity WHERE id=u.quantity_id) ORDER BY u.code`,
        )
        .all(fieldIds.impedance, fieldIds.net_kg)
        .map(Object.values),
      [
        [fieldIds.net_kg, "net_kg", "kg", 1, 0],
        [fieldIds.impedance, "technical", "ohm", 1, 0],
      ],
    );
  }
}

// Compare every legacy table, including raw journal and multilingual documents.
type Inventory = { digest: string; counts: Record<string, number> };
function inventory(
  db: DB,
  v: 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16,
  from: 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15,
  previous?: Inventory,
): Inventory {
  const counts: Record<string, number> = {};
  validateStructure(db, v);
  const hash = createHash("sha256");
  for (const { type, name } of schemas[`v${from}`]) {
    if (type !== "table") continue;
    const sql =
      name === "property_rule"
        ? "SELECT * FROM property_rule WHERE NOT (property_id='" +
          fieldIds.impedance +
          "' AND family_id IS NULL AND article_id IS NULL AND mode='add') ORDER BY rowid"
        : name === "rule_setting"
          ? "SELECT s.* FROM rule_setting s WHERE NOT EXISTS (SELECT 1 FROM property_rule r WHERE r.id=s.rule_id AND r.property_id='" +
            fieldIds.impedance +
            "' AND r.family_id IS NULL AND r.article_id IS NULL AND r.mode='add') ORDER BY s.rowid"
          : name === "rule_limits"
            ? "SELECT l.* FROM rule_limits l WHERE NOT EXISTS (SELECT 1 FROM property_rule r WHERE r.id=l.rule_id AND r.property_id='" +
              fieldIds.impedance +
              "' AND r.family_id IS NULL AND r.article_id IS NULL AND r.mode='add') ORDER BY l.rowid"
            : name === "brand" && v >= 14 && from < 14
              ? "SELECT id,name,short_code FROM brand ORDER BY rowid"
              : name === "article_measure" && v >= 10 && from === 3
                ? "SELECT m.article_id,i.impedance_ohm,m.net_kg,m.width_mm,m.height_mm,m.depth_mm,m.distributed_reason FROM article_measure m LEFT JOIN article_impedance i ON i.article_id=m.article_id ORDER BY m.rowid"
                : 'SELECT * FROM "' + name + '" ORDER BY rowid';
    hash.update(String(name));
    const key = String(name);
    // New reference units append rows. Compare the entire original prefix.
    const expanded = [
      "quantity",
      "quantity_label",
      "unit",
      "unit_label",
      "unit_conversion",
    ].includes(key);
    const limit = expanded && previous ? " LIMIT " + previous.counts[key] : "";
    counts[key] = 0;
    for (const row of db.prepare(sql + limit).iterate()) {
      counts[key]++;
      if (name === "image_asset") {
        const { thumbnail, preview, ...attributes } = row;
        hash.update(JSON.stringify(attributes));
        for (const blob of [thumbnail, preview]) {
          if (!(blob instanceof Uint8Array)) throw Error("Invalid image data");
          hash.update(String(blob.length) + ":");
          hash.update(blob);
        }
      } else hash.update(JSON.stringify(row));
    }
  }
  for (const name of ["family", "article"]) {
    for (const { id } of db.prepare("SELECT id FROM " + name).iterate())
      if (
        typeof id !== "string" ||
        !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)
      )
        throw Error("Invalid " + name + " UUID");
  }
  return { digest: hash.digest("hex"), counts };
}

function migrateDictionary(
  db: DB,
  baseline: Inventory,
  from: 3 | 4 | 5 | 6 | 7 | 8 | 9,
) {
  db.exec(
    "PRAGMA foreign_keys=ON; PRAGMA recursive_triggers=ON; BEGIN IMMEDIATE",
  );
  try {
    if (from === 3) installTechnical(db);
    if (from < 5) db.exec(dictionaryDDL);
    if (from < 6) installUnits(db);
    if (from < 7) db.exec(rulesDDL);
    if (from < 8) db.exec(answersDDL);
    if (from < 9) db.exec(imageDDL);
    db.exec(pdfDDL);
    equal(inventory(db, 10, from, baseline), baseline);
    db.exec("PRAGMA user_version=10; COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}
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
  return Number(db.prepare("PRAGMA user_version").get()!.user_version);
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
        "UPDATE article SET brand_id=?,model='X8',review_status='validated',last_validated_at=?,sku_reason=NULL WHERE internal_ref=1",
      ).run(brand, new Date().toISOString());
      const demoArticle = String(
        db.prepare("SELECT id FROM article WHERE internal_ref=1").get()!.id,
      );
      db.prepare(
        "INSERT INTO manufacturer_ref VALUES(?,?,?,?,?,'primary',?,NULL,NULL)",
      ).run(
        randomUUID(),
        demoArticle,
        brand,
        "X8",
        "X8",
        new Date().toISOString(),
      );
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
    installTechnical(db);
    db.exec(dictionaryDDL);
    installUnits(db);
    db.exec(rulesDDL);
    db.exec(answersDDL);
    db.exec(imageDDL);
    db.exec(pdfDDL);
    if (demo) {
      seedAnswers(db, String(s.rows[0].id));
      seedDemoImpedanceRule(db, String(s.rows[0].id));
    }
    for (const a of articles(db))
      record(db, a, batch, demo ? "create" : "migration");
    verify(db, s, demo);
    validateStructure(db, 10);
    db.exec("PRAGMA user_version=10; COMMIT");
    return s;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
function migrateRelations(db: DB) {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(relationsDDL);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}
function migrateLogistics(db: DB) {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(logisticsDDL);
    db.exec("COMMIT");
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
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
    if (
      n === 3 ||
      n === 4 ||
      n === 5 ||
      n === 6 ||
      n === 7 ||
      n === 8 ||
      n === 9 ||
      n === 10 ||
      n === 11 ||
      n === 12 ||
      n === 13 ||
      n === 14 ||
      n === 15 ||
      n === 16
    )
      validateStructure(db, n);
    else source(db);
    return n;
  });
  if (v === 16) return;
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
  let lockOpen = true;
  try {
    // Fold committed WAL pages into the database before copying or replacing it.
    if (
      lock.prepare("PRAGMA journal_mode=DELETE").get()?.journal_mode !==
      "delete"
    )
      throw Error("Catalog busy");
    lock.exec("BEGIN EXCLUSIVE");
    if (version(lock) !== v) throw Error("Catalog changed");
    const fromVersion = v >= 3 ? v : undefined;
    const snapshot = (db: DB) =>
      fromVersion !== undefined
        ? inventory(
            db,
            v as 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16,
            fromVersion as
              3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15,
          )
        : source(db);
    const baseline = snapshot(lock);
    cpSync(dir, backup, { recursive: true });
    const saved = join(backup, basename(path));
    equal(inspect(saved, snapshot), baseline);
    let converted: Source | undefined;
    if ("digest" in baseline) {
      copyFileSync(saved, candidate);
      const db = new DB(candidate);
      try {
        if (v < 10)
          migrateDictionary(db, baseline, v as 3 | 4 | 5 | 6 | 7 | 8 | 9);
        if (v < 11) migrateRelations(db);
        if (v < 12) migrateLogistics(db);
        if (v < 13) db.exec(plannerDDL);
        if (v < 14) db.exec(enrichmentDDL);
        if (v < 15) db.exec(discoveryDDL);
        if (v < 16) db.exec(applicabilityDDL);
      } finally {
        db.close();
      }
    } else {
      copyFileSync(saved, clone);
      const src = new DB(clone);
      try {
        if (v === 1) {
          src.exec("BEGIN IMMEDIATE");
          addDetails(src);
          src.exec("COMMIT");
        }
        const db = new DB(candidate);
        try {
          converted = populate(db, src);
          migrateRelations(db);
          migrateLogistics(db);
          db.exec(plannerDDL);
          db.exec(enrichmentDDL);
          db.exec(discoveryDDL);
          db.exec(applicabilityDDL);
        } finally {
          db.close();
        }
      } finally {
        src.close();
      }
    }
    const validate = (db: DB) => {
      equal(version(db), 16);
      if ("digest" in baseline) {
        equal(
          inventory(
            db,
            16,
            fromVersion as
              3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15,
            baseline,
          ),
          baseline,
        );
        articles(db);
      } else {
        validateStructure(db, 16);
        if (!converted) throw Error("Missing legacy snapshot");
        verify(db, converted);
      }
    };
    const counts = lock
      .prepare(
        "SELECT (SELECT count(*) FROM article) articles,(SELECT count(*) FROM family) families",
      )
      .get()!;
    inspect(candidate, validate);
    linkSync(path, original);
    writeFileSync(marker, work, { flag: "wx", flush: true });
    // Windows does not allow replacing a database file while SQLite holds it open.
    // The marker keeps cooperating Gear42 processes from opening it during the swap.
    lock.exec("ROLLBACK");
    lock.close();
    lockOpen = false;
    try {
      renameSync(candidate, path);
      inspect(path, validate);
      writeFileSync(
        join(work, "report.json"),
        JSON.stringify({
          from: v,
          to: 16,
          ...counts,
          verified: true,
        }),
      );
      unlinkSync(marker);
    } catch (error) {
      if (!existsSync(candidate)) {
        if (existsSync(path)) unlinkSync(path);
        renameSync(original, path);
      }
      equal(inspect(path, snapshot), baseline);
      unlinkSync(marker);
      throw error;
    }
  } finally {
    if (lockOpen) lock.close();
  }
}
