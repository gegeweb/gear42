const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { parseCsv, writeCsv } = require("../dist/desktop/catalog-csv");
const { SQLite } = require("../dist/desktop/sqlite");
const { Service } = require("../dist/desktop/service");
const { emptyDefinition } = require("../dist/desktop/dictionary");

const values = {
  headers: ["code", "name", "description", "sku"],
  rows: [
    ["000001", "Enceinte, X8", 'Deux lignes\navec "guillemets"', "0012"],
    ["000002", "Bass 42", "", "SKU-42"],
  ],
};
assert.deepEqual(parseCsv(writeCsv(values)), values);
assert.deepEqual(parseCsv("\uFEFFcode;name\r\n000001;X8\r\n"), {
  headers: ["code", "name"],
  rows: [["000001", "X8"]],
});
assert.throws(() => parseCsv("code,code\na,b\n"), /header/);
assert.throws(() => parseCsv('code,name\n1,"broken\n'), /quote/);
assert.throws(() => parseCsv('code,name\n1,"quoted"tail\n'), /after CSV quote/);
assert.throws(() => parseCsv("code,name\n1\n"), /width/);

const root = mkdtempSync(join(tmpdir(), "gear42-csv-"));
const repo = new SQLite(root);
const service = new Service(repo);
try {
  const catalog = service.create("CSV fictif");
  const exported = service.exportCsv();
  assert.match(exported.content, /^code,name,family_id,brand_id,kind/);
  const exportedHeaders = parseCsv(exported.content).headers;
  assert.ok(exportedHeaders.includes("net_kg"));
  assert.ok(exportedHeaders.includes("impedance_ohm"));
  assert.ok(
    !exportedHeaders.includes(
      "property:" + require("../dist/desktop/presentation").fieldIds.net_kg,
    ),
  );
  assert.equal(parseCsv(exported.content).rows[0][0], "'DEMO-001");
  assert.ok(exported.warnings.length);
  const template = parseCsv(service.templateCsv());
  assert.equal(template.rows[0][0], "'EXAMPLE-DO-NOT-IMPORT");

  const formulaSource = writeCsv({
    headers: ["code", "name"],
    rows: [["DEMO-001", '=HYPERLINK("https://invalid")']],
  });
  const formulaPlan = service.previewCsv(formulaSource);
  assert.equal(formulaPlan.rows[0].action, "update");
  service.importCsv(formulaPlan);
  const formulaExport = parseCsv(service.exportCsv().content);
  const formulaRow = formulaExport.rows.find((row) => row[0] === "'DEMO-001");
  assert.equal(formulaRow[1], '\'=HYPERLINK("https://invalid")');
  assert.equal(
    service
      .previewCsv(service.exportCsv().content)
      .rows.find((row) => row.code === "DEMO-001").action,
    "unchanged",
  );

  const family = catalog.articles[0].identification.family;
  const source = writeCsv({
    headers: ["code", "name", "family_id", "kind", "net_kg", "sku"],
    rows: [
      ["DEMO-001", "X8 CSV", "", "", "0", ""],
      ["CSV-NEW-001", "Article CSV fictif", family, "0", "0,75", ""],
    ],
  });
  const plan = service.previewCsv(source);
  assert.deepEqual(
    plan.rows.map((r) => r.action),
    ["update", "create"],
  );
  const result = service.importCsv(plan);
  assert.equal(result.created, 1);
  assert.equal(result.updated, 1);
  assert.equal(result.skipped, 0);
  const imported = result.catalog.articles.find((a) => a.code === "DEMO-001");
  assert.equal(imported.name, "X8 CSV");
  assert.equal(imported.net_kg, 0);
  assert.equal(
    imported.identification.sku,
    catalog.articles[0].identification.sku,
  );
  assert.ok(result.catalog.articles.some((a) => a.code === "CSV-NEW-001"));
  const createdItem = result.catalog.articles.find(
    (a) => a.code === "CSV-NEW-001",
  );
  assert.equal(createdItem.net_kg, 0.75);
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(join(root, catalog.id, "catalog.sqlite"), {
    readOnly: true,
  });
  try {
    const logged = db
      .prepare(
        "SELECT changes FROM article_revision WHERE article_id=? ORDER BY revision DESC LIMIT 1",
      )
      .get(imported.id);
    assert.equal(JSON.parse(logged.changes).csvBatchId, result.batch);
    const createdLog = db
      .prepare(
        "SELECT changes FROM article_revision WHERE article_id=? ORDER BY revision DESC LIMIT 1",
      )
      .get(createdItem.id);
    assert.equal(JSON.parse(createdLog.changes).csvBatchId, result.batch);
  } finally {
    db.close();
  }

  let withProperty = service.open(catalog.id);
  const unit = withProperty.directory.units.find((u) => u.reference);
  assert.ok(unit);
  withProperty = service.manage({
    section: "dictionary",
    catalog: catalog.id,
    token: withProperty.token,
    entry: {
      ...emptyDefinition("property"),
      name: "CSV mesure",
      en: "CSV measure",
      code: "csv-measure",
      kind: "decimal",
      quantity: unit.quantity,
      form: "single",
    },
  });
  const property = withProperty.directory.dictionary.find(
    (p) => p.code === "csv-measure",
  );
  const bassForProperty = withProperty.articles.find(
    (a) => a.code === "DEMO-002",
  );
  service.update(bassForProperty.id, {
    ...bassForProperty,
    nomenclature: {
      token: withProperty.token,
      changes: {
        [property.id]: { property: property.id, mode: "add", settings: {} },
      },
    },
  });
  const measureImport = service.previewCsv(
    writeCsv({
      headers: ["code", "property:" + property.id, "unit:" + property.id],
      rows: [["DEMO-002", "0,75", unit.id]],
    }),
  );
  assert.equal(measureImport.rows[0].action, "update");
  const measured = service
    .importCsv(measureImport)
    .catalog.articles.find((a) => a.code === "DEMO-002");
  const importedAnswer = measured.answers.find(
    (a) => a.property === property.id,
  );
  assert.equal(importedAnswer.cells[0].text, "0.75");
  assert.equal(importedAnswer.cells[0].unit, unit.id);
  assert.equal(importedAnswer.cells[0].meta.verification, "pending");
  const roundTrip = parseCsv(service.exportCsv().content);
  assert.equal(
    roundTrip.rows.find((row) => row[0] === "'DEMO-002")[
      roundTrip.headers.indexOf("property:" + property.id)
    ],
    "0.75",
  );
  withProperty = service.open(catalog.id);
  withProperty = service.manage({
    section: "dictionary",
    catalog: catalog.id,
    token: withProperty.token,
    entry: {
      ...emptyDefinition("property"),
      name: "CSV libellé",
      en: "CSV label",
      code: "csv-label",
      kind: "text",
      translatable: true,
      form: "single",
    },
  });
  const labelProperty = withProperty.directory.dictionary.find(
    (p) => p.code === "csv-label",
  );
  const bassWithRule = withProperty.articles.find((a) => a.code === "DEMO-002");
  service.update(bassWithRule.id, {
    ...bassWithRule,
    nomenclature: {
      token: withProperty.token,
      changes: {
        [labelProperty.id]: {
          property: labelProperty.id,
          mode: "add",
          settings: {},
        },
      },
    },
  });
  const translatedPlan = service.previewCsv(
    writeCsv({
      headers: [
        "code",
        "property_en:" + labelProperty.id,
        "property:" + labelProperty.id,
      ],
      rows: [["DEMO-002", "XLR input", "Connecteur XLR"]],
    }),
  );
  assert.equal(translatedPlan.rows[0].action, "update");
  const translatedCatalog = service.importCsv(translatedPlan).catalog;
  const translatedAnswer = translatedCatalog.articles
    .find((a) => a.code === "DEMO-002")
    .answers.find((a) => a.property === labelProperty.id);
  assert.equal(translatedAnswer.cells[0].text, "Connecteur XLR");
  assert.equal(translatedAnswer.cells[0].en, "XLR input");

  const supplierProperty = labelProperty;
  const supplierField = "property:" + supplierProperty.id;
  const supplierValue = "Vendor verified value";
  const supplierSource = writeCsv({
    headers: ["code", supplierField],
    rows: [["DEMO-002", supplierValue]],
  });
  const supplierPlan = service.previewCsv(supplierSource);
  supplierPlan.supplier = {
    profile: "Fixture v1",
    source: "supplier-fixture.csv",
    lines: { 2: 2 },
  };
  supplierPlan.approved = { 2: [supplierField] };
  supplierPlan.overrides = { 2: { [supplierField]: "Human corrected value" } };
  const supplierResult = service.importCsv(supplierPlan);
  const enriched = supplierResult.catalog.articles.find(
    (article) => article.code === "DEMO-002",
  );
  const enrichedCell = enriched.answers.find(
    (answer) => answer.property === supplierProperty.id,
  ).cells[0];
  assert.equal(enrichedCell.text, "Human corrected value");
  assert.equal(
    enrichedCell.meta.proofs.some((proof) =>
      proof.reference.includes("supplier-fixture.csv"),
    ),
    true,
  );
  assert.equal(enrichedCell.meta.verification, "pending");
  assert(
    enrichedCell.meta.proofs.some((proof) =>
      proof.reference.includes("ligne 2 · profil Fixture v1"),
    ),
  );
  const supplierJournal = repo
    .history(enriched.id)
    .flatMap((revision) => revision.enrichment ?? []);
  assert(
    supplierJournal.some(
      (decision) =>
        decision.action === "correct" &&
        decision.property === supplierProperty.id,
    ),
  );
  const declinedSource = writeCsv({
    headers: ["code", supplierField],
    rows: [["DEMO-002", "Value deliberately deferred"]],
  });
  const declinedPlan = service.previewCsv(declinedSource);
  declinedPlan.supplier = {
    profile: "Fixture v1",
    source: "supplier-fixture.csv",
    lines: { 2: 2 },
  };
  declinedPlan.approved = { 2: [] };
  declinedPlan.dispositions = { 2: { [supplierField]: "reject" } };
  assert.equal(service.importCsv(declinedPlan).updated, 1);
  assert.equal(
    service
      .open(catalog.id)
      .articles.find((article) => article.code === "DEMO-002")
      .answers.find((answer) => answer.property === supplierProperty.id)
      .cells[0].text,
    "Human corrected value",
  );
  assert(
    repo
      .history(enriched.id)
      .flatMap((revision) => revision.enrichment ?? [])
      .some(
        (decision) =>
          decision.action === "reject" &&
          decision.property === supplierProperty.id,
      ),
  );
  const deferredPlan = service.previewCsv(declinedSource);
  deferredPlan.supplier = {
    profile: "Fixture v1",
    source: "supplier-fixture.csv",
    lines: { 2: 2 },
  };
  deferredPlan.approved = { 2: [] };
  deferredPlan.dispositions = { 2: { [supplierField]: "defer" } };
  assert.equal(service.importCsv(deferredPlan).updated, 1);
  assert(
    repo
      .history(enriched.id)
      .flatMap((revision) => revision.enrichment ?? [])
      .some(
        (decision) =>
          decision.action === "defer" &&
          decision.property === supplierProperty.id,
      ),
  );
  const identityReview = service.previewCsv(
    writeCsv({
      headers: ["code", "name"],
      rows: [["DEMO-001", "Rejected supplier name"]],
    }),
  );
  identityReview.supplier = {
    profile: "Fixture v1",
    source: "supplier-fixture.csv",
    lines: { 2: 2 },
  };
  identityReview.approved = { 2: [] };
  identityReview.dispositions = { 2: { name: "reject" } };
  service.importCsv(identityReview);
  assert(
    repo
      .history(
        service
          .open(catalog.id)
          .articles.find((article) => article.code === "DEMO-001").id,
      )
      .flatMap((revision) => revision.enrichment ?? [])
      .some(
        (decision) => decision.name === "name" && decision.action === "reject",
      ),
  );

  const currentImported = service
    .open(catalog.id)
    .articles.find((article) => article.id === imported.id);
  service.update(imported.id, {
    ...currentImported,
    impedanceMeta: { locked: true },
  });
  const protectedPlan = service.previewCsv(
    writeCsv({
      headers: ["code", "impedance_ohm"],
      rows: [["DEMO-001", "10"]],
    }),
  );
  assert.equal(protectedPlan.rows[0].action, "conflict");
  assert.match(protectedPlan.rows[0].messages.join(" "), /Protected value/);
  assert.equal(service.importCsv(protectedPlan).skipped, 1);
  assert.equal(
    service.open(catalog.id).articles.find((a) => a.code === "DEMO-001")
      .impedance,
    8,
  );

  const staleSource = writeCsv({
    headers: ["code", "name", "family_id"],
    rows: [
      ["DEMO-001", "Stale update", ""],
      ["CSV-STALE-001", "Must not be created", family],
    ],
  });
  const stalePlan = service.previewCsv(staleSource);
  const before = stalePlan.rows[1].code;
  const current = service
    .open(catalog.id)
    .articles.find((a) => a.code === "DEMO-001");
  service.update(current.id, { ...current, name: "Concurrent change" });
  assert.throws(() => service.importCsv(stalePlan), /Stale/);
  assert.ok(!service.open(catalog.id).articles.some((a) => a.code === before));
  assert.equal(
    service.previewCsv(
      writeCsv({
        headers: ["code", "name"],
        rows: [
          ["DEMO-002", ""],
          ["DEMO-002", "Duplicate"],
        ],
      }),
    ).rows[1].action,
    "duplicate",
  );

  let beforeFailure = service.open(catalog.id);
  let speaker = beforeFailure.articles.find((a) => a.code === "DEMO-001");
  let bass = beforeFailure.articles.find((a) => a.code === "DEMO-002");
  const brand = beforeFailure.directory.brand.find(
    (b) => b.id === speaker.identification.brandId,
  );
  assert.ok(brand);
  service.update(speaker.id, {
    ...speaker,
    identification: {
      ...speaker.identification,
      brandId: brand.id,
      brand: brand.name,
      brandReason: "",
      sku: "CSV-RESERVED",
      skuReason: "",
    },
  });
  beforeFailure = service.open(catalog.id);
  bass = beforeFailure.articles.find((a) => a.code === "DEMO-002");
  service.update(bass.id, {
    ...bass,
    identification: {
      ...bass.identification,
      brandId: brand.id,
      brand: brand.name,
      brandReason: "",
      sku: "",
    },
  });
  beforeFailure = service.open(catalog.id);
  const rollbackSource = writeCsv({
    headers: ["code", "name", "sku"],
    rows: [
      ["DEMO-001", "Must roll back", ""],
      ["DEMO-002", "Second row failure", "CSV-RESERVED"],
    ],
  });
  const rollbackPlan = service.previewCsv(rollbackSource);
  assert.deepEqual(
    rollbackPlan.rows.map((r) => r.action),
    ["update", "update"],
  );
  assert.throws(() => service.importCsv(rollbackPlan), /CSV row 3 failed/);
  assert.equal(
    service.open(catalog.id).articles.find((a) => a.code === "DEMO-001").name,
    beforeFailure.articles.find((a) => a.code === "DEMO-001").name,
  );
} finally {
  repo.close();
  rmSync(root, { recursive: true, force: true });
}
console.log(
  "CSV UTF-8, preview, import/export, batch journal and stale guards OK",
);
