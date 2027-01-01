const test = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { randomUUID } = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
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
test("accessory and packaging links persist atomically with shared revisions", (t) => {
  const { root, repo, service, c, create } = fixture(t);
  const equipment = c.articles[0];
  const accessory = create({
    name: "Cable",
    kind: 1,
    code: "ACC-0X",
    automatic: false,
  });
  const packageItem = create({
    name: "Flight case",
    kind: 2,
    code: "CASE-0X",
    automatic: false,
  });
  const otherPackage = create({
    name: "Second case",
    kind: 2,
    code: "CASE-0Y",
    automatic: false,
  });
  const link = (type, from, to, qty, preferred = false) => ({
    id: randomUUID(),
    from,
    to,
    type,
    qty,
    option: 0,
    condition: "",
    note: "",
    proof: "",
    publish: false,
    inverse: false,
    removed: "",
    reason: "",
    revision: 0,
    preferred,
  });
  const accessoryLink = link(0, equipment.id, accessory.id, 1);
  const packageLink = link(4, equipment.id, packageItem.id, 2, true);
  const otherPackageLink = link(4, equipment.id, otherPackage.id, 4);
  const before = service.open(c.id);
  service.update(equipment.id, {
    ...equipment,
    relationshipDraft: {
      catalogToken: before.token,
      articleRevisions: Object.fromEntries(
        before.articles.map((a) => [a.id, a.revision]),
      ),
      links: [accessoryLink, packageLink, otherPackageLink],
    },
  });
  const saved = service.open(c.id);
  assert.deepEqual(
    saved.relationships.map(({ type, from, to, qty, preferred }) => ({
      type,
      from,
      to,
      qty,
      preferred,
    })),
    [
      {
        type: 0,
        from: equipment.id,
        to: accessory.id,
        qty: 1,
        preferred: false,
      },
      {
        type: 4,
        from: equipment.id,
        to: packageItem.id,
        qty: 2,
        preferred: true,
      },
      {
        type: 4,
        from: equipment.id,
        to: otherPackage.id,
        qty: 4,
        preferred: false,
      },
    ],
  );
  assert.equal(saved.relationshipEvents.length, 3);
  assert.equal(
    saved.articles.find((a) => a.id === equipment.id).revision,
    equipment.revision + 1,
  );
  assert.equal(
    saved.articles.find((a) => a.id === packageItem.id).revision,
    packageItem.revision + 1,
  );
  const revisions = Object.fromEntries(
    saved.articles.map((a) => [a.id, a.revision]),
  );
  const source = saved.articles.find((a) => a.id === equipment.id);
  const changedPackage = saved.relationships.find(
    (row) => row.to === otherPackage.id,
  );
  assert.throws(
    () =>
      service.update(equipment.id, {
        ...source,
        relationshipDraft: {
          catalogToken: saved.token,
          articleRevisions: revisions,
          links: [{ ...changedPackage, preferred: true }],
        },
      }),
    /Clear the previous preferred package/,
  );
  service.update(equipment.id, {
    ...source,
    relationshipDraft: {
      catalogToken: saved.token,
      articleRevisions: revisions,
      links: [
        {
          ...saved.relationships.find((row) => row.to === packageItem.id),
          preferred: false,
        },
        { ...changedPackage, preferred: true },
      ],
    },
  });
  const switched = service.open(c.id);
  assert.equal(switched.relationshipEvents.length, 5);
  assert.equal(
    switched.relationships.find((row) => row.to === packageItem.id).preferred,
    false,
  );
  assert.equal(
    switched.relationships.find((row) => row.to === otherPackage.id).preferred,
    true,
  );
  const accessoryArticle = switched.articles.find((a) => a.id === accessory.id);
  service.update(accessory.id, {
    ...accessoryArticle,
    relationshipDraft: {
      catalogToken: switched.token,
      articleRevisions: Object.fromEntries(
        switched.articles.map((a) => [a.id, a.revision]),
      ),
      links: [
        {
          ...switched.relationships.find((row) => row.id === accessoryLink.id),
          note: "Shared relation note",
        },
      ],
    },
  });
  const reciprocal = service.open(c.id);
  assert.equal(
    reciprocal.relationships.find((row) => row.id === accessoryLink.id).note,
    "Shared relation note",
  );
  assert.equal(
    reciprocal.articles.find((a) => a.id === equipment.id).revision,
    switched.articles.find((a) => a.id === equipment.id).revision + 1,
  );
  const publicSnapshot = structuredClone(reciprocal);
  for (const article of publicSnapshot.articles)
    article.identification.review = 2;
  publicSnapshot.relationships = publicSnapshot.relationships.map((row) =>
    row.type === 0
      ? { ...row, publish: true }
      : { ...row, publish: true, inverse: true },
  );
  const {
    internalSheet,
    sheetHTML,
  } = require("../dist/desktop/internal-sheet");
  const product = (articleId, lang = "en") => {
    const article = publicSnapshot.articles.find((a) => a.id === articleId);
    return internalSheet(publicSnapshot, articleId, {
      token: publicSnapshot.token,
      revision: article.revision,
      lang,
      illustration: "none",
      publication: {
        mode: "standard",
        layout: "detail",
        confirmed: true,
        imageId: "",
      },
    });
  };
  assert(
    product(equipment.id).associations.some(
      (row) => row.code === accessory.code,
    ),
  );
  assert(
    product(equipment.id, "fr").associations.some(
      (row) => row.code === accessory.code && row.label === "Accessoire",
    ),
  );
  const raw = new DatabaseSync(join(root, c.id, "catalog.sqlite"));
  assert.throws(
    () =>
      raw
        .prepare("UPDATE article SET kind='equipment' WHERE id=?")
        .run(accessory.id),
    /kind conflicts/,
  );
  assert.throws(
    () =>
      raw
        .prepare("DELETE FROM catalog_relation WHERE id=?")
        .run(accessoryLink.id),
    /identity is permanent/,
  );
  assert.throws(
    () =>
      raw
        .prepare(
          "UPDATE catalog_relation_event SET reason='' WHERE id=(SELECT id FROM catalog_relation_event LIMIT 1)",
        )
        .run(),
    /history is immutable/,
  );
  raw.close();
  assert.match(sheetHTML(product(packageItem.id)), /Carries.*DEMO-001/);
  publicSnapshot.articles.find(
    (a) => a.id === accessory.id,
  ).identification.review = 1;
  assert(
    !product(equipment.id).associations.some(
      (row) => row.code === accessory.code,
    ),
  );
  const removeSnapshot = service.open(c.id);
  const currentEquipment = removeSnapshot.articles.find(
    (a) => a.id === equipment.id,
  );
  const accessoryRow = removeSnapshot.relationships.find(
    (row) => row.id === accessoryLink.id,
  );
  service.update(equipment.id, {
    ...currentEquipment,
    relationshipDraft: {
      catalogToken: removeSnapshot.token,
      articleRevisions: Object.fromEntries(
        removeSnapshot.articles.map((a) => [a.id, a.revision]),
      ),
      links: [
        {
          ...accessoryRow,
          removed: "obsolete",
          reason: "Reference no longer needed",
        },
      ],
    },
  });
  const removedSnapshot = service.open(c.id);
  assert(
    removedSnapshot.relationships.find((row) => row.id === accessoryLink.id)
      .removed,
  );
  const removedEquipment = removedSnapshot.articles.find(
    (a) => a.id === equipment.id,
  );
  const removedRow = removedSnapshot.relationships.find(
    (row) => row.id === accessoryLink.id,
  );
  service.update(equipment.id, {
    ...removedEquipment,
    relationshipDraft: {
      catalogToken: removedSnapshot.token,
      articleRevisions: Object.fromEntries(
        removedSnapshot.articles.map((a) => [a.id, a.revision]),
      ),
      links: [{ ...removedRow, removed: "", reason: "Restored after review" }],
    },
  });
  const restored = service.open(c.id);
  assert.equal(
    restored.relationships.find((row) => row.id === accessoryLink.id).removed,
    "",
  );
  assert.equal(restored.relationshipEvents.length, 8);
  assert.throws(
    () =>
      service.update(equipment.id, {
        ...restored.articles.find((a) => a.id === equipment.id),
        relationshipDraft: {
          catalogToken: restored.token,
          articleRevisions: Object.fromEntries(
            restored.articles.map((a) => [a.id, a.revision]),
          ),
          links: [{ ...restored.relationships[0], to: packageItem.id }],
        },
      }),
    /immutable/,
  );
  repo.close();
  assert.equal(service.open(c.id).relationships.length, 3);
});
test("concurrent relationship drafts reject the stale writer without losing the winner", (t) => {
  const { root, repo, service, c, create } = fixture(t);
  const secondRepo = new SQLite(root);
  t.after(() => secondRepo.close());
  const secondService = new Service(secondRepo);
  const equipment = c.articles[0];
  const accessory = create({
    name: "Concurrent cable",
    kind: 1,
    code: "CONCURRENT-ACC",
    automatic: false,
  });
  const link = {
    id: randomUUID(),
    from: equipment.id,
    to: accessory.id,
    type: 0,
    qty: 1,
    option: 0,
    condition: "",
    note: "",
    proof: "",
    publish: false,
    inverse: false,
    removed: "",
    reason: "",
    revision: 0,
    preferred: false,
  };
  const initial = service.open(c.id);
  service.update(equipment.id, {
    ...equipment,
    relationshipDraft: {
      catalogToken: initial.token,
      articleRevisions: Object.fromEntries(
        initial.articles.map((a) => [a.id, a.revision]),
      ),
      links: [link],
    },
  });
  const first = service.open(c.id),
    second = secondService.open(c.id);
  const updateNote = (snapshot, note) => ({
    ...snapshot.articles.find((a) => a.id === equipment.id),
    relationshipDraft: {
      catalogToken: snapshot.token,
      articleRevisions: Object.fromEntries(
        snapshot.articles.map((a) => [a.id, a.revision]),
      ),
      links: [{ ...snapshot.relationships[0], note }],
    },
  });
  service.update(equipment.id, updateNote(first, "First edit"));
  assert.throws(
    () => secondService.update(equipment.id, updateNote(second, "Stale edit")),
    /Stale relationship draft/,
  );
  assert.equal(secondService.open(c.id).relationships[0].note, "First edit");
  secondRepo.close();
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
