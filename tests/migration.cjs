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
  ["unsupported", "PRAGMA user_version=4"],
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
