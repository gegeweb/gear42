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
  db.exec("PRAGMA user_version=12");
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
  const a = makeLink("one", "a", "b", 0);
  assert.match(checkLink(makeLink("two", "a", "b", 0), [a], t), /Already/);
  assert.equal(checkLink(makeLink("two", "b", "a", 0), [a], t), "");
  assert.match(
    checkLink(makeLink("two", "a", "b", 2), [a], t),
    /not available/,
  );
  const base = { links: [a], journal: [] };
  assert.equal(delta(base, [{ ...a, note: "internal" }]).affected.size, 0);
  assert.deepEqual([...delta(base, [{ ...a, inverse: true }]).affected], ["b"]);
  assert.equal(delta(base, [{ ...a, removed: "obsolete" }]).affected.size, 2);
  const catalog = {
    id: "test",
    token: "token",
    articles: [
      { id: "a", revision: 1 },
      { id: "b", revision: 3 },
    ],
    relationships: [a],
    relationshipEvents: [],
  };
  assert.equal(
    saveLinks(catalog, "a", base, [{ ...a, removed: "obsolete" }]).links.length,
    1,
  );
  assert.deepEqual(
    saveLinks(catalog, "a", base, [{ ...a, note: "internal" }])
      .articleRevisions,
    { a: 1, b: 3 },
  );
  assert.equal(relations(catalog).journal.length, 0);
  assert.equal(relations({ ...catalog, id: "another" }).links.length, 1);
});
