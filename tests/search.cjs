const test = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { SQLite } = require("../dist/desktop/sqlite"),
  { Service } = require("../dist/desktop/service");
const {
  filterItems,
  emptyFilters,
  prefixEnd,
} = require("../dist/desktop/search");
const { branch } = require("../dist/desktop/directory");
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "gear42-search-"));
  const repo = new SQLite(root),
    service = new Service(repo),
    c = service.create("A");
  const db = new DatabaseSync(join(root, c.id, "catalog.sqlite"));
  t.after(() => {
    db.close();
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const search = (text, opts = {}) =>
    service.search({
      catalog: c.id,
      text,
      archived: false,
      scan: false,
      format: "",
      ...opts,
    });
  const update = (a, changes, details = {}) =>
    service
      .update(a.id, {
        ...a,
        ...details,
        identification: { ...a.identification, ...changes },
      })
      .articles.find((x) => x.id === a.id);
  return { c, repo, service, db, search, update };
}
test("strict codes before aliases, prefix words across fields and Unicode literals", (t) => {
  const { c, search, update } = fixture(t),
    [a, b] = c.articles;
  update(
    a,
    { code: "ÉTÉ_%42", translation: "Field monitor", model: "Pro" },
    { name: "Équipement mobile" },
  );
  update(b, { code: "demo-001", sku: "ETE-97" });
  const ids = (text) => search(text).map((row) => row.id);
  assert.deepEqual(ids("demo-001"), [b.id, a.id]);
  assert.deepEqual(ids("DEMO-001"), [a.id, b.id]);
  assert.deepEqual(ids("equi moni pro"), [a.id]);
  assert.deepEqual(ids("mobile bass"), []);
  assert.deepEqual(ids("E\u0301TE\u0301_%"), [a.id]);
  assert.deepEqual(ids("ete_%"), [a.id]);
  assert.deepEqual(ids("ete%"), []);
  assert.deepEqual(ids("000001"), [a.id]);
  assert.deepEqual(ids("1"), [a.id]);
  assert.deepEqual(ids("acou"), [a.id]);
  assert.deepEqual(ids("cousti"), []);
  assert.equal(prefixEnd("a" + String.fromCodePoint(0x10ffff)), "b");
  assert.equal(prefixEnd(String.fromCodePoint(0x10ffff)), null);
});
test("active and historical SKUs, references, archive scope, privacy and verified rebuild", (t) => {
  const { c, repo, search, service, db, update } = fixture(t),
    [a, b] = c.articles;
  const edited = update(a, {
    sku: "0012",
    skuReason: "",
    alternatives: ["ALT-42"],
    refs: [
      { ...a.identification.refs[0], obsolete: true, note: "confidential" },
    ],
  });
  const current = update(edited, { sku: "0023" });
  update(b, { sku: "0012" });
  assert.deepEqual(
    search("0012").map((r) => r.id),
    [b.id, a.id],
  );
  assert.deepEqual(search("0012")[1].fields, ["previous"]);
  const period = search("0012")[1].periods.find((p) => p.value === "0012");
  assert.ok(period.from <= period.until);
  assert.equal(search("alt-4")[0].id, a.id);
  assert.equal(search("004587")[0].fields.includes("external"), true);
  assert.deepEqual(search("confidential"), []);
  const saved = repo.read();
  db.exec(
    "DELETE FROM search_term; INSERT INTO search_term SELECT id,'name','orphan' FROM article",
  );
  assert.equal(search("alt").length, 0);
  service.rebuildSearch(c.id);
  assert.deepEqual(search("orphan"), []);
  assert.equal(search("alt").length, 1);
  assert.deepEqual(repo.read(), saved);
  update(current, { archived: true });
  assert.equal(search("alt").length, 0);
  assert.equal(search("alt", { archived: true })[0].id, a.id);
  assert.throws(() => search("alt", { catalog: "other" }));
});
test("exact symbol payloads, format, multiple candidates, one result per item", (t) => {
  const { c, search, update } = fixture(t),
    [a, b] = c.articles;
  const symbol = (format) => ({ format, value: "ABC_%", generated: false });
  update(a, { symbols: [symbol("QR Code"), symbol("Data Matrix")] });
  update(b, { sku: "ABC_%", symbols: [symbol("Code 128")] });
  assert.deepEqual(
    search("ABC_%", { scan: true }).map((r) => r.id),
    [a.id, b.id],
  );
  assert.deepEqual(search("abc_%", { scan: true }), []);
  assert.deepEqual(search("ABC_", { scan: true }), []);
  assert.deepEqual(
    search("ABC_%", { scan: true, format: "Code 128" }).map((r) => r.id),
    [b.id],
  );
  assert.equal(search("ABC_%").length, 2);
});
test("facets combine with descendants, primary-only, sort and search results", (t) => {
  const { c, repo, update } = fixture(t),
    [a, b] = c.articles;
  const tag = c.directory.keyword[0].id;
  update(
    b,
    { secondary: [a.family_id], tags: [tag], commercial: 2, kind: 1 },
    { name: "Alpha" },
  );
  const next = repo.read(),
    tree = branch(
      c.directory.family,
      c.families.find((f) => f.id === a.family_id).parent_id,
    );
  const ids = (filters, results) =>
    filterItems(
      next,
      { ...emptyFilters, ...filters },
      tree,
      false,
      results,
    ).map((x) => x.id);
  assert.deepEqual(ids({ sort: "name" }), [b.id, a.id]);
  assert.deepEqual(ids({ primary: true }), [a.id]);
  assert.deepEqual(
    ids({
      keyword: tag,
      brand: "none",
      review: "0",
      kind: "1",
      commercial: "2",
    }),
    [b.id],
  );
  assert.deepEqual(
    ids({ brand: a.identification.brandId, source: c.directory.source[0].id }),
    [a.id],
  );
  assert.deepEqual(ids({ keyword: tag }, [{ id: a.id, fields: ["name"] }]), []);
});
test("parent-family assignments survive child creation and parent filters include both levels", (t) => {
  const { c, repo, service, update } = fixture(t),
    [a, b] = c.articles;
  const addFamily = (name, parent = "") => {
    const current = repo.read();
    const next = service.manage({
      catalog: c.id,
      section: "family",
      token: current.token,
      entry: {
        id: "",
        name,
        en: name,
        short: "",
        parent,
        position: current.directory.family.length,
        visibility: "internal",
        system: "",
        kind: "other",
        officialDomain: "",
      },
    });
    return next.directory.family.find((family) => family.name === name).id;
  };
  const parent = addFamily("Fixture audio");
  update(a, { family: parent });
  const child = addFamily("Fixture passive", parent);
  update(b, { family: child });
  const current = repo.read(),
    tree = branch(current.directory.family, parent),
    ids = filterItems(current, emptyFilters, tree, false).map(
      (item) => item.id,
    );
  assert.equal(
    current.articles.find((item) => item.id === a.id).family_id,
    parent,
  );
  assert.equal(
    current.articles.find((item) => item.id === b.id).family_id,
    child,
  );
  assert.deepEqual(ids.sort(), [a.id, b.id].sort());
});
