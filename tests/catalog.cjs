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
  assert.throws(() => service.rename(item.id, " "));
  assert.throws(() => service.open("../"));
  assert.throws(() => service.preferences("en", "red"));
  service.rename(item.id, "Test '42");
  service.preferences("en", "light");
  const b = service.create("B");
  assert.throws(() => service.rename(item.id, "Other"));
  repo.close();
  const saved = service.open(a.id);
  assert.equal(saved.articles[0].name, "Test '42");
  assert.equal(saved.theme, "light");
  assert.equal(saved.locale, "en");
  assert.deepEqual(service.open(b.id), b);
  const db = new (require("node:sqlite").DatabaseSync)(
    join(root, a.id, "catalog.sqlite"),
  );
  db.exec("PRAGMA user_version=2");
  db.close();
  assert.throws(() => service.open(a.id), /Unsupported/);
});
