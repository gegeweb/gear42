import { renderPhoto, url, type Asset } from "./image-store";
import type { Photo } from "./service";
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
import { renameSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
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
  private transactionDepth = 0;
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
  private verified = new Map<string, string>();
  private pending?: Asset;
  private get mediaDir() {
    return join(this.root, this.id, "media");
  }
  stage(file: Asset, source: string) {
    this.pending = file;
    return {
      photo: {
        id: file.id,
        hash: file.hash,
        source,
        credit: "",
        rights: "unknown" as const,
      },
      thumbnail: url(file.thumbnail),
    };
  }
  preview(p: Photo) {
    return renderPhoto(this.db!, this.mediaDir, p, "preview");
  }
  read() {
    const db = this.db!;
    const dir = directory(db);
    const items = articles(db),
      thumbnails: Record<string, string> = {};
    for (const a of items)
      if (a.image) {
        const thumb = renderPhoto(
          db,
          this.mediaDir,
          a.image,
          "thumbnail",
          this.verified,
        );
        if (thumb) thumbnails[a.image.id] = thumb;
      }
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
      articles: items,
      thumbnails,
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
    return applyArticleAction(this.db!, action, this.transactionDepth > 0);
  }
  transaction<T>(operation: () => T) {
    const db = this.db!;
    if (this.transactionDepth) return operation();
    db.exec("BEGIN IMMEDIATE");
    this.transactionDepth++;
    try {
      const result = operation();
      const violation = db.prepare("PRAGMA foreign_key_check").get();
      if (violation) {
        const article = db
          .prepare(
            "SELECT id,revision,review_status FROM article WHERE rowid=?",
          )
          .get(violation.rowid);
        const revisions = article
          ? db
              .prepare(
                "SELECT article_id,revision,review_status,origin FROM article_revision WHERE article_id=?",
              )
              .all(article.id)
          : [];
        throw Error(
          "CSV foreign key check failed · " +
            JSON.stringify({ violation, article, revisions }),
        );
      }
      db.exec("COMMIT");
      return result;
    } catch (error) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw error;
    } finally {
      this.transactionDepth--;
    }
  }
  manage(edit: Edit) {
    if (edit.catalog !== this.id) throw Error("Wrong catalog");
    editDirectory(this.db!, edit);
  }
  generations(article: string) {
    return this.db!.prepare(
      "SELECT revision,lang,template,audience,created_at AS date,result FROM pdf_generation WHERE article_id=? ORDER BY rowid DESC LIMIT 20",
    ).all(article) as unknown as import("./service").Generation[];
  }
  startGeneration(article: string, r: import("./internal-sheet").SheetRequest) {
    const id = randomUUID(),
      pub = r.publication;
    this.db!.prepare(
      "INSERT INTO pdf_generation VALUES(?,?,?,?,?,?,?,NULL,'started')",
    ).run(
      id,
      article,
      r.revision,
      r.lang,
      "A4-v1-" + (pub?.layout ?? "detail"),
      pub ? "public" : "internal",
      new Date().toISOString(),
    );
    return id;
  }
  generationResult(id: string, result: string, html?: string) {
    this.db!.prepare(
      "UPDATE pdf_generation SET result=?,digest=? WHERE id=?",
    ).run(
      result,
      html ? createHash("sha256").update(html).digest("hex") : null,
      id,
    );
  }
  finishGeneration(
    id: string,
    temporary: string,
    path: string,
    html: string,
    current: () => string,
  ) {
    const db = this.db!;
    db.exec("BEGIN IMMEDIATE");
    try {
      if (current() !== html) throw Error("Stale sheet");
      this.generationResult(id, "saved", html);
      renameSync(temporary, path);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  history(id: string) {
    return history(this.db!, id);
  }
  update(id: string, data: Details) {
    const db = this.db!;
    const write = () =>
      save(
        db,
        id,
        data,
        () => token(db, directory(db)),
        () => directory(db),
        this.mediaDir,
        this.pending,
        this.transactionDepth > 0,
      );
    try {
      write();
    } catch (error) {
      if ((error as { errcode?: number }).errcode !== 5) throw error;
      write();
    }
    this.pending = undefined;
  }
  preferences(locale: Locale, theme: Theme) {
    this.db!.prepare("UPDATE catalog SET locale=?,theme=?").run(locale, theme);
  }
  close() {
    this.pending = undefined;
    this.verified.clear();
    this.db?.close();
    this.db = undefined;
  }
}
