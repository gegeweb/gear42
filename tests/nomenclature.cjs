const test = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { randomUUID } = require("node:crypto");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { SQLite } = require("../dist/desktop/sqlite");
const { Service } = require("../dist/desktop/service");
const { fieldIds } = require("../dist/desktop/presentation");
const { emptyDefinition } = require("../dist/desktop/dictionary");
const { resolveRules } = require("../dist/desktop/nomenclature");
const imp = fieldIds.impedance;
function setup(t) {
  const root = mkdtempSync(join(tmpdir(), "gear42-rules-"));
  const repo = new SQLite(root),
    service = new Service(repo),
    c = service.create("Rules");
  const db = new DatabaseSync(join(root, c.id, "catalog.sqlite"));
  db.prepare("UPDATE article SET sku_reason=NULL WHERE id=?").run(
    c.articles[0].id,
  );
  t.after(() => {
    db.close();
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const [first, other] = c.articles,
    child = first.family_id,
    parent = c.directory.family.find((f) => f.id === child).parent,
    target = other.family_id;
  const read = () => repo.read(),
    item = () => read().articles[0];
  function define(name, kind = "decimal", extra = {}) {
    return service
      .manage({
        section: "dictionary",
        catalog: c.id,
        token: read().token,
        entry: {
          ...emptyDefinition("property"),
          code: name,
          name,
          kind,
          ...extra,
        },
      })
      .directory.dictionary.find((r) => r.code === name).id;
  }
  function rule(family, property, mode, settings = {}) {
    return service.manage({
      section: "rule",
      catalog: c.id,
      token: read().token,
      family,
      property,
      confirmed: true,
      rule: mode ? { property, mode, settings } : null,
    });
  }
  function save(fields = {}, changes = {}, token = read().token) {
    const a = item();
    return service.update(a.id, {
      ...a,
      identification: { ...a.identification, ...fields },
      nomenclature: { token, changes },
    }).articles[0];
  }
  function row(id = imp, family = item().family_id) {
    return resolveRules(read().directory, item(), family).find(
      (r) => r.property.id === id,
    );
  }
  return {
    c,
    repo,
    service,
    db,
    first,
    child,
    parent,
    target,
    read,
    item,
    define,
    rule,
    save,
    row,
  };
}
test("per-setting inheritance, false and zero, compatible units and secondary isolation", (t) => {
  const {
    c,
    repo,
    service,
    db,
    first,
    child,
    parent,
    target,
    item,
    rule,
    save,
    row,
  } = setup(t);
  const unit = c.directory.units.find((u) => u.symbol === "kΩ").id;
  rule(parent, imp, "add", { position: 7, kpi: true });
  rule(child, imp, "override", { unit });
  assert.equal(row().origins.unit, child);
  assert.equal(row().origins.kpi, parent);
  assert.equal(row().values.position, 7);
  assert.equal(item().identification.review, 2);
  rule(target, imp, "exclude");
  const before = row();
  save({ secondary: [target] });
  assert.deepEqual(row(), before);
  save(
    {},
    {
      [imp]: {
        property: imp,
        mode: "override",
        settings: { kpi: false, position: 0 },
      },
    },
  );
  assert.equal(row().values.position, 0);
  assert.equal(row().values.kpi, false);
  assert.equal(row().origins.position, first.id);
  assert.equal(item().impedance, 8);
  assert.throws(
    () =>
      rule(child, imp, "override", {
        unit: c.directory.units.find((u) => u.symbol === "kg").id,
      }),
    /Incompatible/,
  );
  assert.equal(row().values.unit, unit);
  repo.close();
  service.open(c.id);
  assert.equal(row().values.unit, unit);
  save({}, { [imp]: null });
  assert.equal(row().values.kpi, true);
  assert.equal(
    db.prepare("SELECT count(*) n FROM article_impedance").get().n,
    1,
  );
});
test("audio impedance applicability follows family rules, explicit exclusions and preserves existing evidence", (t) => {
  const { c, db, service, read, item, rule, save } = setup(t);
  const addFamily = (name, parent = "") => {
    const current = read();
    const next = service.manage({
      section: "family",
      catalog: c.id,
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
  const audio = addFamily("Fixture audio"),
    amplification = addFamily("Amplification audio", audio),
    passive = addFamily("Enceintes passives", audio),
    transducers = addFamily("Haut-parleurs", audio),
    consoles = addFamily("Consoles de mixage", audio),
    activeException = addFamily("Enceintes actives", passive),
    lighting = addFamily("Éclairage"),
    structures = addFamily("Structures"),
    packaging = addFamily("Conditionnements");
  const source = item();
  db.prepare(
    "INSERT INTO impedance_control VALUES(?,?) ON CONFLICT(article_id) DO UPDATE SET metadata=excluded.metadata",
  ).run(
    source.id,
    JSON.stringify({
      verification: "verified",
      origin: "manufacturer",
      method: "manual",
    }),
  );
  rule(amplification, imp, "add", { requirement: "optional" });
  rule(passive, imp, "add", { requirement: "optional" });
  rule(transducers, imp, "add", { requirement: "optional" });
  rule(activeException, imp, "exclude");
  const effective = (family) =>
    resolveRules(read().directory, item(), family).find(
      (row) => row.property.id === imp,
    );
  for (const family of [amplification, passive, transducers])
    assert.equal(effective(family).state, "active");
  for (const family of [audio, consoles, lighting, structures, packaging])
    assert.equal(
      effective(family).state,
      "outside",
      read().directory.family.find((entry) => entry.id === family).name,
    );
  assert.equal(effective(activeException).state, "excluded");
  const before = item();
  save({ family: passive });
  const after = item();
  assert.equal(after.impedance, before.impedance);
  assert.deepEqual(after.impedanceInput, before.impedanceInput);
  assert.deepEqual(after.impedanceMeta, before.impedanceMeta);
  assert.equal(
    db
      .prepare("SELECT count(*) n FROM article_impedance WHERE article_id=?")
      .get(after.id).n,
    1,
  );
});

test("impedance remains family-scoped and absent from unrelated families", (t) => {
  const { child, target, rule, row } = setup(t);
  assert.equal(row(imp, target).state, "outside");
  assert.equal(row(imp, target).count, 1);
  rule(child, imp, "add");
  assert.equal(row(imp, child).state, "active");
  assert.equal(row(imp, target).state, "outside");
  assert.equal(row(imp, target).count, 1);
});
test("preview, suspended overrides, reactivation and no value loss on round trip", (t) => {
  const {
    repo,
    db,
    child,
    parent,
    target,
    first,
    item,
    read,
    define,
    rule,
    save,
    row,
  } = setup(t);
  const degree = read().directory.units.find((u) => u.symbol === "°");
  const id = define("Angle", "decimal", {
    quantity: degree.quantity,
    multiple: true,
  });
  rule(parent, id, "add", { maximum: 4, minimum: 1 });
  rule(child, id, "override", { maximum: null });
  const insert = (pos) => {
    const occurrence = randomUUID(),
      cell = randomUUID();
    db.prepare(
      "INSERT INTO property_occurrence(id,article_id,property_id,kind,multiple,position) VALUES(?,?,?,'decimal',1,?)",
    ).run(occurrence, first.id, id, pos);
    db.prepare("INSERT INTO property_cell VALUES(?,?,?,1,'decimal')").run(
      cell,
      occurrence,
      id,
    );
    db.prepare(
      "INSERT INTO numeric_value VALUES(?,?,1,'decimal',35,'35',?,1)",
    ).run(cell, id, degree.id);
  };
  for (let i = 0; i < 3; i++) insert(i);
  const inventory = () =>
    db
      .prepare(
        "SELECT * FROM property_occurrence JOIN property_cell ON property_occurrence.id=occurrence_id JOIN numeric_value ON property_cell.id=cell_id ORDER BY position",
      )
      .all();
  const original = inventory();
  assert.equal(row(id).values.maximum, null);
  const local = { property: id, mode: "override", settings: { position: 0 } };
  save({ secondary: [target] }, { [id]: local });
  const a = item();
  assert.equal(row(id, target).state, "outside");
  assert(row(id, target).suspended);
  assert.deepEqual(item(), a);
  const moved = save({ family: target, secondary: [child, target] });
  assert.deepEqual(moved.identification.secondary, [child]);
  assert.equal(moved.code, a.code);
  assert.equal(moved.identification.reference, a.identification.reference);
  assert.equal(moved.lastValidatedAt, first.lastValidatedAt);
  assert.equal(moved.revision, a.revision + 1);
  assert.equal(repo.history(first.id)[0].shared.to, target);
  assert.equal(row(id).state, "outside");
  save({ family: child });
  assert.equal(row(id).state, "active");
  assert.equal(row(id).values.position, 0);
  rule(target, id, "add", { maximum: 2 });
  save({ family: target });
  assert(row(id).issues.includes("maximum"));
  assert.throws(() => save({ review: 2 }), /Technical validation/);
  assert.deepEqual(inventory(), original);
});
test("direct addition survives reclassification, inherited exclusions need reinstatement", (t) => {
  const { parent, child, target, save, rule, define, row } = setup(t);
  const id = define("Direction", "text");
  const direct = { property: id, mode: "add", settings: { position: 2 } };
  save({}, { [id]: direct });
  rule(parent, id, "add", { position: 9 });
  assert.equal(row(id).values.position, 2);
  save({ family: target });
  assert.equal(row(id).state, "active");
  rule(child, id, "exclude");
  save({ family: child });
  assert.equal(row(id).needsDecision, true);
  assert.equal(row(id).state, "excluded");
  save({}, { [id]: { ...direct, reinstate: child } });
  assert.equal(row(id).state, "active");
  assert.equal(row(id).values.position, 2);
  save(
    { family: target },
    { [id]: { property: id, mode: "exclude", settings: {} } },
  );
  save({ family: child });
  assert.equal(row(id).state, "excluded");
});
test("required, not applicable, weakened requirement and atomic stale or invalid changes", (t) => {
  const { rule, target, child, define, save, item, read, row } = setup(t);
  rule(child, imp, "add");
  const id = define("Coverage");
  const token = read().token;
  rule(target, id, "add", { requirement: "required" });
  const before = item();
  assert.throws(
    () => save({ family: target }, {}, token),
    /Stale nomenclature/,
  );
  assert.throws(() =>
    save(
      { family: target },
      {
        [imp]: { property: imp, mode: "exclude", settings: {} },
        [id]: { property: id, mode: "override", settings: { maximum: 3 } },
      },
    ),
  );
  assert.deepEqual(item(), before);
  assert.equal(row().state, "active");
  const moved = save({ family: target });
  assert.equal(moved.identification.review, 1);
  assert.equal(moved.lastValidatedAt, before.lastValidatedAt);
  assert.deepEqual(row(id).issues, ["missing"]);
  assert.throws(() => save({ review: 2 }), /Technical validation/);
  save(
    {},
    {
      [id]: { property: id, mode: "override", settings: { requirement: "na" } },
    },
  );
  assert.equal(row(id).weakened, true);
  assert.deepEqual(row(id).issues, []);
  save({ review: 2 });
  save({ family: child });
  assert.equal(row(id).suspended, true);
});
test("an incompatible local limit sleeps independently and returns on its original branch", (t) => {
  const { rule, parent, child, target, define, save, row } = setup(t);
  const id = define("Outputs", "integer", { multiple: true });
  rule(parent, id, "add", { minimum: 1 });
  rule(target, id, "add", { minimum: 4 });
  save(
    {},
    {
      [id]: {
        property: id,
        mode: "override",
        settings: { maximum: 2, kpi: true },
      },
    },
  );
  save({ family: target });
  assert.equal(row(id).suspendedLimit, "maximum");
  assert.equal(row(id).values.maximum, null);
  assert.equal(row(id).values.kpi, true);
  save({ family: child });
  assert.equal(row(id).values.maximum, 2);
});
test("restricted choices survive a move, block validation and resolve on return", (t) => {
  const {
    rule,
    parent,
    child,
    target,
    first,
    c,
    db,
    service,
    read,
    define,
    save,
    row,
  } = setup(t);
  const add = (category, name, extra) =>
    service
      .manage({
        section: "dictionary",
        catalog: c.id,
        token: read().token,
        entry: { ...emptyDefinition(category), code: name, name, ...extra },
      })
      .directory.dictionary.find((r) => r.code === name).id;
  const list = add("list", "Connectors");
  const id = define("Input", "choice", { list });
  const option = add("option", "XLR", { list, excludedFamilies: [target] });
  rule(parent, id, "add");
  rule(target, id, "add");
  db.prepare(
    "INSERT INTO property_occurrence(id,article_id,property_id,kind,position) VALUES('row',?,?,'choice',0)",
  ).run(first.id, id);
  db.prepare("INSERT INTO property_cell VALUES('cell','row',?,1,'choice')").run(
    id,
  );
  db.prepare("INSERT INTO choice_value VALUES('cell',?,1,'choice',?,?)").run(
    id,
    list,
    option,
  );
  save({ secondary: [target] });
  assert.deepEqual(row(id).issues, []);
  save({ family: target });
  assert.deepEqual(row(id).issues, ["option"]);
  assert.throws(() => save({ review: 2 }), /Technical validation/);
  save({ family: child });
  assert.deepEqual(row(id).issues, []);
  assert.equal(
    db.prepare("SELECT option_id FROM choice_value").get().option_id,
    option,
  );
});
