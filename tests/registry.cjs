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
  return { c, edit, service, db, repo, root };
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

test("manufacturer domain is saved per brand and validated as a hostname", (t) => {
  const { c, edit, db } = setup(t);
  const brand = c.directory.brand[0];
  const saved = edit("brand", {
    ...brand,
    officialDomain: "www.maker.example",
  });
  assert.equal(
    saved.directory.brand.find((item) => item.id === brand.id).officialDomain,
    "www.maker.example",
  );
  assert.equal(
    db.prepare("SELECT official_domain FROM brand WHERE id=?").get(brand.id)
      .official_domain,
    "www.maker.example",
  );
  assert.throws(
    () =>
      edit("brand", { ...brand, officialDomain: "https://maker.example/path" }),
    /Invalid official domain/,
  );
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

const {
  emptyDefinition,
  selectable,
  kinds,
} = require("../dist/desktop/dictionary");
function dictionary(t) {
  const { service, repo, c, db, root } = setup(t);
  const save = (entry, options = {}) =>
    service.manage({
      section: "dictionary",
      catalog: c.id,
      entry,
      token: repo.read().token,
      confirmed: true,
      ...options,
    });
  function add(category, name, fields = {}, options = {}) {
    const row = {
      ...emptyDefinition(category),
      name,
      code: category === "group" ? "" : name,
      ...fields,
    };
    return save(row, options).directory.dictionary.find(
      (r) => r.category === category && r.name === name,
    );
  }
  return { service, repo, c, db, save, add, root };
}
test("dictionary preserves six definition types, translations, identity and catalog scope", (t) => {
  const { service, repo, c, db, save, add } = dictionary(t);
  const group = add("group", "Audio", { en: "Sound" });
  const list = add("list", "Types");
  for (const kind of kinds) {
    const row = add("property", kind, {
      kind,
      group: group.id,
      list: kind === "choice" ? list.id : "",
      translatable: kind === "text",
      multiple: true,
    });
    assert.equal(row.kind, kind);
    assert.equal(row.group, group.id);
  }
  assert.throws(() =>
    add("property", "Invalid", { kind: "boolean", translatable: true }),
  );
  const original = c.directory.dictionary.find(
    (r) => r.code === "nominal_impedance",
  );
  assert.throws(() => save({ ...original, kind: "integer" }));
  assert.throws(() => save({ ...original, archived: true }));
  assert.throws(() => save(original, { confirmed: false }));
  assert.throws(() => save(original, { token: c.token }));
  const updated = save({
    ...original,
    name: "Impédance nominale",
    aliases: "Charge, Z",
  });
  const entry = updated.directory.dictionary.find((r) => r.id === original.id);
  assert.equal(entry.state, "outdated");
  assert.equal(entry.aliases, "Charge, Z");
  assert.equal(updated.articles[0].impedance, 8);
  assert.equal(
    db.prepare("SELECT count(*) n FROM property_version").get().n,
    9,
  );
  assert.equal(service.create("B").directory.dictionary.length, 4);
  repo.close();
  assert.deepEqual(
    service.open(c.id).directory.dictionary,
    updated.directory.dictionary,
  );
});
test("shared options respect list mode, restrictions, archival and controlled merge", (t) => {
  const { repo, c, save, add, root, db } = dictionary(t);
  const list = add("list", "Connectors"),
    other = add("list", "Other");
  const first = add("property", "Input", { kind: "choice", list: list.id });
  const second = add("property", "Output", { kind: "choice", list: list.id });
  assert.throws(
    () => add("option", "XLR", { list: list.id }, { fromSheet: true }),
    /Closed/,
  );
  save({ ...list, extensible: true });
  const source = add(
    "option",
    "XLR",
    { list: list.id, en: "Connector", aliases: "Three pin" },
    { fromSheet: true },
  );
  assert.throws(() => save({ ...source, name: "X" }, { fromSheet: true }));
  const target = add("option", "XLR3", { list: list.id });
  const invalid = add("option", "Jack", { list: other.id });
  const speaker = c.articles[0].family_id,
    backline = c.articles[1].family_id;
  // Existing answers keep their original option and occurrence after a merge.
  const writer = new DatabaseSync(join(root, c.id, "catalog.sqlite"));
  try {
    writer
      .prepare(
        "INSERT INTO property_occurrence(id,article_id,property_id,kind,position) VALUES('row',?,?,'choice',0)",
      )
      .run(c.articles[0].id, first.id);
    writer
      .prepare("INSERT INTO property_cell VALUES('cell','row',?,1,'choice')")
      .run(first.id);
    writer
      .prepare("INSERT INTO choice_value VALUES('cell',?,1,'choice',?,?)")
      .run(first.id, list.id, source.id);
  } finally {
    writer.close();
  }
  const restricted = save({
    ...source,
    excludedProperties: [first.id],
    excludedFamilies: [speaker],
  });
  const current = restricted.directory.dictionary.find(
    (r) => r.id === source.id,
  );
  assert.equal(selectable(current, first.id, backline, restricted), false);
  assert.equal(selectable(current, second.id, speaker, restricted), false);
  assert.equal(selectable(current, second.id, backline, restricted), true);
  assert.throws(() => save({ ...current, merged: invalid.id }));
  const archived = save({
    ...current,
    archived: true,
  }).directory.dictionary.find((r) => r.id === source.id);
  assert.equal(archived.en, "Connector");
  assert.equal(selectable(archived, second.id, backline, repo.read()), false);
  const merged = save({
    ...archived,
    merged: target.id,
  }).directory.dictionary.find((r) => r.id === source.id);
  const answer = db.prepare("SELECT * FROM resolved_choice").get();
  assert.equal(answer.cell_id, "cell");
  assert.equal(answer.option_id, source.id);
  assert.equal(answer.effective_id, target.id);
  assert.equal(merged.aliases, "Three pin");
  assert.equal(merged.merged, target.id);
  assert.throws(() => save({ ...target, merged: source.id }));
  assert.throws(() => save({ ...source, archived: false }));
});
