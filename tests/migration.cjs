const test = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { randomUUID } = require("node:crypto");
const {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  rmSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { SQLite } = require("../dist/desktop/sqlite");
const { Service } = require("../dist/desktop/service");

function removeEnrichmentSchema(db) {
  db.exec(`DROP TRIGGER enrichment_discovery_decision_no_update;
    DROP TRIGGER enrichment_discovery_proposal_no_update;
    DROP TABLE enrichment_discovery_decision;
    DROP TABLE enrichment_discovery_proposal;
    DROP TRIGGER enrichment_decision_no_update;
    DROP TRIGGER enrichment_proposal_no_update;
    DROP TRIGGER enrichment_source_no_update;
    DROP TABLE enrichment_decision;
    DROP TABLE enrichment_proposal;
    DROP TABLE enrichment_source;
    DROP TABLE enrichment_session;
    ALTER TABLE brand DROP COLUMN official_domain`);
}

test("v14 upgrades additively to v16 without changing enrichment history", (t) => {
  const root = mkdtempSync(join(tmpdir(), "gear42-v14-"));
  const repo = new SQLite(root),
    service = new Service(repo);
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const created = service.create("Migration 14 → 16"),
    id = created.id,
    path = join(root, id, "catalog.sqlite");
  repo.close();
  const raw = new DatabaseSync(path);
  raw.exec(`DROP TRIGGER enrichment_discovery_decision_no_update;
    DROP TRIGGER enrichment_discovery_proposal_no_update;
    DROP TABLE enrichment_discovery_decision;
    DROP TABLE enrichment_discovery_proposal;
    PRAGMA user_version=14`);
  const before = Object.fromEntries(
    [
      "enrichment_session",
      "enrichment_source",
      "enrichment_proposal",
      "enrichment_decision",
    ].map((table) => [
      table,
      raw.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all(),
    ]),
  );
  raw.close();
  service.open(id);
  const check = new DatabaseSync(path, { readOnly: true });
  try {
    assert.equal(check.prepare("PRAGMA user_version").get().user_version, 16);
    for (const [table, rows] of Object.entries(before))
      assert.deepEqual(
        check.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all(),
        rows,
      );
    assert.deepEqual(check.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    check.close();
  }
});

test("v15 removes only global impedance applicability and retains values and scoped exceptions", (t) => {
  const { repo, service, id, path } = setup(t, 2);
  const created = service.create("Scoped impedance migration");
  const article = created.articles[0];
  const populated = service.update(article.id, {
    ...article,
    impedance: 8,
    impedanceInput: {
      text: "8",
      unitId: created.directory.units.find((unit) => unit.code === "ohm").id,
    },
    impedanceMeta: {
      origin: "manufacturer",
      method: "manual",
      verification: "verified",
    },
  }).articles[0];
  const db = new DatabaseSync(join(repo.root, created.id, "catalog.sqlite"));
  const global = randomUUID(),
    scoped = randomUUID();
  db.prepare("INSERT INTO property_rule VALUES(?,?,NULL,NULL,'add')").run(
    global,
    "270947b8-8798-45d2-8d55-12507d8fe2fa",
  );
  db.prepare(
    "INSERT INTO rule_setting(rule_id,property_id,version,setting,requirement) VALUES(?,?,1,'requirement','optional')",
  ).run(global, "270947b8-8798-45d2-8d55-12507d8fe2fa");
  db.prepare("INSERT INTO property_rule VALUES(?,?,NULL,?,'exclude')").run(
    scoped,
    "270947b8-8798-45d2-8d55-12507d8fe2fa",
    article.id,
  );
  db.exec("PRAGMA user_version=15");
  db.close();
  repo.close();
  service.open(created.id);
  const check = new DatabaseSync(
    join(repo.root, created.id, "catalog.sqlite"),
    { readOnly: true },
  );
  try {
    assert.equal(check.prepare("PRAGMA user_version").get().user_version, 16);
    assert.equal(
      check
        .prepare("SELECT count(*) n FROM property_rule WHERE id=?")
        .get(global).n,
      0,
    );
    assert.equal(
      check
        .prepare("SELECT count(*) n FROM rule_setting WHERE rule_id=?")
        .get(global).n,
      0,
    );
    assert.equal(
      check.prepare("SELECT mode FROM property_rule WHERE id=?").get(scoped)
        .mode,
      "exclude",
    );
    const restored = repo
      .read()
      .articles.find((entry) => entry.id === article.id);
    assert.equal(restored.impedance, 8);
    assert.deepEqual(restored.impedanceInput, populated.impedanceInput);
    assert.deepEqual(restored.impedanceMeta, populated.impedanceMeta);
    assert.equal(repo.history(article.id).length, populated.revision);
    assert.deepEqual(check.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    check.close();
  }
});

function setup(t, v) {
  const root = mkdtempSync(join(tmpdir(), "gear42-"));
  const repo = new SQLite(root),
    service = new Service(repo);
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const id = randomUUID(),
    dir = join(root, id),
    path = join(dir, "catalog.sqlite");
  mkdirSync(join(dir, "media"), { recursive: true });
  writeFileSync(join(dir, "media", "sample"), "media");
  const db = new DatabaseSync(path);
  db.exec(`CREATE TABLE catalog(singleton INTEGER PRIMARY KEY,name TEXT,locale TEXT,theme TEXT) STRICT;
 INSERT INTO catalog VALUES(1,'Test','en','dark');
 CREATE TABLE family(id TEXT PRIMARY KEY,parent_id TEXT REFERENCES family(id),fr TEXT,en TEXT) STRICT;
 CREATE TABLE article(id TEXT PRIMARY KEY,code TEXT UNIQUE,name TEXT,family_id TEXT REFERENCES family(id)) STRICT;
 PRAGMA user_version=${v}`);
  const f = randomUUID(),
    a = randomUUID();
  db.prepare(
    "INSERT INTO family VALUES(?,NULL,'Père','Parent'),(?,?,'Fils','Child')",
  ).run(f, a, f);
  db.prepare("INSERT INTO article VALUES(?,'É','One',?),(?,'02','Two',?)").run(
    randomUUID(),
    a,
    randomUUID(),
    f,
  );
  if (v === 2)
    db.exec(`ALTER TABLE article ADD COLUMN description TEXT NOT NULL DEFAULT '';
 ALTER TABLE article ADD COLUMN impedance REAL;
 ALTER TABLE article ADD COLUMN net_kg REAL;
 UPDATE article SET description='<b>Text</b>' || char(10) || '{ref}',net_kg=0 WHERE code='É'`);
  db.close();
  return { root, repo, service, id, path };
}
for (const v of [1, 2])
  test(
    "migration from schema " + v + " preserves source and reopens once",
    (t) => {
      const { root, repo, service, id, path } = setup(t, v);
      const original = readFileSync(path);
      const result = service.open(id);
      const [first, second] = result.articles;
      assert.equal(first.identification.reference, "000001");
      assert.equal(first.identification.review, 0);
      assert.equal(first.identification.brand, "");
      assert.equal(second.net_kg, v === 1 ? null : 0);
      assert.equal(second.description, v === 1 ? "" : "<b>Text</b>\n{ref}");
      assert.equal(result.locale, "en");
      repo.close();
      assert.deepEqual(service.open(id), result);
      const backups = readdirSync(root).filter((n) =>
        n.startsWith(".migration-"),
      );
      assert.equal(backups.length, 1);
      const backup = join(root, backups[0], "backup");
      assert.deepEqual(readFileSync(join(backup, "catalog.sqlite")), original);
      assert.equal(
        readFileSync(join(backup, "media", "sample"), "utf8"),
        "media",
      );
    },
  );
for (const [name, sql] of [
  ["collision", "UPDATE article SET code='É' WHERE code='02'"],
  ["cycle", "UPDATE family SET parent_id=id"],
  ["unsupported", "PRAGMA user_version=17"],
  [
    "broken link",
    "PRAGMA foreign_keys=OFF;UPDATE article SET family_id='absent'",
  ],
]) {
  test("refuse " + name + " without modifying source", (t) => {
    const { service, id, path } = setup(t, 2);
    const db = new DatabaseSync(path);
    db.exec(sql);
    db.close();
    const original = readFileSync(path);
    assert.throws(() => service.open(id));
    assert.deepEqual(readFileSync(path), original);
  });
}
test("editable identity survives restart and reserves aliases", (t) => {
  const { repo, service, id, path } = setup(t, 2);
  let c = service.open(id);
  const { blank } = require("../dist/desktop/directory");
  for (const [section, name] of [
    ["brand", "Test"],
    ["source", "Source"],
    ["keyword", "Compact"],
  ]) {
    c = service.manage({
      section,
      entry: { ...blank(), name },
      catalog: id,
      token: c.token,
    });
  }
  const a = c.articles[0];
  const d = {
    ...a.identification,
    code: "New",
    model: "42",
    brand: "Test",
    brandId: c.directory.brand[0].id,
    translation: "Translated",
    sku: "001",
    alternatives: ["002"],
    tags: c.directory.keyword
      .filter((k) => k.system !== "in_house")
      .map((k) => k.id),
    secondary: [c.families[1].id],
    review: 1,
    commercial: 2,
    kind: 1,
    archived: true,
    refs: [
      {
        source: "Source",
        value: "0001",
        url: "",
        note: "private",
        obsolete: true,
      },
    ],
    symbols: [{ format: "QR", value: "000001", generated: true }],
  };
  const updated = service
    .update(a.id, { ...a, identification: d })
    .articles.find((r) => r.id === a.id);
  assert.throws(() => service.update(a.id, a), /Stale/);
  repo.close();
  const catalog = service.open(id);
  assert.deepEqual(catalog.articles.find((r) => r.id === a.id).identification, {
    ...d,
    history: ["02"],
  });
  const other = catalog.articles.find((r) => r.id !== a.id);
  assert.throws(
    () =>
      service.update(other.id, {
        ...other,
        identification: { ...other.identification, code: "02" },
      }),
    /Reserved/,
  );
  assert.throws(
    () =>
      service.update(a.id, {
        ...updated,
        identification: { ...d, sku: "002" },
      }),
    /UNIQUE/,
  );
  assert.deepEqual(repo.read(), catalog);
  const next = service.update(a.id, {
    ...updated,
    identification: { ...d, sku: "003", code: "02" },
  }).articles[0];
  assert.deepEqual(next.identification.history, ["New"]);
  assert.deepEqual(next.identification.previous, ["001"]);
  const db = new DatabaseSync(path, { readOnly: true });
  assert.equal(
    db.prepare("SELECT count(*) n FROM search_term WHERE term='private'").get()
      .n,
    0,
  );
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
  db.close();
});

function schemaThree(t, impedance) {
  const root = mkdtempSync(join(tmpdir(), "gear42-v3-"));
  const repo = new SQLite(root),
    service = new Service(repo);
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const id = randomUUID(),
    path = join(root, id, "catalog.sqlite"),
    family = randomUUID(),
    article = randomUUID();
  mkdirSync(join(root, id, "media"), { recursive: true });
  writeFileSync(join(root, id, "media", "proof"), "example");
  const db = new DatabaseSync(path);
  try {
    db.exec(
      readFileSync(join(__dirname, "../docs/sql/catalog-v3.sql"), "utf8"),
    );
    db.exec(`BEGIN IMMEDIATE;
      INSERT INTO catalog(singleton,name,locale,theme,next_ref) VALUES(1,'Legacy','en','light',2);
      CREATE TEMP TABLE image_asset(id TEXT,hash TEXT);CREATE TEMP TABLE article_image(article_id TEXT,asset_id TEXT,source TEXT,credit TEXT,rights TEXT);
      CREATE TEMP TABLE impedance_control(article_id TEXT,metadata TEXT);CREATE TEMP TABLE property_occurrence(id TEXT,property_id TEXT,article_id TEXT,position INTEGER);CREATE TEMP TABLE answer_row(occurrence_id TEXT,metadata TEXT);CREATE TEMP TABLE answer_cell(occurrence_id TEXT,property_id TEXT,role_id TEXT,id TEXT,payload TEXT);
      CREATE TEMP VIEW impedance_source AS SELECT article_id,NULL unit_id,NULL input_text FROM article_measure WHERE 0;
      CREATE TEMP VIEW article_impedance AS SELECT article_id,impedance_ohm FROM article_measure;`);
    db.prepare("INSERT INTO family(id) VALUES(?)").run(family);
    db.prepare("INSERT INTO family_label VALUES(?,'fr','Son')").run(family);
    db.prepare(
      "INSERT INTO article(id,internal_ref,code_key,name,family_id,kind) VALUES(?,1,'A','Test',?,'equipment')",
    ).run(article, family);
    db.prepare("INSERT INTO article_code VALUES('A',?,'A')").run(article);
    db.prepare(
      "INSERT INTO article_measure VALUES(?,?,12,250,424,264,NULL)",
    ).run(article, impedance);
    require("../dist/desktop/presentation-store").seedPresentation(db, article);
    const [after] = require("../dist/desktop/identification").articles(db);
    const changes = JSON.stringify({
      version: 1,
      events: [{ op: "create", after }],
    });
    db.prepare(
      "INSERT INTO article_revision VALUES(?,1,?,'2026-01-01','local','create',NULL,0,'draft',?)",
    ).run(article, randomUUID(), changes);
    db.prepare("INSERT INTO code_history VALUES(?,1,'A','generated')").run(
      article,
    );
    db.exec("COMMIT");
    return { root, repo, service, id, path, after, changes };
  } finally {
    db.close();
  }
}

for (const impedance of [8.125, 0, null])
  test(
    "disk migration from v3 keeps history and impedance " + impedance,
    (t) => {
      const { root, repo, service, id, path, after, changes } = schemaThree(
        t,
        impedance,
      );
      const original = readFileSync(path);
      const catalog = service.open(id);
      assert.deepEqual(catalog.articles[0], after);
      assert.equal(catalog.locale, "en");
      assert.equal(catalog.theme, "light");
      assert.equal(repo.history(after.id).length, 1);
      const db = new DatabaseSync(path, { readOnly: true });
      try {
        assert.equal(db.prepare("PRAGMA user_version").get().user_version, 16);
        assert.equal(
          db.prepare("SELECT changes FROM article_revision").get().changes,
          changes,
        );
        assert.throws(
          () => db.prepare("SELECT impedance_ohm FROM article_measure"),
          /no such column/,
        );
        const identity = () =>
          db
            .prepare("SELECT occurrence_id,cell_id FROM article_impedance")
            .get();
        const initial = identity();
        assert.equal(!!initial, impedance !== null);
        const edited = service.update(after.id, { ...after, impedance: 16 })
          .articles[0];
        const current = identity();
        if (initial) assert.deepEqual(current, initial);
        assert.equal(edited.revision, 2);
        const restored = service.update(after.id, {
          ...edited,
          restore: {
            revision: 2,
            fields: ["impedance"],
            source: 1,
            reason: "Test",
          },
        }).articles[0];
        assert.equal(restored.impedance, impedance);
        assert.equal(restored.revision, 3);
        repo.close();
        assert.deepEqual(service.open(id).articles[0], restored);
        assert.deepEqual(identity(), initial);
        const backups = readdirSync(root).filter((n) =>
          n.startsWith(".migration-"),
        );
        assert.equal(backups.length, 1);
        const backup = join(root, backups[0], "backup");
        assert.deepEqual(
          readFileSync(join(backup, "catalog.sqlite")),
          original,
        );
        assert.equal(
          readFileSync(join(backup, "media", "proof"), "utf8"),
          "example",
        );
      } finally {
        db.close();
      }
    },
  );

test("v3 rejects an unexpected structure before replacement", (t) => {
  const { path, service, id } = schemaThree(t, 8);
  const db = new DatabaseSync(path);
  db.exec("DROP VIEW transport_measure");
  db.close();
  const original = readFileSync(path);
  assert.throws(() => service.open(id));
  assert.deepEqual(readFileSync(path), original);
});

for (const phase of ["before", "after"])
  test("v3 recovers from failure " + phase + " replacement", (t) => {
    const { path, service, id, after } = schemaThree(t, 8);
    const original = readFileSync(path);
    const fs = require("node:fs");
    const key = phase === "before" ? "renameSync" : "writeFileSync";
    const real = fs[key];
    const failure = t.mock.method(fs, key, (...args) => {
      if (
        phase === "before" ? args[1] === path : args[0].endsWith("report.json")
      )
        throw Error("Injected failure");
      return real(...args);
    });
    assert.throws(() => service.open(id), /Injected failure/);
    failure.mock.restore();
    assert.deepEqual(readFileSync(path), original);
    assert.equal(fs.existsSync(path + ".pending"), false);
    assert.deepEqual(service.open(id).articles[0], after);
  });

test("v3 refuses a busy catalog then preserves committed WAL updates", (t) => {
  const { path, service, id } = schemaThree(t, 8);
  const db = new DatabaseSync(path);
  try {
    db.exec(
      "PRAGMA journal_mode=WAL; UPDATE article_measure SET impedance_ohm=7.875; BEGIN IMMEDIATE; UPDATE article_measure SET impedance_ohm=5",
    );
    assert.throws(() => service.open(id), /busy|locked/i);
    db.exec("ROLLBACK");
  } finally {
    db.close();
  }
  assert.equal(service.open(id).articles[0].impedance, 7.875);
});

for (const v of [4, 5, 6, 7, 8, 9])
  test("v" + v + " upgrades without replacing technical identities", (t) => {
    const { path, service, id, after, repo } = schemaThree(t, 8);
    const db = new DatabaseSync(path);
    db.function("new_uuid", () => randomUUID());
    db.exec("BEGIN IMMEDIATE");
    db.exec(
      readFileSync(join(__dirname, "../docs/sql/migrate-v3-v4.sql"), "utf8"),
    );
    if (v >= 5) {
      db.exec(
        readFileSync(join(__dirname, "../docs/sql/migrate-v4-v5.sql"), "utf8"),
      );
      db.exec(
        "INSERT INTO value_list VALUES('list','CON',1,0,0); INSERT INTO dictionary_label(list_id,locale,label,state) VALUES('list','fr','Connecteurs','current')",
      );
    }
    if (v >= 6) {
      db.exec(
        readFileSync(join(__dirname, "../docs/sql/migrate-v5-v6.sql"), "utf8"),
      );
      require("../dist/desktop/unit-store").seedUnits(db);
    }
    if (v >= 7)
      db.exec(
        readFileSync(join(__dirname, "../docs/sql/migrate-v6-v7.sql"), "utf8"),
      );
    if (v >= 8)
      db.exec(
        readFileSync(join(__dirname, "../docs/sql/migrate-v7-v8.sql"), "utf8"),
      );
    if (v >= 9)
      db.exec(
        readFileSync(join(__dirname, "../docs/sql/migrate-v8-v9.sql"), "utf8"),
      );
    db.exec("PRAGMA user_version=" + v + "; COMMIT");
    const original = db.prepare("SELECT * FROM article_impedance").get();
    db.close();
    const result = service.open(id);
    assert.deepEqual(result.articles[0], after);
    if (v >= 5)
      assert.equal(
        result.directory.dictionary.find((r) => r.id === "list").name,
        "Connecteurs",
      );
    repo.close();
    assert.deepEqual(service.open(id), result);
    repo.close();
    const saved = new DatabaseSync(path, { readOnly: true });
    try {
      assert.equal(saved.prepare("PRAGMA user_version").get().user_version, 16);
      assert.deepEqual(
        saved.prepare("SELECT * FROM article_impedance").get(),
        original,
      );
    } finally {
      saved.close();
    }
  });
test("interrupted process after atomic replacement leaves a protected catalog and restorable backup", (t) => {
  const { root, service, id, path, after } = schemaThree(t, 8);
  const fs = require("node:fs");
  const result = require("node:child_process").spawnSync(
    process.execPath,
    [
      "-e",
      `
 const fs=require("node:fs");
 const rename=fs.renameSync;
 fs.renameSync=(from,to)=>{
   rename(from,to);
   if(to===process.argv[3])process.exit(42);
 };
 const {SQLite}=require(process.argv[4]);
 new SQLite(process.argv[1]).open(process.argv[2]);
 `,
      root,
      id,
      path,
      require.resolve("../dist/desktop/sqlite"),
    ],
    { timeout: 10000 },
  );
  assert.equal(result.status, 42, String(result.stderr));
  const backup = join(readFileSync(path + ".pending", "utf8"), "backup");
  assert.throws(() => service.open(id), /Interrupted migration/);
  const source = new DatabaseSync(join(backup, "catalog.sqlite"), {
    readOnly: true,
  });
  try {
    assert.equal(
      source.prepare("PRAGMA integrity_check").get().integrity_check,
      "ok",
    );
    assert.deepEqual(source.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    source.close();
  }
  fs.renameSync(join(root, id), join(root, "interrupted"));
  fs.cpSync(backup, join(root, id), { recursive: true });
  assert.deepEqual(service.open(id).articles[0], after);
  assert.equal(
    readFileSync(join(root, id, "media", "proof"), "utf8"),
    "example",
  );
});

test("v10 upgrades atomically to v16 without changing catalog data", (t) => {
  const root = mkdtempSync(join(tmpdir(), "gear42-v10-"));
  const repo = new SQLite(root),
    service = new Service(repo);
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const created = service.create("Migration 10 → 15"),
    id = created.id,
    path = join(root, id, "catalog.sqlite");
  repo.close();
  const raw = new DatabaseSync(path);
  removeEnrichmentSchema(raw);
  raw.exec(
    "DROP TRIGGER catalog_relation_validate_article_kind; DROP TABLE article_logistics_profile; DROP TABLE article_planner_profile; DROP TABLE catalog_relation_event; DROP TABLE catalog_relation; PRAGMA user_version=10",
  );
  const prior = {
    articles: raw.prepare("SELECT * FROM article ORDER BY id").all(),
    measures: raw
      .prepare("SELECT * FROM article_measure ORDER BY article_id")
      .all(),
    revisions: raw
      .prepare("SELECT * FROM article_revision ORDER BY article_id,revision")
      .all(),
  };
  raw.close();
  const migrated = service.open(id);
  assert.deepEqual(migrated.articles, created.articles);
  const check = new DatabaseSync(path, { readOnly: true });
  try {
    assert.equal(check.prepare("PRAGMA user_version").get().user_version, 16);
    assert.deepEqual(
      check.prepare("SELECT * FROM article ORDER BY id").all(),
      prior.articles,
    );
    assert.deepEqual(
      check.prepare("SELECT * FROM article_measure ORDER BY article_id").all(),
      prior.measures,
    );
    assert.deepEqual(
      check
        .prepare("SELECT * FROM article_revision ORDER BY article_id,revision")
        .all(),
      prior.revisions,
    );
    assert.deepEqual(check.prepare("SELECT * FROM catalog_relation").all(), []);
    assert.deepEqual(check.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    check.close();
  }
});

test("v11 upgrades to v16 without changing associations or article revisions", (t) => {
  const root = mkdtempSync(join(tmpdir(), "gear42-v11-"));
  const repo = new SQLite(root),
    service = new Service(repo);
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const created = service.create("Migration 11 → 15"),
    id = created.id,
    path = join(root, id, "catalog.sqlite");
  repo.close();
  const raw = new DatabaseSync(path);
  removeEnrichmentSchema(raw);
  raw.exec(
    "DROP TABLE article_logistics_profile; DROP TABLE article_planner_profile; PRAGMA user_version=11",
  );
  const before = {
    articles: raw.prepare("SELECT * FROM article ORDER BY id").all(),
    measures: raw
      .prepare("SELECT * FROM article_measure ORDER BY article_id")
      .all(),
    relationships: raw
      .prepare("SELECT * FROM catalog_relation ORDER BY id")
      .all(),
    events: raw
      .prepare("SELECT * FROM catalog_relation_event ORDER BY id")
      .all(),
    revisions: raw
      .prepare("SELECT * FROM article_revision ORDER BY article_id,revision")
      .all(),
  };
  raw.close();
  const migrated = service.open(id);
  assert.deepEqual(migrated.articles, created.articles);
  const check = new DatabaseSync(path, { readOnly: true });
  try {
    assert.equal(check.prepare("PRAGMA user_version").get().user_version, 16);
    assert.deepEqual(
      check.prepare("SELECT * FROM article ORDER BY id").all(),
      before.articles,
    );
    assert.deepEqual(
      check.prepare("SELECT * FROM article_measure ORDER BY article_id").all(),
      before.measures,
    );
    assert.deepEqual(
      check.prepare("SELECT * FROM catalog_relation ORDER BY id").all(),
      before.relationships,
    );
    assert.deepEqual(
      check.prepare("SELECT * FROM catalog_relation_event ORDER BY id").all(),
      before.events,
    );
    assert.deepEqual(
      check
        .prepare("SELECT * FROM article_revision ORDER BY article_id,revision")
        .all(),
      before.revisions,
    );
    assert.deepEqual(check.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    check.close();
  }
});

test("v12 upgrades to v16 without changing logistics profiles", (t) => {
  const root = mkdtempSync(join(tmpdir(), "gear42-v12-"));
  const repo = new SQLite(root),
    service = new Service(repo);
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const created = service.create("Migration 12 → 15"),
    id = created.id,
    path = join(root, id, "catalog.sqlite");
  repo.close();
  const raw = new DatabaseSync(path);
  removeEnrichmentSchema(raw);
  raw.exec("DROP TABLE article_planner_profile; PRAGMA user_version=12");
  const before = raw
    .prepare("SELECT * FROM article_logistics_profile ORDER BY article_id")
    .all();
  raw.close();
  assert.deepEqual(service.open(id).articles, created.articles);
  const check = new DatabaseSync(path, { readOnly: true });
  try {
    assert.equal(check.prepare("PRAGMA user_version").get().user_version, 16);
    assert.deepEqual(
      check
        .prepare("SELECT * FROM article_logistics_profile ORDER BY article_id")
        .all(),
      before,
    );
  } finally {
    check.close();
  }
});
test("v13 upgrades to v16 with article data, brands and history intact", (t) => {
  const root = mkdtempSync(join(tmpdir(), "gear42-v13-"));
  const repo = new SQLite(root),
    service = new Service(repo);
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const created = service.create("Migration 13 → 15"),
    id = created.id,
    path = join(root, id, "catalog.sqlite");
  const beforeState = service.open(id);
  repo.close();
  const raw = new DatabaseSync(path);
  removeEnrichmentSchema(raw);
  raw.exec("PRAGMA user_version=13");
  const beforeArticles = raw.prepare("SELECT * FROM article ORDER BY id").all();
  const beforeBrands = raw
    .prepare("SELECT id,short_code,name FROM brand ORDER BY id")
    .all();
  const beforeRevisions = raw
    .prepare("SELECT * FROM article_revision ORDER BY article_id,revision")
    .all();
  raw.close();
  const migrated = service.open(id);
  assert.deepEqual(migrated.articles, beforeState.articles);
  const check = new DatabaseSync(path, { readOnly: true });
  try {
    assert.equal(check.prepare("PRAGMA user_version").get().user_version, 16);
    assert.deepEqual(
      check.prepare("SELECT * FROM article ORDER BY id").all(),
      beforeArticles,
    );
    assert.deepEqual(
      check.prepare("SELECT id,short_code,name FROM brand ORDER BY id").all(),
      beforeBrands,
    );
    assert.equal(
      Number(
        check
          .prepare(
            "SELECT count(*) count FROM brand WHERE official_domain IS NOT NULL",
          )
          .get().count,
      ),
      0,
    );
    assert.deepEqual(
      check
        .prepare("SELECT * FROM article_revision ORDER BY article_id,revision")
        .all(),
      beforeRevisions,
    );
    assert.deepEqual(check.prepare("PRAGMA foreign_key_check").all(), []);
    assert.deepEqual(
      check
        .prepare(
          "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'enrichment_%' ORDER BY name",
        )
        .all()
        .map((row) => row.name),
      [
        "enrichment_decision",
        "enrichment_discovery_decision",
        "enrichment_discovery_proposal",
        "enrichment_proposal",
        "enrichment_session",
        "enrichment_source",
      ],
    );
  } finally {
    check.close();
  }
});
