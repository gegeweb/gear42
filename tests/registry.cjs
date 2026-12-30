const test = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { SQLite } = require("../dist/desktop/sqlite");
const { Service } = require("../dist/desktop/service");
const { blank, articleCode, pathLabel } = require("../dist/desktop/directory");
function setup(t) {
  const root = mkdtempSync(join(tmpdir(), "gear42-ref-")),
    repo = new SQLite(root),
    service = new Service(repo);
  const c = service.create("A");
  const db = new DatabaseSync(join(root, c.id, "catalog.sqlite"), {
    readOnly: true,
  });
  t.after(() => {
    db.close();
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  function edit(section, fields, remove = false, token = repo.read().token) {
    return service.manage({
      section,
      entry: { ...blank(), ...fields },
      catalog: c.id,
      remove,
      token,
    });
  }
  return { c, edit, service, db, repo };
}
test("tree moves preserve assignments and reject cycles, duplicates and stale edits", (t) => {
  const { c, edit, repo } = setup(t);
  const f = c.directory.family.find((f) => f.id === c.articles[0].family_id);
  const root = c.directory.family.find((r) => r.id === f.parent);
  const next = edit("family", { name: "Scène", short: "ST" });
  const stage = next.directory.family.find((r) => r.short === "ST");
  assert.throws(() => edit("family", { ...root, parent: f.id }), /hierarchy/);
  assert.throws(() => edit("family", { name: "Scène" }), /Duplicate/);
  assert.throws(() => edit("family", { name: "Other", short: "ST" }), /UNIQUE/);
  assert.throws(
    () => edit("family", { ...root, name: "Old" }, false, c.token),
    /Stale/,
  );
  const moved = edit("family", { ...root, parent: stage.id });
  assert.equal(
    pathLabel(moved.directory.family, f.id, true),
    "Scène › Sound › Speakers",
  );
  assert.equal(moved.articles[0].identification.family, f.id);
  assert.equal(moved.articles[0].identification.review, 1);
  assert.throws(() => edit("family", stage, true));
  assert.deepEqual(repo.read(), moved);
  const empty = edit("family", { name: "Empty" }).directory.family.find(
    (r) => r.name === "Empty",
  );
  assert.ok(
    !edit("family", empty, true).directory.family.some(
      (r) => r.id === empty.id,
    ),
  );
});
test("mask components, explicit generation, permanent aliases and stable brand IDs", (t) => {
  const { c, edit, service, db, repo } = setup(t);
  const brand = c.directory.brand[0],
    family = c.directory.family.find((r) => r.id === c.articles[0].family_id);
  assert.throws(
    () => edit("mask", { id: "mask", name: "{sku}" }),
    /Invalid mask/,
  );
  const mask = edit("mask", {
    id: "mask",
    name: "{family}-{brand}-{model}-{ref}",
  });
  assert.throws(
    () => articleCode(mask.directory, mask.articles[0].identification),
    /family/,
  );
  const changed = edit("family", { ...family, short: "ENC" });
  assert.equal(changed.articles[0].identification.review, 2);
  const a = changed.articles[0],
    d = a.identification;
  assert.equal(d.code, "DEMO-001");
  const code = articleCode(changed.directory, d);
  assert.equal(code, "ENC-LA-X8-000001");
  assert.throws(
    () =>
      service.update(a.id, {
        ...a,
        generated: true,
        identification: { ...d, code: "invalid" },
      }),
    /mask/,
  );
  service.update(a.id, {
    ...a,
    generated: true,
    identification: { ...d, review: 1, code },
  });
  assert.equal(
    db
      .prepare(
        "SELECT method FROM code_history WHERE article_id=? ORDER BY revision DESC",
      )
      .get(a.id).method,
    "generated",
  );
  const renamed = edit("brand", { ...brand, name: "Renamed" });
  const item = renamed.articles.find((x) => x.id === a.id);
  assert.equal(item.code, code);
  assert.deepEqual(item.identification.history, ["DEMO-001"]);
  assert.equal(item.identification.brandId, brand.id);
  assert.equal(
    db
      .prepare(
        "SELECT term FROM search_term WHERE field='brand' AND article_id=?",
      )
      .get(a.id).term,
    "renamed",
  );
  assert.throws(() => edit("brand", brand, true));
  repo.close();
  assert.deepEqual(service.open(c.id), renamed);
});
test("keyword visibility and source impact are journaled and protected", (t) => {
  const { c, service, edit, db } = setup(t);
  const generic = c.directory.keyword.find((k) => k.system === "generic");
  assert.throws(() => edit("keyword", generic, true));
  const a = c.articles[0];
  service.update(a.id, {
    ...a,
    identification: { ...a.identification, tags: [generic.id] },
  });
  const renamed = edit("keyword", { ...generic, name: "Standard", en: "" });
  assert.equal(renamed.articles[0].identification.review, 2);
  const published = edit("keyword", { ...generic, visibility: "public" });
  assert.equal(published.articles[0].identification.review, 1);
  assert.equal(
    published.directory.keyword.find((k) => k.id === generic.id).system,
    "generic",
  );
  const source = c.directory.source[0];
  assert.throws(() => edit("source", source, true));
  const updated = edit("source", {
    ...source,
    name: "Supplier",
    kind: "supplier",
  });
  assert.equal(updated.articles[0].identification.refs[0].source, "Supplier");
  assert.equal(
    db
      .prepare(
        "SELECT origin FROM article_revision WHERE article_id=? ORDER BY revision DESC",
      )
      .get(a.id).origin,
    "shared",
  );
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});
