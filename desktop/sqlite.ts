import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { Details, Repository, Snapshot, Locale, Theme } from "./service";
function connect(path: string, readOnly = false) {
  const db = new DatabaseSync(path, { readOnly });
  db.exec("PRAGMA foreign_keys=ON");
  return db;
}
function version(db: DatabaseSync) {
  return db.prepare("PRAGMA user_version").get()!.user_version;
}
function migrate(db: DatabaseSync, name: string) {
  if (version(db) !== 0) throw Error("Unexpected schema");
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(`
 CREATE TABLE catalog(singleton INTEGER PRIMARY KEY CHECK(singleton=1),name TEXT NOT NULL,locale TEXT NOT NULL CHECK(locale IN ('fr','en')),theme TEXT NOT NULL CHECK(theme IN ('dark','light','system'))) STRICT;
 CREATE TABLE family(id TEXT PRIMARY KEY,parent_id TEXT REFERENCES family(id),fr TEXT NOT NULL,en TEXT NOT NULL) STRICT;
 CREATE TABLE article(id TEXT PRIMARY KEY,code TEXT UNIQUE NOT NULL CHECK(length(trim(code))>0),name TEXT NOT NULL CHECK(length(trim(name))>0),family_id TEXT NOT NULL REFERENCES family(id)) STRICT;`);
    db.prepare("INSERT INTO catalog VALUES(1,?,'fr','dark')").run(name);
    const family = db.prepare("INSERT INTO family VALUES(?,?,?,?)");
    const article = db.prepare("INSERT INTO article VALUES(?,?,?,?)");
    const audio = randomUUID(),
      speakers = randomUUID(),
      backline = randomUUID();
    family.run(audio, null, "Sonorisation", "Sound");
    family.run(speakers, audio, "Enceintes", "Speakers");
    family.run(backline, null, "Backline", "Backline");
    article.run(randomUUID(), "DEMO-001", "L-Acoustics X8", speakers);
    article.run(randomUUID(), "DEMO-002", "Bass 42", backline);
    addDetails(db);
    db.exec(
      "UPDATE article SET impedance=8, net_kg=12 WHERE code='DEMO-001'; COMMIT",
    );
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
function addDetails(db: DatabaseSync) {
  db.exec(`ALTER TABLE article ADD COLUMN description TEXT NOT NULL DEFAULT '';
 ALTER TABLE article ADD COLUMN impedance REAL CHECK(impedance>=0);
 ALTER TABLE article ADD COLUMN net_kg REAL CHECK(net_kg>=0);
 PRAGMA user_version=2;`);
}
export class SQLite implements Repository {
  private db?: DatabaseSync;
  private id = "";
  constructor(private root: string) {
    mkdirSync(root, { recursive: true });
  }
  private path(id: string) {
    return join(this.root, id, "catalog.sqlite");
  }
  list() {
    return readdirSync(this.root, { withFileTypes: true }).flatMap((entry) => {
      const id = entry.name;
      if (!entry.isDirectory() || !/^\w{8}(-\w{4}){3}-\w{12}$/.test(id))
        return [];
      try {
        const db = connect(this.path(id), true);
        try {
          return [
            {
              id,
              name: String(db.prepare("SELECT name FROM catalog").get()!.name),
            },
          ];
        } finally {
          db.close();
        }
      } catch {
        return [{ id, name: "⚠ " + id }];
      }
    });
  }
  create(name: string) {
    const id = randomUUID();
    mkdirSync(join(this.root, id));
    mkdirSync(join(this.root, id, "media"));
    const db = connect(this.path(id));
    try {
      migrate(db, name);
    } finally {
      db.close();
    }
    return id;
  }
  open(id: string) {
    const db = connect(this.path(id));
    try {
      if (version(db) === 1) {
        db.exec("BEGIN IMMEDIATE");
        addDetails(db);
        db.exec("COMMIT");
      }
      if (version(db) !== 2) throw Error("Unsupported schema");
    } catch (error) {
      db.close();
      throw error;
    }
    this.close();
    this.db = db;
    this.id = id;
  }
  read() {
    const db = this.db!;
    return {
      id: this.id,
      ...db.prepare("SELECT name,locale,theme FROM catalog").get(),
      families: db.prepare("SELECT * FROM family").all(),
      articles: db.prepare("SELECT * FROM article ORDER BY code").all(),
    } as unknown as Snapshot;
  }
  update(id: string, data: Details) {
    this.db!.prepare(
      "UPDATE article SET name=?,description=?,impedance=?,net_kg=? WHERE id=?",
    ).run(data.name, data.description, data.impedance, data.net_kg, id);
  }
  preferences(locale: Locale, theme: Theme) {
    this.db!.prepare("UPDATE catalog SET locale=?,theme=?").run(locale, theme);
  }
  close() {
    this.db?.close();
    this.db = undefined;
  }
}
