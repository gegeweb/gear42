const test = require("node:test"),
  assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs"),
  { join } = require("node:path");
const { SQLite } = require("../dist/desktop/sqlite"),
  { Service } = require("../dist/desktop/service");
test("catalog isolation, persistence and validation", (t) => {
  const root = mkdtempSync(join(require("node:os").tmpdir(), "gear42-"));
  const repo = new SQLite(root),
    service = new Service(repo);
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true });
  });
  const a = service.create("A"),
    item = a.articles[0];
  assert.deepEqual(
    a.articles.map((article) => article.code),
    ["DEMO-001", "DEMO-002"],
  );
  assert.throws(() => service.update(item.id, { ...item, name: " " }));
  assert.throws(() => service.open("../"));
  assert.throws(() => service.preferences("en", "red"));
  assert.throws(() => service.update(item.id, { ...item, net_kg: -1 }));
  service.update(item.id, {
    ...item,
    name: "Test '42",
    net_kg: 0,
    impedance: null,
    description: "Demo",
  });
  service.preferences("en", "light");
  const b = service.create("B");
  assert.throws(() => service.update(item.id, item));
  repo.close();
  const saved = service.open(a.id);
  assert.equal(saved.articles[0].name, "Test '42");
  assert.equal(saved.articles[0].net_kg, 0);
  assert.equal(saved.articles[0].impedance, null);
  assert.equal(saved.articles[0].description, "Demo");
  assert.equal(saved.theme, "light");
  assert.equal(saved.locale, "en");
  assert.deepEqual(service.open(b.id), b);
  const db = new (require("node:sqlite").DatabaseSync)(
    join(root, a.id, "catalog.sqlite"),
  );
  db.exec(
    "ALTER TABLE article DROP COLUMN description; ALTER TABLE article DROP COLUMN impedance; ALTER TABLE article DROP COLUMN net_kg; PRAGMA user_version=1",
  );
  const migrated = service.open(a.id).articles[0];
  assert.equal(migrated.name, "Test '42");
  assert.equal(migrated.id, item.id);
  assert.equal(migrated.net_kg, null);
  db.exec("PRAGMA user_version=3");
  db.close();
  assert.throws(() => service.open(a.id), /Unsupported/);
});

test("association identity, cycles, revision scope and draft isolation", () => {
  const {
    makeLink,
    checkLink,
    delta,
    saveLinks,
    relations,
  } = require("../dist/ui/relations");
  const t = (fr, en) => en;
  const a = makeLink("one", "a", "b", 2);
  assert.match(checkLink(makeLink("two", "b", "a", 2), [a], t), /Already/);
  assert.equal(checkLink(makeLink("two", "b", "a", 0), [a], t), "");
  for (const type of [3, 5, 7]) {
    const rows = [makeLink("a", "a", "b", type), makeLink("b", "b", "c", type)];
    assert.match(checkLink(makeLink("c", "c", "a", type), rows, t), /Cycle/);
  }
  assert.match(
    checkLink(makeLink("b", "a", "c", 5), [makeLink("a", "a", "b", 5)], t),
    /parent/,
  );
  const base = { links: [a], journal: [] };
  assert.equal(delta(base, [{ ...a, note: "internal" }]).affected.size, 0);
  assert.deepEqual([...delta(base, [{ ...a, inverse: true }]).affected], ["b"]);
  assert.equal(delta(base, [{ ...a, removed: "obsolete" }]).affected.size, 2);
  const catalog = { id: "test", articles: [] };
  saveLinks(catalog, "a", base, [{ ...a, removed: "obsolete" }]);
  assert.equal(relations(catalog).journal.length, 1);
  assert.equal(relations({ ...catalog, id: "another" }).links.length, 0);
});
