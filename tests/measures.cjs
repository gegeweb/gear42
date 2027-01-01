const test = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { SQLite } = require("../dist/desktop/sqlite");
const { Service } = require("../dist/desktop/service");
const { emptyDefinition } = require("../dist/desktop/dictionary");
const {
  decimal,
  formatNumber,
  convert,
  matches,
  evaluate,
  formatMeasure,
  formatLogisticsNumber,
  count,
} = require("../dist/desktop/measures");
test("transport volumes are displayed to three locale-aware decimals without mutating calculation values", () => {
  const precise = 0.054456678;
  assert.equal(formatLogisticsNumber(precise, "m³", "fr"), "0,054 m³");
  assert.equal(formatLogisticsNumber(precise, "m³", "en"), "0.054 m³");
  assert.equal(formatLogisticsNumber(0.0004, "m³", "fr"), "<0,001 m³");
  assert.equal(formatLogisticsNumber(0.0004, "m³", "en"), "<0.001 m³");
  assert.equal(precise, 0.054456678);
});
function setup(t) {
  const root = mkdtempSync(join(tmpdir(), "gear42-measures-"));
  const repo = new SQLite(root),
    service = new Service(repo),
    c = service.create("Measures");
  const db = new DatabaseSync(join(root, c.id, "catalog.sqlite"));
  t.after(() => {
    db.close();
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const unit = (symbol) => c.directory.units.find((u) => u.symbol === symbol);
  const save = (edit) =>
    service.manage({ ...edit, token: repo.read().token, catalog: c.id });
  return { repo, service, c, db, unit, save };
}
test("exact decimal input, localized rounding and tiny values", () => {
  assert.deepEqual(decimal("12 000,00"), decimal("12000"));
  for (const bad of ["", "2,1.3", "1 2", "12 34", "-", "0x20", "NaN", "1e999"])
    assert.throws(() => decimal(bad));
  assert.equal(formatNumber(decimal("-0.005"), "fr", 2), "-0,01");
  assert.equal(formatNumber(decimal("-0"), "en"), "0");
  assert.equal(
    formatNumber(decimal("0.00000000001"), "en", 2),
    "0.00000000001",
  );
  assert.throws(() =>
    evaluate({ op: "=", unit: count, text: "1.1" }, { integer: true }),
  );
  assert.throws(() =>
    evaluate(
      { op: "=", unit: count, text: "1.00000000000000000001" },
      { max: "1" },
    ),
  );
});
test("length, temperature, angle and incompatible quantities", (t) => {
  const { unit: u } = setup(t);
  const check = (v, a, b, expected, delta = false) =>
    assert.deepEqual(convert(v, u(a), u(b), delta), decimal(expected));
  check("34", "in", "mm", "863.6");
  check("863,6", "mm", "in", "34");
  check("32", "°F", "°C", "0");
  check("-40", "°F", "°C", "-40");
  check("18", "°F", "°C", "10", true);
  check("180", "°", "rad", "3.141592653589793238462643383279503");
  check("230,4", "L", "m³", "0.2304");
  check("48", "kHz", "Hz", "48000");
  for (const [a, b] of [
    ["W", "VA"],
    ["lm", "lx"],
    ["kg", "mm"],
  ])
    assert.throws(() => convert("1", u(a), u(b)));
});
test("mixed ranges compare before rounding, respecting open bounds", (t) => {
  const { unit: u } = setup(t);
  const range = (text, end, options = {}) =>
    evaluate({
      op: "range",
      text,
      unit: u("Hz"),
      end: { text: end, unit: u("kHz") },
      ...options,
    });
  const band = range("60", "20");
  assert(matches(band, range("100", "18"), "covers"));
  assert(!matches(band, range("40", "18"), "covers"));
  assert(!matches(band, range("20000", "21", { openLow: true }), "overlap"));
  assert(matches(band, range("20000", "21"), "overlap"));
  assert.throws(() => range("60000", "0.02"));
  assert.throws(() => range("60", "0.06", { openHigh: true }));
  assert.throws(() => range("60", ""));
  assert.throws(() =>
    evaluate(
      {
        op: "range",
        text: "2",
        unit: count,
        end: { text: "3", unit: count },
        openLow: true,
        openHigh: true,
      },
      { integer: true },
    ),
  );
  const point = (op) => evaluate({ text: "1", unit: count, op });
  for (const op of ["<", ">", "≤", "≥"])
    assert.equal(
      matches(point(op), point("="), "covers"),
      ["≤", "≥"].includes(op),
    );
  assert.equal(matches(point("≈"), point("="), "covers"), null);
  assert.equal(matches(null, point("="), "overlap"), false);
});
test("absolute and relative tolerances retain qualifiers and original text", (t) => {
  const { unit: u } = setup(t);
  for (const [v, symbol, relative, minus, plus, low, high] of [
    ["500", "mm", false, "2", undefined, "498", "502"],
    ["500", "mm", false, "1", "3", "499", "503"],
    ["230", "V", true, "10", undefined, "207", "253"],
    ["230", "V", true, "10", "5", "207", "241.5"],
    ["-20", "V", true, "10", undefined, "-22", "-18"],
    ["0", "mm", false, "0", undefined, "0", "0"],
  ]) {
    const m = evaluate({
      op: "tolerance",
      text: v,
      unit: u(symbol),
      relative,
      minus,
      plus,
    });
    assert.deepEqual(m.low, decimal(low));
    assert.deepEqual(m.high, decimal(high));
  }
  const m = {
    op: "tolerance",
    text: "20,00",
    unit: u("°C"),
    relative: false,
    minus: "2",
  };
  assert.equal(formatMeasure(evaluate(m), u("°F"), "en"), "68 °F ± 3.6 °F");
  assert.equal(m.text, "20,00");
  for (const changes of [
    { relative: true },
    { minus: "" },
    { minus: "-1" },
    { unit: u("dB SPL"), relative: true },
    { unit: u("V"), relative: true, text: "0" },
  ])
    assert.throws(() => evaluate({ ...m, ...changes }));
  assert.throws(() => evaluate(m, { max: "21.99" }));
});
test("catalog-specific units, protected factors and six versioned forms", (t) => {
  const { unit: u, save, db, c, repo, service } = setup(t);
  const edit = {
    section: "unit",
    quantity: u("mm").quantity,
    name: "",
    en: "",
    symbol: "dm",
    factor: "100",
    offset: "0",
  };
  for (const factor of ["0", "-1", "1/0"])
    assert.throws(() => save({ ...edit, factor }));
  assert.throws(() => save({ ...edit, symbol: "in" }));
  assert.throws(() => db.exec("UPDATE unit_scale SET factor='3'"), /Immutable/);
  assert.throws(
    () =>
      db.exec(
        "INSERT INTO unit_conversion SELECT unit_id,2,2,0 FROM unit_scale",
      ),
    /Protected/,
  );
  save(edit);
  save({
    ...edit,
    quantity: "",
    name: "Débit",
    en: "Flow",
    symbol: "L/s",
    factor: "1",
  });
  for (const form of [
    "single",
    "approx",
    "strict",
    "inclusive",
    "range",
    "tolerance",
  ]) {
    const entry = {
      ...emptyDefinition("property"),
      kind: "decimal",
      name: form,
      code: form,
      form,
      quantity: edit.quantity,
      min: "0",
      max: "999.9",
      digits: 2,
    };
    const result = save({
      section: "dictionary",
      entry,
    }).directory.dictionary.find((r) => r.code === form);
    assert.equal(result.form, form);
    assert.equal(result.quantity, edit.quantity);
    assert.equal(result.digits, 2);
    assert.throws(() =>
      save({
        section: "dictionary",
        entry: { ...entry, name: form + "2", code: form + "2", max: "-1" },
      }),
    );
  }
  assert(
    !service.create("Other").directory.units.some((u) => u.symbol === "dm"),
  );
  repo.close();
  assert(service.open(c.id).directory.units.some((u) => u.symbol === "dm"));
});
test("impedance keeps source across reopen, correction, rollback and restoration", (t) => {
  const { unit: u, repo, service, c, db } = setup(t);
  const first = c.articles[0];
  function update(a, impedance, text, symbol) {
    return service.update(a.id, {
      ...a,
      impedance,
      impedanceInput: { text, unitId: u(symbol).id },
    }).articles[0];
  }
  const changed = update(first, 12, "0,01200", "kΩ");
  assert.equal(changed.identification.review, 1);
  assert.equal(changed.impedanceInput.text, "0,01200");
  repo.close();
  assert.deepEqual(service.open(c.id).articles[0], changed);
  assert.throws(() => update(changed, 2, "2", "mm"));
  assert.throws(() => update(changed, 2, "3", "Ω"));
  assert.equal(repo.history(changed.id).length, 2);
  const corrected = update(changed, 0.012, "0,01200", "Ω");
  const restored = service.update(first.id, {
    ...corrected,
    restore: { revision: 3, source: 2, fields: ["impedance"], reason: "Test" },
  }).articles[0];
  assert.deepEqual(restored.impedanceInput, changed.impedanceInput);
  assert.equal(restored.impedance, 12);
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});
