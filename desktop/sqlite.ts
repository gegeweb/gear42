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
import { articles, families, record, save } from "./identification";
import { DatabaseSync } from "node:sqlite";
import { renameSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readdirSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { createCatalogBackup, restoreCatalogBackup } from "./catalog-backup";
import {
  cachedPreview,
  storePreview,
  type StoredEnrichmentPreview,
} from "./enrichment-store";
import type { Details, Repository, Snapshot, Locale, Theme } from "./service";
import type { Relationship, RelationshipEvent } from "./relationships";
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
    const relationships = db
      .prepare("SELECT * FROM catalog_relation ORDER BY rowid")
      .all()
      .map((row): Relationship => ({
        id: String(row.id),
        from: String(row.from_article),
        to: String(row.to_article),
        type: row.kind === "PACKAGED_IN" ? 4 : 0,
        qty:
          row.kind === "PACKAGED_IN" ? Number(row.capacity) : Number(row.qty),
        option: Number(row.option),
        condition: String(row.condition),
        note: String(row.note),
        proof: String(row.proof),
        publish: !!row.publish_from,
        inverse: !!row.publish_to,
        removed: String(row.removed_at ?? ""),
        reason: String(row.removal_reason),
        revision: Number(row.revision),
        preferred: !!row.preferred,
      }));
    const relationshipEvents = db
      .prepare(
        "SELECT * FROM catalog_relation_event ORDER BY occurred_at DESC,id",
      )
      .all()
      .map((row): RelationshipEvent => ({
        id: String(row.id),
        relation: String(row.relation_id),
        revision: Number(row.revision),
        date: String(row.occurred_at),
        reason: String(row.reason),
        snapshot: JSON.parse(String(row.snapshot)),
      }));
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
      relationships,
      relationshipEvents,
      thumbnails,
    } as unknown as Snapshot;
  }
  backupCatalog(parent: string, appVersion: string) {
    if (!this.db || !this.id || this.transactionDepth)
      throw Error("No active catalog backup source");
    const catalogName = String(
      this.db.prepare("SELECT name FROM catalog WHERE singleton=1").get()!.name,
    );
    const output = resolve(parent);
    const source = resolve(this.root, this.id);
    const relation = relative(source, output);
    if (
      relation === "" ||
      (relation !== ".." &&
        !relation.startsWith(`..${sep}`) &&
        !isAbsolute(relation))
    )
      throw Error("Backup destination cannot be inside the catalog");
    const bytes = this.db.serialize();
    return createCatalogBackup(output, bytes, this.mediaDir, {
      catalogId: this.id,
      catalogName,
      appVersion,
      schemaVersion: Number(
        this.db.prepare("PRAGMA user_version").get()!.user_version,
      ),
    });
  }
  restoreCatalogBackup(directory: string) {
    return restoreCatalogBackup(directory, this.root);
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
  storeEnrichmentPreview(preview: StoredEnrichmentPreview) {
    return storePreview(this.db!, preview);
  }
  cachedEnrichmentPreview(articleId: string, revision: number, digest: string) {
    return cachedPreview(this.db!, articleId, revision, digest);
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
  saveRelationships(
    articleId: string,
    draft: import("./relationships").RelationshipDraft,
  ) {
    const db = this.db!;
    if (!this.transactionDepth)
      throw Error("Relationship save requires a transaction");
    if (!draft || !Array.isArray(draft.links) || draft.links.length > 500)
      throw Error("Invalid relationship draft");
    const articleRevisions = draft.articleRevisions;
    if (!articleRevisions || typeof articleRevisions !== "object")
      throw Error("Invalid relationship revisions");
    const batch = randomUUID();
    const relationsNow = this.read().relationships;
    const changed = draft.links.filter((next) => {
      const previous = relationsNow.find((row) => row.id === next.id);
      return JSON.stringify(previous) !== JSON.stringify(next);
    });
    if (!changed.length) return;
    for (const next of changed) {
      if (next.type !== 4 || !next.preferred || next.removed) continue;
      const prior = relationsNow.find(
        (row) =>
          row.type === 4 &&
          row.from === next.from &&
          row.preferred &&
          !row.removed &&
          row.id !== next.id,
      );
      if (
        prior &&
        !changed.some((row) => row.id === prior.id && !row.preferred)
      )
        throw Error("Clear the previous preferred package in the same draft");
    }
    const touched = new Set<string>();
    const beforeArticles = new Map<
      string,
      ReturnType<typeof articles>[number]
    >();
    for (const next of changed) {
      if (
        !next ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          next.id,
        ) ||
        ![0, 4].includes(next.type) ||
        ![next.from, next.to].includes(articleId) ||
        !Number.isInteger(next.revision) ||
        !Number.isSafeInteger(next.qty) ||
        next.qty < 1 ||
        !Number.isInteger(next.option) ||
        next.option < 0 ||
        next.option > 2 ||
        ![
          next.condition,
          next.note,
          next.proof,
          next.reason,
          next.removed,
        ].every((value) => typeof value === "string" && value.length <= 2000)
      )
        throw Error("Invalid relationship");
      for (const endpoint of [next.from, next.to]) {
        if (!articleRevisions[endpoint])
          throw Error("Missing relationship revision");
        if (!touched.has(endpoint)) {
          const prior = articles(db, endpoint)[0];
          if (!prior) throw Error("Unknown relationship article");
          const expected = articleRevisions[endpoint];
          const validRevision =
            prior.revision === expected ||
            (endpoint === articleId && prior.revision === expected + 1);
          if (!validRevision) throw Error("Stale relationship article");
          beforeArticles.set(endpoint, prior);
          touched.add(endpoint);
        }
      }
      const before = relationsNow.find((row) => row.id === next.id);
      if (before && before.revision !== next.revision)
        throw Error("Stale relationship revision");
      if (
        before &&
        (before.from !== next.from ||
          before.to !== next.to ||
          before.type !== next.type)
      )
        throw Error("Relationship endpoints and type are immutable");
      if (!before && next.revision !== 0)
        throw Error("Invalid new relationship revision");
      if (next.type === 4 && next.preferred && next.removed)
        throw Error("Removed package cannot be preferred");
      if (next.type === 0 && next.preferred)
        throw Error("Accessory cannot be a preferred package");
      if (next.removed && !next.reason.trim())
        throw Error("Relationship removal requires a reason");
    }
    const now = new Date().toISOString();
    const insert = db.prepare(`INSERT INTO catalog_relation(
      id,from_article,to_article,kind,revision,qty,option,capacity,condition,note,proof,
      publish_from,publish_to,preferred,removed_at,removal_reason
    ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    const update = db.prepare(`UPDATE catalog_relation SET
      from_article=?,to_article=?,kind=?,revision=?,qty=?,option=?,capacity=?,condition=?,note=?,proof=?,
      publish_from=?,publish_to=?,preferred=?,removed_at=?,removal_reason=? WHERE id=? AND revision=?`);
    const event = db.prepare(
      "INSERT INTO catalog_relation_event VALUES(?,?,?,?,?,?)",
    );
    for (const next of changed) {
      const before = relationsNow.find((row) => row.id === next.id);
      const revision = (before?.revision ?? 0) + 1;
      const values = [
        next.from,
        next.to,
        next.type === 4 ? "PACKAGED_IN" : "HAS_ACCESSORY",
        revision,
        next.type === 4 ? 1 : next.qty,
        next.option,
        next.type === 4 ? next.qty : null,
        next.condition,
        next.note,
        next.proof,
        Number(next.publish),
        Number(next.inverse),
        Number(next.preferred),
        next.removed ? now : null,
        next.removed ? next.reason || next.removed : "",
      ] as const;
      if (before) {
        const result = update.run(...values, next.id, before.revision);
        if (result.changes !== 1) throw Error("Stale relationship revision");
      } else insert.run(next.id, ...values);
      const saved = { ...next, revision, removed: next.removed ? now : "" };
      event.run(
        randomUUID(),
        next.id,
        revision,
        now,
        next.reason || "",
        JSON.stringify(saved),
      );
    }
    for (const [endpoint, before] of beforeArticles) {
      if (
        endpoint === articleId &&
        before.revision === articleRevisions[endpoint] + 1
      )
        continue;
      const result = db
        .prepare(
          `UPDATE article SET revision=revision+1,
        review_status=CASE WHEN review_status='validated' THEN 'pending_review' ELSE review_status END
        WHERE id=? AND revision=?`,
        )
        .run(endpoint, before.revision);
      if (result.changes !== 1)
        throw Error(
          `Stale relationship article ${endpoint}: expected ${before.revision}, found ${articles(db, endpoint)[0]?.revision}`,
        );
      record(db, articles(db, endpoint)[0], batch, "shared", before);
    }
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
