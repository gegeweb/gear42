const test = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const ddl = readFileSync(join(__dirname, "../docs/sql/catalog-v3.sql"), "utf8");

function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(ddl);
  assert.equal(db.prepare("PRAGMA foreign_keys").get().foreign_keys, 1);
  db.exec(`
 INSERT INTO catalog(singleton,name,locale,theme,code_mask) VALUES(1,'Test','en','dark','{ref}');
 INSERT INTO family(id) VALUES('root');
 INSERT INTO family(id,parent_id) VALUES('child','root');
 INSERT INTO brand VALUES('brand','Test','T');
 `);
  return db;
}
function create(db, id, code) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const ref = db
      .prepare(
        "UPDATE catalog SET next_ref=next_ref+1 RETURNING next_ref-1 AS n",
      )
      .get().n;
    db.prepare(
      "INSERT INTO article(id,internal_ref,code_key,name,family_id,kind) VALUES(?,?,?,?,'child','equipment')",
    ).run(id, ref, code, id);
    db.prepare("INSERT INTO article_code VALUES(?,?,?)").run(code, id, code);
    db.prepare(
      `INSERT INTO article_revision VALUES(?,1,?,'2026-01-01','test','create',NULL,0,'draft','{"version":1,"events":[{"op":"create"}]}')`,
    ).run(id, id);
    db.prepare("INSERT INTO code_history VALUES(?,1,?,'generated')").run(
      id,
      code,
    );
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
test("v3 · identity, aliases, rollback and revision conflicts", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  db.exec(`BEGIN IMMEDIATE;
 INSERT INTO article_code VALUES('B','a','B');
 UPDATE article SET code_key='B',revision=2,archived_at='2026-01-02' WHERE id='a' AND revision=1;
 INSERT INTO article_revision VALUES('a',2,'r2','2026-01-02','test','edit',NULL,1,'draft','{"version":1,"events":[{"op":"edit"}]}');
 INSERT INTO code_history VALUES('a',2,'B','manual');
 COMMIT;`);
  assert.equal(
    db.prepare("SELECT code FROM article_directory").get().code,
    "B",
  );
  assert.throws(() => create(db, "b", "A"), /UNIQUE/);
  create(db, "b", "C");
  assert.equal(
    db.prepare("SELECT internal_ref FROM article WHERE id='b'").get()
      .internal_ref,
    2,
  );
  assert.throws(
    () => db.exec("UPDATE article SET internal_ref=10 WHERE id='a'"),
    /Immutable/,
  );
  assert.throws(
    () => db.exec("DELETE FROM article_code WHERE code='A'"),
    /Permanent/,
  );
  assert.throws(
    () => db.exec("UPDATE article SET code_key='A' WHERE id='b'"),
    /FOREIGN KEY/,
  );
  assert.equal(
    db.prepare("UPDATE article SET model='X' WHERE id='a' AND revision=1").run()
      .changes,
    0,
  );
  assert.throws(
    () => db.exec("UPDATE article SET revision=3 WHERE id='a'"),
    /FOREIGN KEY/,
  );
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});
test("v3 · family hierarchy, SKU history, independent source references", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  create(db, "b", "B");
  assert.throws(
    () => db.exec("UPDATE family SET parent_id='child' WHERE id='root'"),
    /cycle/,
  );
  db.exec("UPDATE article SET brand_id='brand'");
  const sku = db.prepare(
    "INSERT INTO manufacturer_ref(id,article_id,brand_id,value,value_key,role,valid_from) VALUES(?,?,'brand',?,?,'primary','2026-01-01')",
  );
  sku.run("m", "a", "001", "001");
  assert.throws(() => sku.run("n", "a", "002", "002"), /UNIQUE/);
  assert.throws(() => sku.run("n", "b", "001", "001"), /UNIQUE/);
  db.exec("UPDATE manufacturer_ref SET valid_until='2026-02-01' WHERE id='m'");
  sku.run("n", "a", "002", "002");
  assert.equal(
    db
      .prepare(
        "SELECT value FROM manufacturer_ref WHERE valid_until IS NOT NULL",
      )
      .get().value,
    "001",
  );
  db.exec(`INSERT INTO external_source VALUES('s','supplier','Test');
 INSERT INTO external_ref VALUES('x','a','s','001',NULL,NULL,'obsolete'),('y','a','s','002',NULL,NULL,'active')`);
  assert.throws(() => db.exec("DELETE FROM external_source"), /FOREIGN KEY/);
});
test("v3 · translations, private usages and structured content", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  create(db, "b", "B");
  db.exec(`INSERT INTO usage_entry VALUES('u','a','Test',1),('shared',NULL,'Test',1);
 INSERT INTO article_usage VALUES('a','u',0),('b','shared',0);
 INSERT INTO description VALUES('a','short','Court',1);
 INSERT INTO description_translation VALUES('a','short','en','Short',1,1);
 UPDATE description SET body='Nouveau',revision=2 WHERE article_id='a';`);
  assert.equal(
    db
      .prepare(
        "SELECT t.body FROM description_translation t JOIN description d USING(article_id,kind) WHERE t.source_revision<>d.revision",
      )
      .get().body,
    "Short",
  );
  assert.throws(
    () => db.exec("INSERT INTO article_usage VALUES('b','u',1)"),
    /Private/,
  );
  assert.throws(
    () => db.exec("INSERT INTO article_usage VALUES('a','shared',0)"),
    /UNIQUE/,
  );
  assert.throws(
    () =>
      db.exec("INSERT INTO description VALUES('a','detailed','<p>Text</p>',1)"),
    /CHECK/,
  );
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});
test("v3 · audit retention and atomic review transition", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  assert.throws(() => db.exec("DELETE FROM article_revision"), /Append-only/);
  assert.throws(
    () => db.exec("UPDATE code_history SET method='manual'"),
    /Append-only/,
  );
  assert.throws(
    () => db.exec("INSERT INTO family(id,parent_id) VALUES('x','y'),('y','x')"),
    /cycle/,
  );
  db.exec(`BEGIN IMMEDIATE;
 UPDATE article SET revision=2,review_status='validated',last_validated_at='2026-02-01' WHERE id='a';
 INSERT INTO article_revision VALUES('a',2,'r2','2026-02-01','test','validate',NULL,0,'validated','{"version":1,"events":[{"op":"edit"}]}');
 COMMIT;
 BEGIN IMMEDIATE;
 INSERT INTO article_measure(article_id,net_kg) VALUES('a',13.75);
 UPDATE article SET revision=3,review_status='pending_review' WHERE id='a' AND revision=2;
 INSERT INTO article_revision VALUES('a',3,'r3','2026-02-02','test','edit',NULL,1,'pending_review','{"version":1,"events":[{"field":"net_kg","before":null,"after":13.75}]}');
 COMMIT;`);
  const row = db
    .prepare(
      "SELECT review_status,last_validated_at,net_kg FROM article JOIN article_measure ON id=article_id",
    )
    .get();
  assert.equal(row.review_status, "pending_review");
  assert.equal(row.last_validated_at, "2026-02-01");
  assert.equal(row.net_kg, 13.75);
  assert.equal(
    db.prepare("PRAGMA integrity_check").get().integrity_check,
    "ok",
  );
});

test("v3 · catalog defaults, strict code keys and sequence protection", (t) => {
  const db = fixture(t);
  const other = new DatabaseSync(":memory:");
  t.after(() => other.close());
  other.exec(ddl);
  other.exec(
    "INSERT INTO catalog(singleton,name,locale,theme) VALUES(1,'Demo','en','dark')",
  );
  const config = other.prepare("SELECT * FROM catalog").get();
  assert.equal(config.reference_locale, "fr");
  assert.equal(config.locale, "en");
  assert.equal(config.code_mask, "{ref}");
  assert.equal(config.next_ref, 1);
  assert.throws(() => other.exec("DELETE FROM catalog"), /settings required/);
  assert.throws(
    () =>
      other.exec(
        "INSERT INTO catalog(singleton,name,locale,theme) VALUES(2,'Demo','en','dark')",
      ),
    /CHECK/,
  );
  create(db, "a", "AbC");
  create(db, "b", "abc");
  assert.throws(() => db.exec("UPDATE catalog SET next_ref=1"), /backwards/);
  db.exec(
    "INSERT INTO keyword(id,system_key) VALUES('k1','generic'),('k2','in_house')",
  );
  assert.equal(
    db
      .prepare("SELECT count(*) n FROM keyword WHERE visibility='internal'")
      .get().n,
    2,
  );
  assert.equal(db.prepare("SELECT count(*) n FROM article_keyword").get().n, 0);
});

test("v3 · distinct family roles and stable identifiers", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  assert.throws(
    () => db.exec("UPDATE family SET id='other' WHERE id='child'"),
    /Immutable/,
  );
  assert.throws(() => db.exec("UPDATE brand SET id='other'"), /Immutable/);
  assert.throws(
    () => db.exec("INSERT INTO secondary_family VALUES('a','child')"),
    /Primary family/,
  );
  db.exec("INSERT INTO secondary_family VALUES('a','root')");
  assert.throws(
    () => db.exec("UPDATE secondary_family SET family_id='child'"),
    /Primary family/,
  );
  assert.throws(
    () => db.exec("UPDATE article SET family_id='root'"),
    /Remove secondary/,
  );
  db.exec(`BEGIN;
 DELETE FROM secondary_family WHERE article_id='a' AND family_id='root';
 UPDATE article SET family_id='root' WHERE id='a';
 INSERT INTO secondary_family VALUES('a','child');
 COMMIT;`);
  assert.throws(
    () => db.exec("DELETE FROM family WHERE id='child'"),
    /FOREIGN KEY/,
  );
  db.exec("UPDATE family SET short_code='T' WHERE id='root'");
  assert.throws(
    () => db.exec("UPDATE family SET short_code='T' WHERE id='child'"),
    /UNIQUE/,
  );
  assert.equal(
    db.prepare("SELECT code FROM article_directory").get().code,
    "A",
  );
});

test("v3 · draft identity and current status must match the journal", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  assert.equal(
    db.prepare("SELECT review_status FROM article").get().review_status,
    "draft",
  );
  for (const patch of [
    "name='  '",
    "model=''",
    "brand_id='brand',brand_reason='none'",
    "sku_reason=''",
    "review_status='validated'",
  ]) {
    assert.throws(() => db.exec("UPDATE article SET " + patch), /CHECK/);
  }
  assert.throws(
    () => db.exec("UPDATE article SET review_status='pending_review'"),
    /FOREIGN KEY/,
  );
  db.exec("UPDATE article SET brand_id='brand'");
  assert.throws(() => db.exec("DELETE FROM brand"), /FOREIGN KEY/);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});

test("v3 · active and historical manufacturer references", (t) => {
  const db = fixture(t);
  for (const id of ["a", "b", "c"]) create(db, id, id);
  const add = db.prepare(
    "INSERT INTO manufacturer_ref VALUES(?,?,?,?,?,?,'2026-01-01',NULL,?)",
  );
  add.run("x", "a", null, "007", "007", "alternate", null);
  add.run("y", "b", null, "007", "007", "primary", null);
  assert.throws(
    () => add.run("z", "a", null, "007", "007", "primary", "dup"),
    /UNIQUE/,
  );
  assert.throws(
    () => db.exec("UPDATE article SET brand_id='brand'"),
    /Close active/,
  );
  db.exec(
    "UPDATE manufacturer_ref SET valid_until='2026-01-02';UPDATE article SET brand_id='brand'",
  );
  assert.throws(
    () => db.exec("UPDATE manufacturer_ref SET valid_until=NULL WHERE id='x'"),
    /closure/,
  );
  assert.throws(
    () => db.exec("DELETE FROM manufacturer_ref WHERE id='y'"),
    /history/,
  );
  assert.throws(
    () => add.run("z", "a", null, "007", "007", "primary", null),
    /mismatch/,
  );
  add.run("a1", "a", "brand", "007", "007", "primary", null);
  add.run("b1", "b", "brand", "007", "007", "alternate", "Shared packaging");
  db.exec("UPDATE manufacturer_ref SET valid_until='2026-01-03' WHERE id='a1'");
  assert.throws(
    () => add.run("c1", "c", "brand", "007", "007", "primary", null),
    /exception/,
  );
  db.exec("UPDATE manufacturer_ref SET valid_until='2026-01-03' WHERE id='b1'");
  add.run("c1", "c", "brand", "007", "007", "primary", null);
  assert.equal(
    db
      .prepare(
        "SELECT count(*) n FROM manufacturer_ref WHERE brand_id='brand' AND value_key='007'",
      )
      .get().n,
    3,
  );
});

test("v3 · scoped external references and reactivation", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  db.exec(`INSERT INTO external_source VALUES('s','supplier','A'),('t','supplier','B');
 INSERT INTO external_ref(id,article_id,source_id,value) VALUES ('x','a','s','0042'),('y','a','s','0043'),('z','a','t','0042');
 UPDATE external_ref SET status='obsolete',internal_note='Private' WHERE id='x'`);
  assert.throws(
    () =>
      db.exec(
        "INSERT INTO external_ref(id,article_id,source_id,value) VALUES('u','a','s','0042')",
      ),
    /UNIQUE/,
  );
  db.exec("UPDATE external_ref SET status='active' WHERE id='x'");
  assert.equal(
    db
      .prepare(
        "SELECT value FROM external_ref WHERE status='active' AND internal_note='Private'",
      )
      .get().value,
    "0042",
  );
});

test("v3 · symbol payloads preserve leading zeroes and provenance", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  const put = db.prepare(
    "INSERT INTO article_symbol VALUES(?,'a',?,?,?,NULL,?)",
  );
  put.run("x", "code128", "000001", "existing", null);
  put.run("y", "qr", "000001", "generated", "internal_ref");
  assert.throws(
    () => put.run("z", "qr", "1", "generated", "internal_ref"),
    /Wrong internal/,
  );
  assert.throws(() => put.run("z", "qr", "000001", "existing", null), /UNIQUE/);
  assert.throws(() => put.run("z", "qr", "abc", "generated", null), /CHECK/);
  assert.throws(
    () => db.exec("UPDATE article_symbol SET payload='1'"),
    /explicitly/,
  );
  db.exec(
    "INSERT INTO article_code VALUES('B','a','B'); UPDATE article SET code_key='B'",
  );
  assert.equal(
    db
      .prepare("SELECT count(*) n FROM article_symbol WHERE payload='000001'")
      .get().n,
    2,
  );
});

test("v3 · keyword fallback and visibility apply to all linked items", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  create(db, "b", "B");
  db.exec(`INSERT INTO keyword(id,system_key) VALUES('g','generic');
 INSERT INTO keyword_label VALUES('g','fr','Générique'),('g','en','Generic');
 INSERT INTO article_keyword VALUES('a','g'),('b','g')`);
  const labels =
    db.prepare(`SELECT coalesce(t.label,r.label) label FROM article_keyword a
 JOIN keyword k ON k.id=a.keyword_id JOIN catalog c ON c.singleton=1
 JOIN keyword_label r ON r.keyword_id=k.id AND r.locale=c.reference_locale
 LEFT JOIN keyword_label t ON t.keyword_id=k.id AND t.locale=?
 WHERE k.visibility='public' ORDER BY a.article_id`);
  assert.equal(labels.all("en").length, 0);
  db.exec("UPDATE keyword SET visibility='public'");
  assert.deepEqual(
    labels.all("en").map((row) => row.label),
    ["Generic", "Generic"],
  );
  assert.equal(labels.get("de").label, "Générique");
  assert.throws(
    () => db.exec("UPDATE keyword SET system_key=NULL"),
    /Immutable/,
  );
  assert.throws(
    () => db.exec("INSERT INTO article_keyword VALUES('a','g')"),
    /UNIQUE/,
  );
  assert.throws(() => db.exec("DELETE FROM keyword"), /Keep system/);
});

test("v3 · editorial envelopes and dynamic property round trip", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  const put = db.prepare("INSERT INTO description VALUES('a','detailed',?,1)");
  const note = db.prepare("INSERT INTO internal_note VALUES('a',?)");
  const propertyId = "9a524d1a-c419-4a60-b9c3-565b5957fec3";
  const document = {
    version: 1,
    kind: "description",
    blocks: [
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Mass" },
          {
            type: "ifPresent",
            propertyId,
            content: [
              { type: "text", text: " " },
              { type: "property", propertyId, marks: ["bold"] },
            ],
          },
        ],
      },
    ],
  };
  const internal = JSON.stringify({
    version: 1,
    kind: "internalNote",
    blocks: [
      { type: "paragraph", content: [{ type: "text", text: "Private" }] },
    ],
  });
  for (const value of [
    "null",
    "{}",
    "[]",
    internal,
    JSON.stringify({ ...document, version: 2 }),
    JSON.stringify({ ...document, blocks: {} }),
  ]) {
    assert.throws(() => put.run(value), /CHECK/);
  }
  put.run(JSON.stringify(document));
  assert.throws(() => note.run(JSON.stringify(document)), /CHECK/);
  note.run(internal);
  assert.throws(
    () =>
      db
        .prepare(
          "INSERT INTO description_translation VALUES('a','detailed','en',?,1,1)",
        )
        .run(internal),
    /CHECK/,
  );
  db.exec(
    "INSERT INTO article_measure(article_id,net_kg) VALUES('a',0);UPDATE article_measure SET net_kg=10",
  );
  const stored = db.prepare("SELECT body,revision FROM description").get();
  assert.deepEqual(JSON.parse(stored.body), document);
  assert.equal(stored.revision, 1);
});

test("v3 · independent translation states and concurrent confirmation", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  const text = "x".repeat(251);
  db.prepare("INSERT INTO description VALUES('a','short',?,1)").run(text);
  assert.equal(
    db.prepare("SELECT length(body) n FROM description").get().n,
    251,
  );
  const translate = db.prepare(
    "INSERT INTO description_translation VALUES('a','short',?,'Draft',?,0)",
  );
  assert.throws(() => translate.run("FR", 1), /target/);
  assert.throws(() => translate.run("en", 2), /stale/);
  translate.run("en", 1);
  const state = () =>
    db
      .prepare(
        "SELECT translation_state FROM description_translation_state WHERE locale='en'",
      )
      .get().translation_state;
  assert.equal(state(), "in_progress");
  db.exec("UPDATE description_translation SET confirmed=1");
  assert.equal(state(), "current");
  assert.throws(() => db.exec("UPDATE description SET revision=2"), /revision/);
  assert.throws(
    () => db.exec("UPDATE description SET body='Modified'"),
    /revision/,
  );
  db.exec("UPDATE description SET body='Updated',revision=2");
  assert.equal(state(), "needs_update");
  assert.throws(
    () =>
      db.exec(
        "UPDATE description_translation SET confirmed=1 WHERE locale='en'",
      ),
    /stale/,
  );
  assert.throws(() => db.exec("DELETE FROM description"), /FOREIGN KEY/);
  db.exec("UPDATE description_translation SET source_revision=2,confirmed=1");
  assert.equal(state(), "current");
  assert.equal(
    db.prepare("SELECT body FROM description_translation").get().body,
    "Draft",
  );
  assert.equal(
    db
      .prepare(
        "SELECT count(*) n FROM description_translation_state WHERE locale='de'",
      )
      .get().n,
    0,
  );
});

test("v3 · shared translations, local copies and per-article order", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  create(db, "b", "B");
  db.exec(`INSERT INTO usage_entry VALUES ('u',NULL,'Scène',1),('local','a','Scène',1),('v',NULL,'Studio',1);
 INSERT INTO usage_translation VALUES('u','en','Stage',1,1),('local','en','Stage',1,1);
 INSERT INTO article_usage VALUES('a','u',0),('a','local',1),('b','u',0),('b','v',1);
 BEGIN;
 DELETE FROM article_usage WHERE article_id='b';
 INSERT INTO article_usage VALUES('b','v',0),('b','u',1);
 COMMIT;`);
  const order = db.prepare(
    "SELECT usage_id FROM article_usage WHERE article_id=? ORDER BY position",
  );
  assert.deepEqual(
    order.all("a").map((r) => r.usage_id),
    ["u", "local"],
  );
  assert.deepEqual(
    order.all("b").map((r) => r.usage_id),
    ["v", "u"],
  );
  const states = db.prepare(
    "SELECT translation_state FROM usage_translation_state ORDER BY usage_id",
  );
  assert.deepEqual(
    states.all().map((r) => r.translation_state),
    ["current", "current"],
  );
  db.exec("UPDATE usage_entry SET label='Plateau',revision=2 WHERE id='u'");
  assert.deepEqual(
    states.all().map((r) => r.translation_state),
    ["current", "needs_update"],
  );
  assert.equal(
    db.prepare("SELECT count(*) n FROM article_usage WHERE usage_id='u'").get()
      .n,
    2,
  );
  assert.throws(
    () =>
      db.exec("UPDATE usage_translation SET confirmed=1 WHERE usage_id='u'"),
    /stale/,
  );
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});

// Exercise the proposed write protocol independently of the schema-2 adapter.
function transaction(db, work) {
  db.exec("BEGIN IMMEDIATE");
  try {
    work();
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
function editModel(db, id, expected, model, batch, restore) {
  const current = db
    .prepare("SELECT model,revision,review_status FROM article WHERE id=?")
    .get(id);
  assert.equal(current.revision, expected, "stale draft");
  if (current.model === model) return;
  const status =
    current.review_status === "validated"
      ? "pending_review"
      : current.review_status;
  const result = db
    .prepare(
      "UPDATE article SET model=?, revision=revision+1,review_status=? WHERE id=? AND revision=?",
    )
    .run(model, status, id, expected);
  assert.equal(result.changes, 1, "stale draft");
  db.prepare("INSERT INTO article_revision VALUES(?,?,?,?,?,?,?,1,?,?)").run(
    id,
    expected + 1,
    batch,
    new Date().toISOString(),
    "test",
    restore ? "restore" : "edit",
    restore?.reason ?? null,
    status,
    JSON.stringify({
      version: 1,
      sources: restore?.sources,
      events: [
        { op: "set", field: "model", before: current.model, after: model },
      ],
    }),
  );
}

test("v3 · two connections, busy writer, stale draft and independent saves", (t) => {
  const fs = require("node:fs");
  const folder = fs.mkdtempSync(
    join(require("node:os").tmpdir(), "gear42-revisions-"),
  );
  const path = join(folder, "test.db");
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const first = new DatabaseSync(path),
    second = new DatabaseSync(path);
  t.after(() => {
    first.close();
    second.close();
  });
  first.exec(ddl);
  second.exec(
    "PRAGMA foreign_keys=ON;PRAGMA recursive_triggers=ON;PRAGMA busy_timeout=0",
  );
  first.exec(
    "INSERT INTO catalog(singleton,name,locale,theme) VALUES(1,'Test','fr','dark');INSERT INTO family(id) VALUES('child')",
  );
  create(first, "a", "A");
  create(first, "b", "B");
  const draft = second
    .prepare("SELECT revision FROM article WHERE id='a'")
    .get();
  transaction(first, () => {
    editModel(first, "a", 1, "X", "one");
    assert.throws(() => second.exec("BEGIN IMMEDIATE"), /locked/);
  });
  assert.throws(
    () =>
      transaction(second, () =>
        editModel(second, "a", draft.revision, "Y", "two"),
      ),
    /stale draft/,
  );
  transaction(second, () => editModel(second, "b", 1, "Y", "two"));
  assert.deepEqual(
    first
      .prepare("SELECT model FROM article ORDER BY id")
      .all()
      .map((row) => row.model),
    ["X", "Y"],
  );
  assert.equal(
    first.prepare("SELECT count(*) n FROM article_revision").get().n,
    4,
  );
  assert.deepEqual(second.prepare("PRAGMA foreign_key_check").all(), []);
});

test("v3 · all-or-nothing batch and no-op", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  create(db, "b", "B");
  transaction(db, () => editModel(db, "b", 1, "B1", "other"));
  assert.throws(
    () =>
      transaction(db, () => {
        editModel(db, "a", 1, "A1", "bulk");
        editModel(db, "b", 1, "B2", "bulk");
      }),
    /stale draft/,
  );
  assert.equal(
    db.prepare("SELECT model FROM article WHERE id='a'").get().model,
    null,
  );
  assert.equal(
    db
      .prepare("SELECT count(*) n FROM article_revision WHERE change_id='bulk'")
      .get().n,
    0,
  );
  transaction(db, () => {
    editModel(db, "a", 1, "A1", "bulk");
    editModel(db, "b", 2, "B2", "bulk");
  });
  transaction(db, () => editModel(db, "a", 2, "A1", "no-change"));
  assert.equal(
    db
      .prepare("SELECT count(*) n FROM article_revision WHERE change_id='bulk'")
      .get().n,
    2,
  );
  assert.equal(
    db.prepare("SELECT revision FROM article WHERE id='a'").get().revision,
    2,
  );
  assert.throws(
    () => transaction(db, () => editModel(db, "a", 2, "A2", "bulk")),
    /UNIQUE/,
  );
});

test("v3 · selective restoration keeps later edits and records intermediate changes", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  for (const [rev, value] of [
    [1, "X"],
    [2, "Y"],
    [3, "X"],
    [4, "Z"],
  ])
    transaction(db, () => editModel(db, "a", rev, value, "edit" + rev));
  const intervening = db
    .prepare(
      "SELECT count(*) n FROM article_revision r,json_each(r.changes,'$.events') e WHERE r.article_id='a' AND r.revision BETWEEN 3 AND 4 AND json_extract(e.value,'$.field')='model'",
    )
    .get();
  assert.equal(intervening.n, 2);
  const target = db
    .prepare(
      "SELECT json_extract(changes,'$.events[0].after') value FROM article_revision WHERE article_id='a' AND revision=2",
    )
    .get().value;
  for (const [sources, reason] of [
    [[], "test"],
    [[6], "test"],
    [[0], "test"],
    [[2], " "],
  ]) {
    assert.throws(
      () =>
        transaction(db, () =>
          editModel(db, "a", 5, target, "restore", { sources, reason }),
        ),
      /source|CHECK/,
    );
  }
  transaction(db, () =>
    db.exec(`UPDATE article SET revision=6,manufacturer_status='announced' WHERE id='a';
 INSERT INTO article_revision VALUES('a',6,'status','2026-03-01','test','edit',NULL,0,'draft','{"version":1,"events":[{"field":"manufacturer_status","before":"unknown","after":"announced"}]}')`),
  );
  assert.throws(
    () =>
      transaction(db, () =>
        editModel(db, "a", 5, target, "restore", {
          sources: [2],
          reason: "Fix",
        }),
      ),
    /stale draft/,
  );
  transaction(db, () =>
    editModel(db, "a", 6, target, "restore", { sources: [2], reason: "Fix" }),
  );
  const row = db.prepare("SELECT * FROM article WHERE id='a'").get();
  assert.equal(row.revision, 7);
  assert.equal(row.model, "X");
  assert.equal(row.manufacturer_status, "announced");
  assert.equal(
    db.prepare("SELECT count(*) n FROM article_revision").get().n,
    7,
  );
});

test("v3 · journal rejects skipped revisions, orphan entries and silent revalidation", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  assert.throws(
    () => db.exec("UPDATE article SET revision=3"),
    /Non-sequential/,
  );
  const event = db.prepare(
    "INSERT INTO article_revision VALUES('a',?,?,?,'test',?,?,?,? ,?)",
  );
  const change = JSON.stringify({ version: 1, events: [{ op: "validate" }] });
  assert.throws(
    () => event.run(2, "oops", "2026-01-02", "edit", null, 0, "draft", change),
    /Unexpected/,
  );

  const validate = (origin, payload) =>
    transaction(db, () => {
      db.exec(
        "UPDATE article SET last_validated_at='2026-01-02',revision=2,review_status='validated'",
      );
      event.run(2, "v", "2026-01-02", origin, "test", 0, "validated", payload);
    });
  assert.throws(
    () => validate("validate", '{"version":1,"events":[]}'),
    /CHECK/,
  );
  assert.throws(
    () =>
      validate(
        "restore",
        '{"version":1,"sources":[1],"events":[{"op":"set"}]}',
      ),
    /source/,
  );
  validate("validate", change);
  assert.throws(
    () =>
      transaction(db, () => {
        db.exec("UPDATE article SET revision=3,model='Y'");
        event.run(3, "bad", "2026-01-03", "edit", null, 1, "validated", change);
      }),
    /requires review/,
  );
  assert.throws(
    () => db.exec("UPDATE article SET revision=1"),
    /Non-sequential/,
  );
  assert.equal(db.prepare("SELECT model FROM article").get().model, null);
});

test("transport volume excludes dormant dimensions and distributed kits", (t) => {
  const db = fixture(t);
  create(db, "a", "A");
  db.exec(
    "INSERT INTO article_measure(article_id,width_mm,height_mm) VALUES('a',1000,500)",
  );
  const read = () => db.prepare("SELECT * FROM transport_measure").get();
  assert.equal(read().volume_m3, null);
  const set = db.prepare("UPDATE article_measure SET depth_mm=?");
  for (const bad of [0, -1, Infinity])
    assert.throws(() => set.run(bad), /CHECK/);
  set.run(200);
  assert.equal(read().volume_m3, 0.1);
  assert.equal(read().net_kg, null);
  db.exec("UPDATE article SET kind='intangible'");
  assert.equal(read(), undefined);
  db.exec(
    "UPDATE article SET kind='kit'; UPDATE article_measure SET distributed_reason='Two cases'",
  );
  assert.equal(read(), undefined);
  assert.equal(
    db.prepare("SELECT depth_mm FROM article_measure").get().depth_mm,
    200,
  );
});

test("indexed prefix returns one current code per matching active article", (t) => {
  const db = fixture(t);
  create(db, "a", "A-001");
  create(db, "b", "B-002");
  db.exec(`INSERT INTO search_term VALUES ('a','alias','ecole-01'),('a','name','ecole'),('b','name','ecole');
 UPDATE article SET archived_at='2026-01-01' WHERE id='b'`);
  const query = `SELECT DISTINCT a.id,a.code FROM search_term s JOIN article_directory a ON a.id=s.article_id WHERE term>=? AND term<? AND a.archived_at IS NULL`;
  const args = ["ecol", "ecom"];
  assert.deepEqual(
    db
      .prepare(query)
      .all(...args)
      .map((r) => r.code),
    ["A-001"],
  );
  assert.ok(
    db
      .prepare("EXPLAIN QUERY PLAN " + query)
      .all(...args)
      .some((r) => /SEARCH .*term_lookup/.test(r.detail)),
  );
});

test("v3 to v4 · atomic impedance transfer and single weight source", (t) => {
  const db = fixture(t);
  const migration = readFileSync(
    join(__dirname, "../docs/sql/migrate-v3-v4.sql"),
    "utf8",
  );
  db.function("new_uuid", () => require("node:crypto").randomUUID());
  for (const id of ["a", "b", "c", "d"]) create(db, id, id);
  db.exec(`INSERT INTO article_measure(article_id,impedance_ohm,net_kg)
    VALUES ('a',8,12),('b',0,NULL),('c',NULL,0)`);
  const rows = (sql) => db.prepare(sql).all().map(Object.values);
  const history = rows("SELECT * FROM article_revision ORDER BY article_id");
  db.exec("BEGIN IMMEDIATE");
  db.exec(migration);
  db.exec("ROLLBACK");
  assert.deepEqual(
    rows("SELECT impedance_ohm FROM article_measure ORDER BY article_id"),
    [[8], [0], [null]],
  );
  db.exec("BEGIN IMMEDIATE");
  db.exec(migration);
  assert.deepEqual(
    rows(
      "SELECT article_id,impedance_ohm FROM article_impedance ORDER BY article_id",
    ),
    [
      ["a", 8],
      ["b", 0],
    ],
  );
  assert.deepEqual(
    rows("SELECT article_id,net_kg FROM transport_measure ORDER BY article_id"),
    [
      ["a", 12],
      ["b", null],
      ["c", 0],
    ],
  );
  assert.throws(
    () =>
      db.exec(`INSERT INTO property_occurrence(id,article_id,property_id,kind,position)
    SELECT new_uuid(),'a',id,kind,0 FROM technical_property WHERE storage='net_kg'`),
    /FOREIGN KEY/,
  );
  for (const sql of [
    "UPDATE numeric_value SET original=-1",
    "UPDATE numeric_value SET original='8'",
    "UPDATE numeric_value SET unit_id=(SELECT id FROM unit WHERE code='kg')",
    "UPDATE unit_conversion SET factor=2",
    "UPDATE property_occurrence SET position=1",
    "UPDATE rule_setting SET unit_id=(SELECT id FROM unit WHERE code='kg') WHERE setting='unit'",
    "UPDATE property_rule SET article_id='a',family_id='child'",
    "INSERT INTO property_rule(id,property_id,mode) SELECT new_uuid(),property_id,'add' FROM property_rule",
  ])
    assert.throws(() => db.exec(sql), /constraint|Immutable/);
  assert.equal(rows("SELECT count(*) FROM property_label")[0][0], 4);
  assert.deepEqual(
    rows("SELECT * FROM article_revision ORDER BY article_id"),
    history,
  );
  assert.deepEqual(rows("PRAGMA foreign_key_check"), []);
  assert.deepEqual(rows("PRAGMA integrity_check"), [["ok"]]);
  db.exec("PRAGMA user_version=4; COMMIT");
  assert.deepEqual(rows("PRAGMA user_version"), [[4]]);
});
