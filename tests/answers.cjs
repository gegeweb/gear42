const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { SQLite } = require("../dist/desktop/sqlite");
const { Service } = require("../dist/desktop/service");
const { emptyDefinition } = require("../dist/desktop/dictionary");
const {
  makeRow,
  copyRow,
  renderRow,
  defaultPolicy,
} = require("../dist/desktop/answers");
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "gear42-answers-")),
    repo = new SQLite(root),
    service = new Service(repo);
  let c = service.create("A");
  repo.close();
  const fixtureDb = new (require("node:sqlite").DatabaseSync)(
    join(root, c.id, "catalog.sqlite"),
  );
  fixtureDb
    .prepare("UPDATE article SET sku_reason=NULL WHERE id=?")
    .run(c.articles[0].id);
  fixtureDb.close();
  repo.open(c.id);
  c = repo.read();
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const read = () => repo.read(),
    item = () => read().articles.find((a) => a.id === c.articles[0].id);
  function define(name, kind, extra = {}) {
    return service
      .manage({
        section: "dictionary",
        catalog: c.id,
        token: read().token,
        entry: {
          ...emptyDefinition("property"),
          name,
          kind,
          code: name,
          ...extra,
        },
      })
      .directory.dictionary.find((r) => r.code === name);
  }
  function save(answers, extra = {}) {
    const a = item();
    const changes = {};
    for (const r of answers)
      if (!a.answers?.some((o) => o.property === r.property))
        changes[r.property] = {
          property: r.property,
          mode: "add",
          settings: {},
        };
    return service.update(a.id, {
      ...a,
      answers,
      nomenclature: { token: read().token, changes },
      ...extra,
    }).articles[0];
  }
  function connector() {
    const label = define("Label", "text", { translatable: true }),
      qty = define("Qty", "integer");
    const roles = [label, qty].map((p, i) => ({
      id: randomUUID(),
      name: p.name,
      en: p.name,
      property: p.id,
      required: true,
      key: !i,
    }));
    const p = define("Connector", "compound", {
      multiple: true,
      policy: { roles, duplicates: "block" },
    });
    const a = makeRow(p, read().directory);
    a.cells[0].text = "XLR";
    a.cells[0].en = "XLR EN";
    a.cells[1].text = "4";
    const b = copyRow(a);
    b.cells[0].text = "Jack";
    return { a, b, p };
  }
  return { c, repo, service, item, read, define, save, connector };
}
test("compound rows preserve order, zero, false, translations, removal, history and independent duplication", (t) => {
  const { c, repo, service, item, read, define, save, connector } = fixture(t);
  const { a, b } = connector();
  b.cells[1].text = "0";
  const p = define("Active", "boolean"),
    flag = makeRow(p, read().directory);
  flag.cells[0].text = "false";
  save([...item().answers, b, a, flag]);
  const first = item();
  assert.equal(renderRow(read().directory, flag, false), "Non");
  assert.match(renderRow(read().directory, b, true), /XLR EN.*0/);
  repo.close();
  assert.deepEqual(service.open(c.id).articles[0], first);
  const copy = service.articleAction({
    type: "create",
    name: "Copy",
    catalog: c.id,
    family: first.family_id,
    brand: "",
    model: "",
    kind: 0,
    automatic: true,
    code: read().nextReference,
    source: { id: first.id, revision: first.revision, copy: ["technical"] },
  });
  const other = copy.catalog.articles.find((x) => x.id === copy.created);
  assert.equal(other.answers.length, first.answers.length);
  assert(
    !other.answers.some((r) =>
      first.answers.some(
        (x) => x.id === r.id || x.cells[0].id === r.cells[0].id,
      ),
    ),
  );
  save(first.answers.filter((r) => r.id !== b.id));
  assert(repo.history(first.id)[1].after.answers.some((r) => r.id === b.id));
  assert.throws(() =>
    save([
      ...item().answers,
      other.answers.find((r) => r.property === a.property),
    ]),
  );
});
test("duplicate keys block validation and incompatible cells roll back", (t) => {
  const { item, connector, save } = fixture(t);
  const { a, b } = connector();
  b.cells[0].text = "XLR";
  const saved = save([...item().answers, a, b]);
  assert.throws(() =>
    save(saved.answers, {
      identification: { ...saved.identification, review: 2 },
    }),
  );
  const changed = structuredClone(saved.answers);
  changed.find((r) => r.id === a.id).cells[1].text = "1.5";
  assert.throws(() => save(changed));
  assert.deepEqual(item(), saved);
});
test("locked cells prevent removal and replacement, evidence is shared and versioned", (t) => {
  const { item, connector, save, read } = fixture(t);
  const { a, b } = connector();
  const proof = { id: randomUUID(), version: 1, reference: "Manual p. 6" };
  a.cells[0].meta = { locked: true, proofs: [proof] };
  b.meta = { proofs: [proof] };
  const initial = save([...item().answers, a, b]);
  assert.equal(read().directory.evidence.length, 1);
  assert.throws(
    () => save(initial.answers.filter((r) => r.id !== a.id)),
    /Locked/,
  );
  const changed = structuredClone(initial.answers);
  const cell = changed.find((r) => r.id === a.id).cells[0];
  cell.text = "Changed";
  assert.throws(() => save(changed), /Locked/);
  cell.meta.locked = false;
  assert.throws(() => save(changed), /Locked/);
  cell.meta.reason = "Correction";
  cell.meta.proofs = [{ ...proof, reference: "Edition 2", version: 2 }];
  save(changed);
  assert.equal(read().directory.evidence.length, 2);
  assert(
    require("../dist/desktop/provenance").stale(
      b.meta,
      read().directory.evidence,
    ),
  );
  assert.equal(item().revision, initial.revision + 1);
});
const { assess, completion } = require("../dist/desktop/calculations");
test("calculated sums, motivated override, review, automatic result and indirect cycles", (t) => {
  const { read, define, connector, item, save, c, service } = fixture(t);
  const { a, b, p } = connector();
  const formula = {
    op: "sum",
    left: p.id,
    role: a.cells[1].role,
    allowOverride: true,
  };
  const total = define("Total", "integer", {
    policy: { ...defaultPolicy(), formula },
  });
  const twice = define("Double", "integer", {
    policy: {
      ...defaultPolicy(),
      formula: {
        ...formula,
        op: "add",
        left: total.id,
        right: total.id,
        role: "",
      },
    },
  });
  assert.throws(() =>
    service.manage({
      section: "dictionary",
      catalog: c.id,
      confirmed: true,
      token: read().token,
      entry: {
        ...total,
        policy: {
          ...total.policy,
          formula: { ...formula, left: twice.id, role: "" },
        },
      },
    }),
  );
  const changes = Object.fromEntries(
    [p, total, twice].map(({ id }) => [
      id,
      { property: id, mode: "add", settings: { requirement: "required" } },
    ]),
  );
  const data = [...item().answers, a, b];
  save(data, { nomenclature: { token: read().token, changes } });
  const calc = () =>
    assess(read().directory, item(), item().family_id, item().answers);
  const trace = () => calc().traces[total.id];
  assert.equal(trace().automatic.cells[0].text, "8");
  const manual = makeRow(total, read().directory);
  manual.cells[0].text = "10";
  const update = (rows) =>
    save(rows, { nomenclature: { token: read().token, changes: {} } });
  assert.throws(() => update([...data, manual]));
  manual.meta = { overrideReason: "Measured", baseline: trace().baseline };
  update([...data, manual]);
  assert.equal(calc().traces[twice.id].automatic.cells[0].text, "20");
  b.cells[1].text = "5";
  update([...data, manual]);
  assert.equal(trace().automatic.cells[0].text, "9");
  assert(trace().review);
  update(data);
  assert.equal(calc().traces[twice.id].automatic.cells[0].text, "18");
});
test("required evidence prevents validation but permits drafts", (t) => {
  const { read, define, item, save } = fixture(t);
  const p = define("Serial", "text", {
    policy: { ...defaultPolicy(), proof: true, verify: true },
  });
  const a = makeRow(p, read().directory);
  a.cells[0].text = "A";
  save([...item().answers, a], {
    identification: { ...item().identification, review: 0 },
    nomenclature: {
      token: read().token,
      changes: {
        [p.id]: {
          property: p.id,
          mode: "add",
          settings: { requirement: "required" },
        },
      },
    },
  });
  const rows = assess(
    read().directory,
    item(),
    item().family_id,
    item().answers,
  ).rows.filter((r) => r.property.id === p.id);
  assert.equal(completion(rows, "required"), "0/1");
  assert.equal(completion(rows, "expected"), "0/0");
  assert.throws(() =>
    save(item().answers, {
      identification: { ...item().identification, review: 2 },
    }),
  );
});
test("technical filters keep roles together and public references follow UUIDs", (t) => {
  const { read, item, connector, save } = fixture(t),
    { a, b, p } = connector();
  const { technicalMatch } = require("../dist/desktop/technical-search");
  const { publicValues } = require("../dist/desktop/public-values");
  const q = {
    property: p.id,
    criteria: [{ role: a.cells[1].role, text: "8" }],
  };
  save([...item().answers, b, a]);
  const check = () => technicalMatch(read().directory, item(), q);
  assert(!check());
  q.sum = true;
  assert(check());
  q.sum = false;
  q.criteria[0].text = "4";
  q.criteria.push({ role: a.cells[0].role, text: "XLR" });
  assert(check());
  a.cells[1].text = "5";
  save([a, b]);
  assert(!check());
  const fields = () =>
    publicValues(
      read().directory,
      assess(read().directory, item(), item().family_id, item().answers).rows,
      item().answers,
    );
  const id = p.id + "/" + a.id;
  assert.match(fields()[id].en, /XLR EN/);
  save([b, a]);
  assert.match(fields()[id].fr, /XLR/);
  save([b]);
  assert(!fields()[id]);
});
test("selective restoration follows cell identity across moves and refuses stale and locked requests", (t) => {
  const { read, item, service, connector, save } = fixture(t),
    { a, b } = connector();
  save([a, b]);
  const source = item().revision;
  a.cells[0].text = "USB";
  a.cells[1].text = "6";
  save([b, a]);
  const restore = {
    source,
    revision: item().revision,
    fields: ["answers"],
    reason: "Correction",
    targets: [a.cells[1].id],
  };
  const run = () => service.update(item().id, { ...item(), restore });
  run();
  const result = item();
  assert.equal(result.revision, source + 2);
  assert.deepEqual(
    result.answers.map((r) => r.id),
    [b.id, a.id],
  );
  assert.deepEqual(
    result.answers[1].cells.map((c) => c.text),
    ["USB", "4"],
  );
  assert.throws(run);
  assert.deepEqual(item(), result);
  a.cells[1].meta = { locked: true };
  save([b, a]);
  const locked = item();
  restore.revision = locked.revision;
  assert.throws(run);
  assert.deepEqual(item(), locked);
});
test("a revised proof flags just the linked peer and leaves original evidence intact", (t) => {
  const { c, service, item, save, read, repo } = fixture(t);
  const first = item(),
    answers = first.answers;
  const proof = { id: randomUUID(), version: 1, reference: "Manual one" };
  answers[0].cells[0].meta = { proofs: [proof] };
  save(answers);
  const a = item();
  const { created } = service.articleAction({
    type: "create",
    name: "Shared proof",
    catalog: c.id,
    family: a.family_id,
    brand: "",
    model: "",
    kind: 0,
    automatic: true,
    code: read().nextReference,
    source: { id: a.id, revision: a.revision, copy: ["technical"] },
  });
  const peer = () => read().articles.find((r) => r.id === created);
  const rev = peer().revision;
  answers[0].cells[0].meta.proofs = [
    { ...proof, version: 2, reference: "Manual two" },
  ];
  save(answers);
  assert.equal(peer().revision, rev + 1);
  assert.deepEqual(peer().answers[0].cells[0].meta.proofs, [proof]);
  assert.equal(repo.history(created)[0].batch, repo.history(first.id)[0].batch);
  assert(
    assess(
      read().directory,
      peer(),
      peer().family_id,
      peer().answers,
    ).rows.some((r) => r.issues.includes("review")),
  );
});
test("formula restrictions reject logarithmic addition and select a stable occurrence", (t) => {
  const { read, define, item, save, connector } = fixture(t);
  const spl = read().directory.dictionary.find((p) => p.code === "max_spl");
  assert.throws(
    () =>
      define("Bad", "decimal", {
        quantity: spl.quantity,
        policy: {
          ...defaultPolicy(),
          formula: { op: "sum", left: spl.id, allowOverride: false },
        },
      }),
    /Incompatible formula/,
  );
  const { a, b, p } = connector();
  const single = define("Single", "integer", {
    policy: {
      ...defaultPolicy(),
      formula: {
        op: "select",
        left: p.id,
        role: a.cells[1].role,
        occurrence: a.id,
        allowOverride: false,
      },
    },
  });
  b.cells[1].text = "9";
  const changes = Object.fromEntries(
    [p, single].map(({ id }) => [
      id,
      { property: id, mode: "add", settings: {} },
    ]),
  );
  save([b, a], { nomenclature: { token: read().token, changes } });
  const trace = () =>
    assess(read().directory, item(), item().family_id, item().answers).traces[
      single.id
    ];
  assert.equal(trace().automatic.cells[0].text, "4");
  save([b]);
  assert.equal(trace().error, "missing");
});
test("lowered maximum preserves both rows but prevents incompatible restoration", (t) => {
  const { item, connector, save, read, service } = fixture(t),
    { a, b, p } = connector();
  save([a, b]);
  const source = item().revision;
  save([a, b], {
    nomenclature: {
      token: read().token,
      changes: {
        [p.id]: { property: p.id, mode: "add", settings: { maximum: 1 } },
      },
    },
  });
  assert.equal(item().answers.length, 2);
  save([a]);
  const before = item();
  assert.throws(
    () =>
      service.update(before.id, {
        ...before,
        restore: {
          revision: before.revision,
          fields: ["answers"],
          source,
          targets: [b.id],
          reason: "Bring back",
        },
      }),
    /Too many occurrences/,
  );
  assert.deepEqual(item(), before);
});
test("normalized technical search uses the requested margin without changing the value", (t) => {
  const { item, read } = fixture(t);
  const { technicalMatch } = require("../dist/desktop/technical-search");
  const dir = read().directory;
  const unit = dir.units.find((u) => u.symbol === "kΩ").id;
  const q = {
    property: require("../dist/desktop/presentation").fieldIds.impedance,
    sum: false,
    criteria: [{ text: "0.009", unit, role: "" }],
  };
  assert(!technicalMatch(dir, item(), q));
  q.criteria[0].margin = "0.001";
  assert(technicalMatch(dir, item(), q));
  assert.equal(item().impedance, 8);
});
const input = (id) => ({ op: "input", id });
const constant = (text, unit) => ({ op: "constant", text, unit });
const operation = (op, ...args) => ({ op, args });
const formula = (expression, variants = {}) => ({
  ...defaultPolicy(),
  formula: {
    op: "expression",
    expression,
    variants,
    left: "",
    allowOverride: false,
  },
});
test("row calculations feed totals, bilingual product sheets and combined filters after restart", (t) => {
  const { item, read, define, save, repo, service, c } = fixture(t);
  const qty = define("Channels", "integer");
  const roles = ["Groups", "Outputs", "Total"].map((name, i) => ({
    name,
    en: name,
    id: randomUUID(),
    required: true,
    key: false,
    property: qty.id,
  }));
  roles[2].expression = operation(
    "multiply",
    input(roles[0].id),
    input(roles[1].id),
  );
  const panel = define("Panel", "compound", {
    multiple: true,
    policy: { ...defaultPolicy(), roles },
  });
  const total = define("Capacity", "integer", {
    policy: {
      ...defaultPolicy(),
      formula: {
        op: "sum",
        left: panel.id,
        role: roles[2].id,
        allowOverride: false,
      },
    },
  });
  const row = makeRow(panel, read().directory);
  row.cells[0].text = "2";
  row.cells[1].text = "4";
  const other = copyRow(row);
  other.cells[0].text = "3";
  const changes = Object.fromEntries(
    [panel, total].map(({ id }) => [
      id,
      {
        property: id,
        mode: "add",
        settings: { requirement: "required", kpi: true },
      },
    ]),
  );
  save([row, other], { nomenclature: { token: read().token, changes } });
  repo.close();
  service.open(c.id);
  const a = item(),
    dir = read().directory;
  const result = assess(dir, a, a.family_id, a.answers);
  assert.equal(result.traces[total.id].automatic.cells[0].text, "20");
  assert.equal(result.retained[0].cells[2].text, "8");
  assert.equal(a.answers[0].cells[2].text, "");
  const values = require("../dist/desktop/public-values").publicValues(
    dir,
    result.rows,
    result.retained,
  );
  assert.equal(values[panel.id + "/sum." + roles[2].id].fr, "20");
  assert.equal(values[panel.id + "/mean." + roles[2].id].en, "10");
  assert.equal(values[panel.id + "/count"].fr, "2");
  assert.deepEqual(
    repo.history(a.id)[0].traces[total.id].references.map((r) => r.revision),
    [a.revision, a.revision],
  );
  assert.match(values[panel.id + "/all"].en, /Total · 8.*Total · 12/);
  const { filterItems, emptyFilters } = require("../dist/desktop/search");
  const technical = [
    { property: panel.id, criteria: [{ role: roles[2].id, text: "12" }] },
    { property: total.id, criteria: [{ role: "", text: "20" }] },
  ];
  const hits = () =>
    filterItems(read(), { ...emptyFilters, technical }, new Set([""]), false);
  assert.equal(hits().length, 1);
  technical[1].criteria[0].text = "19";
  assert.equal(hits().length, 0);
  row.cells[2].text = "99";
  assert.throws(() => save([row, other]), /read-only/);
});
test("family expression uses converted constants, ignores an unused branch and detects hidden cycles", (t) => {
  const { item, read, define, save, service, c } = fixture(t);
  const dir = read().directory,
    ohm = dir.units.find((u) => u.symbol === "Ω"),
    k = dir.units.find((u) => u.symbol === "kΩ");
  const id = require("../dist/desktop/presentation").fieldIds.impedance;
  const expr = operation(
    "when",
    operation("greater", input(id), constant("0", ohm.id)),
    operation("add", input(id), constant("0.001", k.id)),
    operation("divide", input(id), constant("0")),
  );
  const parent =
    dir.family.find((p) => p.id === item().family_id).parent ||
    item().family_id;
  const result = define("Adjusted", "decimal", {
    quantity: ohm.quantity,
    policy: formula(input(id), { [parent]: expr }),
  });
  save(item().answers, {
    nomenclature: {
      token: read().token,
      changes: {
        [result.id]: { property: result.id, mode: "add", settings: {} },
      },
    },
  });
  const a = item(),
    trace = assess(read().directory, a, a.family_id, a.answers).traces[
      result.id
    ];
  assert.equal(trace.automatic.cells[0].text, "9");
  const cyclic = structuredClone(expr);
  cyclic.args[2] = input(result.id);
  assert.throws(
    () =>
      service.manage({
        section: "dictionary",
        catalog: c.id,
        confirmed: true,
        token: read().token,
        entry: { ...result, policy: formula(input(id), { [parent]: cyclic }) },
      }),
    /Circular/,
  );
  assert.throws(
    () => define("BadUnit", "decimal", { policy: formula(input(id)) }),
    /Incompatible/,
  );
});
test("protected calculated cell blocks input changes and shared edits atomically", (t) => {
  const { item, read, define, save, service, c } = fixture(t);
  const qty = define("Nb", "integer");
  const roles = ["Sockets", "Pins"].map((name) => ({
    name,
    en: name,
    id: randomUUID(),
    required: true,
    key: false,
    property: qty.id,
  }));
  roles[1].expression = operation(
    "multiply",
    input(roles[0].id),
    constant("3"),
  );
  const p = define("ConnectorBank", "compound", {
    multiple: true,
    policy: { ...defaultPolicy(), roles },
  });
  const r = makeRow(p, read().directory);
  r.cells[0].text = "2";
  r.cells[1].meta = { locked: true };
  save([r]);
  const before = item();
  r.cells[0].text = "3";
  assert.throws(() => save([r]), /Locked calculation/);
  const changed = structuredClone(p);
  changed.policy.roles[1].expression.args[1] = constant("4");
  assert.throws(
    () =>
      service.manage({
        section: "dictionary",
        catalog: c.id,
        token: read().token,
        confirmed: true,
        entry: changed,
      }),
    /Locked calculation/,
  );
  assert.deepEqual(item(), before);
  assert.equal(
    read().directory.dictionary.find((d) => d.id === p.id).policy.roles[1]
      .version,
    1,
  );
});
test("conditional formulas preserve false and zero, round explicitly and handle missing inputs", (t) => {
  const { read, define, item, save } = fixture(t);
  const p = define("Power", "decimal");
  const safe = operation(
    "when",
    operation("present", input(p.id)),
    {
      op: "round",
      digits: 1,
      args: [operation("divide", input(p.id), constant("-2"))],
    },
    constant("0"),
  );
  const v = define("Result", "decimal", { policy: formula(safe) });
  const b = define("Positive", "boolean", {
    policy: formula(
      operation(
        "and",
        operation("greater", input(v.id), constant("0")),
        operation("not", operation("equal", input(v.id), constant("1"))),
      ),
    ),
  });
  const changes = Object.fromEntries(
    [p, v, b].map(({ id }) => [
      id,
      { property: id, mode: "add", settings: {} },
    ]),
  );
  save([], { nomenclature: { token: read().token, changes } });
  const values = () => {
    const a = item(),
      { traces } = assess(read().directory, a, a.family_id, a.answers ?? []);
    return [v, b].map((d) => traces[d.id].automatic.cells[0].text);
  };
  assert.deepEqual(values(), ["0", "false"]);
  const row = makeRow(p, read().directory);
  row.cells[0].text = "-3,55";
  save([row], { nomenclature: { token: read().token, changes: {} } });
  assert.deepEqual(values(), ["1.8", "true"]);
});
test("draft cell selection preserves a concurrent edit on the same row", (t) => {
  const { item, connector } = fixture(t),
    { a } = connector();
  const draft = { ...item(), answers: [a] },
    live = structuredClone(draft);
  live.answers[0].cells[0].text = "DIN";
  a.cells[1].text = "10";
  const { selectedAnswers } = require("../dist/desktop/history");
  assert.deepEqual(
    selectedAnswers(live, draft, [a.cells[1].id])[0].cells.map((c) => c.text),
    ["DIN", "10"],
  );
  assert.equal(live.answers[0].cells[1].text, "4");
});
test("an absent condition skips its broken child and a removed occurrence signals its UUID", () => {
  const { runsHTML } = require("../dist/ui/document");
  const propertyId = randomUUID(),
    selection = randomUUID();
  const preview = {
    values: {
      technical: {
        [propertyId]: { fr: "", en: "", label: "Étiquette", english: "Label" },
      },
    },
    missing: [],
  };
  const child = { type: "property", propertyId, selection };
  const group = { type: "ifPresent", propertyId, content: [child] };
  assert.equal(runsHTML([group], "fr", preview), "");
  assert.deepEqual(preview.missing, []);
  preview.values.technical[propertyId].fr = "Oui";
  assert.match(runsHTML([group], "fr", preview), new RegExp(selection));
  assert.deepEqual(preview.missing, [propertyId + "/" + selection]);
});
test("internal sheet and supplier suggestion share saved data, preserve locks and omit private text", (t) => {
  const { item, read, save } = fixture(t);
  const { suggestions } = require("../dist/desktop/excerpt");
  const {
    internalSheet,
    sheetHTML,
  } = require("../dist/desktop/internal-sheet");
  const c = read(),
    a = item(),
    rows = assess(c.directory, a, a.family_id, a.answers).rows;
  const job = { token: c.token, revision: a.revision, lang: "fr" };
  const propose = (text) =>
    suggestions(c.directory, rows, a.answers, text, false);
  assert.equal(propose("SPL maximal : 127 kg").length, 0);
  assert(propose("SPL maximal : 129 dB SPL")[0].same);
  const proposal = propose("SPL maximal : 127 dB SPL")[0];
  assert.equal(proposal.previous.replace(/\s/g, " "), "129 dB SPL");
  assert.equal(a.answers[0].cells[0].text, "129");
  a.answers[0].cells[0].meta = { locked: true };
  assert(propose("SPL maximal : 127 dB SPL")[0].locked);
  proposal.next.cells[0].meta = { conflict: "PRIVATE" };
  save([proposal.next]);
  assert.throws(() => internalSheet(read(), a.id, job), /Stale/);
  const latest = read(),
    article = latest.articles.find((x) => x.id === a.id);
  article.name = "<script>test</script>";
  const sheet = internalSheet(latest, a.id, {
    ...job,
    token: latest.token,
    revision: article.revision,
  });
  const doc = sheetHTML(sheet);
  assert.match(doc, /127\s+dB SPL/);
  assert.match(doc, /BROUILLON/);
  assert.match(doc, /12 kg/);
  assert.match(doc, /Poids net/);
  assert(!doc.includes("PRIVATE") && !doc.includes("<script>"));
  assert(sheet.specs.some((r) => r.id === proposal.next.id));
});
test("Supplier measurements preserve units, identity, conflicts and locks", (t) => {
  const { item, read } = fixture(t),
    a = item(),
    c = read();
  const { suggestions, localLines } = require("../dist/desktop/excerpt");
  const rows = assess(c.directory, a, a.family_id, a.answers).rows;
  const parse = (text) =>
    suggestions(
      c.directory,
      rows,
      a.answers,
      text,
      false,
      { value: "8", meta: { locked: true } },
      a.identification,
    );
  const [imp] = parse("Impédance : 0,008 kΩ");
  assert(imp.same && imp.locked);
  assert.equal(imp.value, "8 Ω");
  assert.equal(imp.next.cells[0].text, "0,008");
  assert.deepEqual(
    parse(
      "X8i;SPL maximal;126;dB SPL\nX8;SPL maximal;126;dB SPL\nSPL maximal: 129 dB SPL",
    ).map((p) => p.value),
    ["126 dB SPL", "129 dB SPL"],
  );
  for (const line of [
    "Modèle : X8i\nSPL maximal: 126 dB SPL",
    "SPL maximal (mode 1): 126 dB SPL",
    "SPL maximal: 125 kg",
    "Impédance: —",
    "Connecteur 1: 2",
  ])
    assert.deepEqual(parse(line), []);
  assert.deepEqual(localLines(c, a.id, a.identification), []);
  assert(
    localLines(c, "other", a.identification).some((e) =>
      e.line.includes("129"),
    ),
  );
  assert.deepEqual(
    localLines(c, "other", { ...a.identification, sku: "x" }),
    [],
  );
});
test("Deferred decisions survive reopening, accepted evidence needs human review", (t) => {
  const { item, read, save, repo, c } = fixture(t),
    a = item();
  const { suggestions, pendingMeta } = require("../dist/desktop/excerpt");
  const line = "SPL maximal : 126 dB SPL";
  const [p] = suggestions(
    c.directory,
    assess(c.directory, a, a.family_id, a.answers).rows,
    a.answers,
    line,
    false,
  );
  const d = {
    source: "Source",
    line,
    position: "p. 2 · L3",
    method: "pdf",
    date: new Date().toISOString(),
    id: randomUUID(),
    property: p.next.property,
    name: p.name,
    previous: p.previous,
    value: p.value,
    confidence: 2,
    action: "defer",
    reason: "",
  };
  save(a.answers, { enrichment: [d] });
  repo.close();
  repo.open(c.id);
  assert.deepEqual(repo.history(a.id)[0].enrichment, [d]);
  assert.equal(item().revision, 2);
  assert.equal(item().identification.review, 2);
  d.action = "accept";
  assert.throws(() => save([p.next], { enrichment: [d] }), /review/);
  const cell = p.next.cells[0];
  cell.meta = pendingMeta(cell.meta, d);
  const after = save([p.next], { enrichment: [d] });
  assert.equal(after.identification.review, 1);
  assert.equal(after.answers[0].cells[0].meta.verification, "pending");
  assert.match(after.answers[0].cells[0].meta.proofs[0].reference, /p. 2 · L3/);
  assert.equal(repo.history(a.id)[1].enrichment[0].action, "defer");
});
test("Public reports gate revision, rights, validation, proof and only printed translations", (t) => {
  const { read } = fixture(t),
    c = read(),
    a = c.articles[0];
  const {
    internalSheet,
    publishable,
    sheetHTML,
  } = require("../dist/desktop/internal-sheet");
  const pub = {
    layout: "detail",
    mode: "standard",
    confirmed: false,
    imageId: "",
  };
  const request = {
    token: c.token,
    revision: a.revision,
    lang: "en",
    publication: pub,
  };
  const build = () => internalSheet(c, a.id, request),
    ok = () => publishable(build(), pub);
  assert(!ok());
  pub.confirmed = true;
  assert(ok());
  pub.mode = "strict";
  assert(!ok());
  a.identification.translation = "X8";
  assert(ok());
  a.presentation.detail.sourceRevision = -1;
  a.presentation.detail.en.blocks = [
    { type: "paragraph", content: [{ type: "text", text: "OUTDATED" }] },
  ];
  assert(!ok());
  assert(!sheetHTML(build()).includes("OUTDATED"));
  pub.layout = "summary";
  assert(ok());
  pub.layout = "detail";
  request.lang = "fr";
  assert(ok());
  a.identification.archived = true;
  assert(!ok());
  a.identification.archived = false;
  for (const review of [0, 1]) {
    a.identification.review = review;
    assert(!ok());
  }
  a.identification.review = 2;
  a.impedanceMeta = { verification: "pending" };
  assert(!ok());
  a.impedanceMeta.verification = "verified";
  a.answers[0].cells[0].meta = {
    verification: "pending",
    proofs: [{ reference: "PRIVATE" }],
  };
  assert(!ok());
  a.answers[0].cells[0].meta.verification = "verified";
  a.image = {
    id: "pic",
    rights: "denied",
    source: "/Users/PRIVATE",
    credit: "PRIVATE",
  };
  c.thumbnails = { pic: "data:image/jpeg;base64,QQ==" };
  a.presentation.note = { blocks: [{ content: [{ text: "PRIVATE" }] }] };
  assert(ok());
  assert.doesNotMatch(
    sheetHTML(build()),
    /PRIVATE|<img|Brouillon|USAGE INTERNE/,
  );
  request.illustration = "required";
  assert(!ok());
  a.image.rights = "allowed";
  assert(ok());
  assert.match(sheetHTML(build()), /<img/);
  c.thumbnails = {};
  assert(!ok());
  request.revision++;
  assert.throws(build, /Stale/);
});
test("Public dynamic fields preserve zero and false and skip missing optional content", (t) => {
  const { define, read, item, save } = fixture(t);
  const flag = define("Active", "boolean"),
    row = makeRow(flag, read().directory);
  row.cells[0].text = "false";
  save([...item().answers, row]);
  const c = read(),
    a = c.articles[0];
  a.identification.review = 2;
  a.net_kg = 0;
  a.impedance = null;
  const { fieldIds } = require("../dist/desktop/presentation");
  const {
    internalSheet,
    publishable,
    sheetHTML,
  } = require("../dist/desktop/internal-sheet");
  const pub = {
    layout: "detail",
    mode: "standard",
    imageId: "",
    confirmed: false,
  };
  const render = () =>
    internalSheet(c, a.id, {
      revision: a.revision,
      token: c.token,
      publication: pub,
      lang: "fr",
    });
  const content = [
    { type: "property", propertyId: flag.id },
    { type: "property", propertyId: fieldIds.net_kg },
    {
      type: "ifPresent",
      propertyId: fieldIds.impedance,
      content: [{ type: "text", text: "OMIT" }],
    },
  ];
  a.presentation.detail.fr.blocks = [{ type: "paragraph", content }];
  assert.match(render().detail, /Non0 kg/);
  assert(!sheetHTML(render()).includes("OMIT"));
  assert(!render().blockers.some((b) => b.tab === "description"));
  content.push({ type: "property", propertyId: fieldIds.impedance });
  assert(render().blockers.some((b) => b.tab === "description"));
  assert(!publishable(render(), pub));
  pub.layout = "summary";
  assert(!render().blockers.some((b) => b.tab === "description"));
});
