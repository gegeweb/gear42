import { search, rebuildSearch } from "./search-sqlite";
import type { SearchQuery } from "./search";
import { applyArticleAction } from "./catalog-items";
import type { ArticleAction } from "./service";
import { history } from "./journal";
import { library } from "./presentation-store";
import { directory, token, editDirectory } from "./registry";
import type { Edit } from "./directory";
import { upgrade, populate, addDetails } from "./migration";
import { articles, families, save } from "./identification";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { Details, Repository, Snapshot, Locale, Theme } from "./service";
function connect(path: string, readOnly = false) {
  const db = new DatabaseSync(path, { readOnly });
  db.exec(
    "PRAGMA foreign_keys=ON;PRAGMA recursive_triggers=ON;PRAGMA busy_timeout=1200",
  );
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
    const seed = connect(":memory:");
    try {
      migrate(seed, name);
      populate(db, seed, true);
    } finally {
      seed.close();
      db.close();
    }
    return id;
  }
  open(id: string) {
    upgrade(this.path(id));
    const db = connect(this.path(id));
    this.close();
    this.db = db;
    this.id = id;
  }
  read() {
    const db = this.db!;
    const dir = directory(db);
    return {
      nextReference: String(
        db.prepare("SELECT next_ref FROM catalog").get()!.next_ref,
      ).padStart(6, "0"),
      library: library(db),
      directory: dir,
      token: token(db, dir),
      id: this.id,
      ...db.prepare("SELECT name,locale,theme FROM catalog").get(),
      families: families(db),
      articles: articles(db),
    } as unknown as Snapshot;
  }
  search(query: SearchQuery) {
    if (query.catalog !== this.id) throw Error("Wrong catalog");
    return search(this.db!, query);
  }
  rebuildSearch(catalog: string) {
    if (catalog !== this.id) throw Error("Wrong catalog");
    rebuildSearch(this.db!);
  }
  articleAction(action: ArticleAction) {
    if (action.catalog !== this.id) throw Error("Wrong catalog");
    return applyArticleAction(this.db!, action);
  }
  manage(edit: Edit) {
    if (edit.catalog !== this.id) throw Error("Wrong catalog");
    editDirectory(this.db!, edit);
  }
  history(id: string) {
    return history(this.db!, id);
  }
  update(id: string, data: Details) {
    const db = this.db!;
    const write = () => save(db, id, data, () => token(db, directory(db)));
    try {
      write();
    } catch (error) {
      if ((error as { errcode?: number }).errcode !== 5) throw error;
      write();
    }
  }
  preferences(locale: Locale, theme: Theme) {
    this.db!.prepare("UPDATE catalog SET locale=?,theme=?").run(locale, theme);
  }
  close() {
    this.db?.close();
    this.db = undefined;
  }
}
