const test = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { randomUUID } = require("node:crypto");
const { SQLite } = require("../dist/desktop/sqlite"),
  { Service } = require("../dist/desktop/service");
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "gear42-items-")),
    repo = new SQLite(root),
    service = new Service(repo),
    c = service.create("A");
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const action = {
    type: "create",
    catalog: c.id,
    name: "New",
    family: c.articles[0].family_id,
    brand: "",
    model: "",
    kind: 0,
    automatic: true,
    code: c.nextReference,
  };
  function create(values = {}) {
    const { created, catalog } = service.articleAction({
      ...action,
      ...values,
    });
    return catalog.articles.find((a) => a.id === created);
  }
  const archive = (items, archived = true) =>
    service.articleAction({ catalog: c.id, type: "archive", items, archived })
      .catalog;
  return { root, repo, service, c, action, create, archive };
}
test("creation allocates on commit only, checks previews and reserves aliases", (t) => {
  const { repo, service, c, create } = fixture(t);
  for (const invalid of [
    { name: " " },
    { catalog: "other" },
    { family: "missing" },
    { brand: "missing" },
    { code: "DEMO-001", automatic: false },
    { kind: 8 },
    { code: "000009" },
  ])
    assert.throws(() => create(invalid));
  assert.deepEqual(repo.read(), c);
  const a = create();
  assert.equal(a.code, "000003");
  assert.equal(a.identification.reference, a.code);
  assert.equal(a.identification.review, 0);
  assert.equal(a.revision, 1);
  assert.equal(repo.history(a.id)[0].origin, "create");
  service.update(a.id, {
    ...a,
    identification: { ...a.identification, code: "New-42" },
  });
  assert.throws(() => create({ code: "000003", automatic: false }), /Reserved/);
  const next = create({ code: "  E\u0301-01  ", automatic: false });
  assert.equal(next.code, "É-01");
  assert.equal(next.identification.reference, "000004");
  assert.throws(() => create({ code: "É-01", automatic: false }), /Reserved/);
  assert.equal(repo.read().nextReference, "000005");
  repo.close();
  assert.equal(service.open(c.id).articles.length, 4);
});
test("duplicate copies selected groups, leaves identifiers behind and isolates local uses", (t) => {
  const { repo, service, c, create } = fixture(t);
  const [first] = c.articles;
  const p = structuredClone(first.presentation);
  p.note = {
    version: 1,
    kind: "internalNote",
    blocks: [
      { type: "paragraph", content: [{ type: "text", text: "Private" }] },
    ],
  };
  p.uses.push({
    id: randomUUID(),
    shared: false,
    label: {
      fr: "Local",
      en: "",
      revision: 0,
      sourceRevision: 0,
      confirmed: false,
    },
  });
  const edited = service.update(first.id, {
    ...first,
    presentationEdit: { value: p },
    identification: {
      ...first.identification,
      sku: "SKU-42",
      skuReason: "",
      translation: "Translated",
      archived: true,
    },
  }).articles[0];
  const copy = [
    "short",
    "detail",
    "translation",
    "uses",
    "measures",
    "classification",
  ];
  assert.throws(
    () => create({ source: { id: first.id, revision: 1, copy } }),
    /Stale/,
  );
  const item = create({
    source: { id: first.id, revision: edited.revision, copy },
  });
  assert.notEqual(item.id, first.id);
  assert.equal(item.identification.reference, "000003");
  assert.equal(item.identification.sku, "");
  assert.equal(item.identification.translation, "Translated");
  assert.deepEqual(item.identification.refs, []);
  assert.deepEqual(item.identification.history, []);
  assert.equal(item.identification.archived, false);
  assert.equal(item.lastValidatedAt, null);
  assert.equal(item.presentation.note, null);
  assert.equal(item.presentation.short.confirmed, false);
  assert.deepEqual(item.presentation.detail.fr, p.detail.fr);
  assert.equal(item.presentation.uses[0].id, p.uses[0].id);
  assert.notEqual(item.presentation.uses.at(-1).id, p.uses.at(-1).id);
  assert.equal(item.impedance, 8);
  assert.deepEqual(item.physical, first.physical);
  assert.equal(repo.history(item.id).length, 1);
  assert.equal(repo.history(item.id)[0].origin, "duplicate");
});
test("batch archive and restore preserve validation and reject stale batches atomically", (t) => {
  const { c, archive, repo, create } = fixture(t);
  const [a, b] = c.articles;
  assert.throws(() => archive([a, { ...b, revision: 0 }]), /Stale/);
  assert.deepEqual(repo.read(), c);
  const next = archive([a, b]);
  assert.ok(next.articles.every((a) => a.identification.archived));
  assert.equal(next.articles[0].identification.review, 2);
  assert.equal(repo.history(a.id)[0].batch, repo.history(b.id)[0].batch);
  assert.throws(() => create({ code: b.code, automatic: false }), /Reserved/);
  const restored = archive(next.articles, false);
  assert.ok(
    restored.articles.every(
      (a) => !a.identification.archived && a.revision === 3,
    ),
  );
  assert.equal(repo.history(b.id)[0].origin, "unarchive");
});
test("custom masks require all components and manual entry stays independent", (t) => {
  const { c, service, repo, create } = fixture(t);
  const family = c.directory.family.find(
    (f) => f.id === c.articles[0].family_id,
  );
  const next = service.manage({
    catalog: c.id,
    section: "family",
    token: c.token,
    entry: { ...family, short: "ENC" },
  });
  service.manage({
    catalog: c.id,
    section: "mask",
    token: next.token,
    entry: {
      ...next.directory.mask[0],
      name: "{family}-{brand}-{model}-{ref}",
    },
  });
  assert.throws(() => create(), /brand/);
  const auto = create({
    brand: c.directory.brand[0].id,
    model: "X9",
    code: "ENC-LA-X9-000003",
  });
  assert.equal(auto.identification.reference, "000003");
  const manual = create({ automatic: false, code: "Manual-42" });
  assert.equal(manual.identification.reference, "000004");
  assert.equal(repo.read().nextReference, "000005");
});
