const assert = require("node:assert/strict");
const { writeXlsx, readXlsx } = require("../dist/desktop/xlsx");

async function run() {
  assert.equal(
    require("node:fs").existsSync(
      require("node:path").join(__dirname, "../dist/desktop/xlsx-worker.mjs"),
    ),
    true,
    "production build must include the XLSX worker next to its adapter",
  );
  const sheets = [
    {
      name: "Articles",
      rows: [
        ["code", "name", "net_kg", "active"],
        ["000042", '\'=HYPERLINK("https://example.invalid")', 0, false],
      ],
    },
    {
      name: "Answers",
      rows: [
        ["code", "property_id", "text"],
        ["000042", "p-1", "0"],
      ],
    },
  ];
  const bytes = await writeXlsx(sheets);
  assert.equal(Buffer.from(bytes).subarray(0, 4).toString("hex"), "504b0304");
  const reopened = await readXlsx(bytes);
  assert.deepEqual(reopened.sheets, [
    {
      name: "Articles",
      rows: [
        ["code", "name", "net_kg", "active"],
        ["000042", '\'=HYPERLINK("https://example.invalid")', "0", "false"],
      ],
    },
    {
      name: "Answers",
      rows: [
        ["code", "property_id", "text"],
        ["000042", "p-1", "0"],
      ],
    },
  ]);
  await assert.rejects(
    readXlsx(Uint8Array.from([...bytes, 0])),
    /trailing-data/,
  );

  // Minimal fixture assembled as OOXML ZIP parts independently of the workbook writer.
  const { zipSync, strToU8 } = await import("fflate");
  const independent = zipSync({
    "[Content_Types].xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ),
    "xl/workbook.xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Gear42" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>code</t></is></c><c r="B1" t="inlineStr"><is><t>name</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>000042</t></is></c><c r="B2" t="inlineStr"><is><t>Écoute</t></is></c></row></sheetData></worksheet>',
    ),
  });
  assert.deepEqual((await readXlsx(independent)).sheets[0].rows, [
    ["code", "name"],
    ["000042", "Écoute"],
  ]);

  const { mkdtempSync, rmSync } = require("node:fs");
  const { join } = require("node:path");
  const { tmpdir } = require("node:os");
  const { SQLite } = require("../dist/desktop/sqlite");
  const { Service } = require("../dist/desktop/service");
  const {
    exportCompleteCatalogXlsx,
    readCompleteCatalogXlsx,
  } = require("../dist/desktop/catalog-xlsx");
  const root = mkdtempSync(join(tmpdir(), "gear42-xlsx-"));
  const repo = new SQLite(root);
  const service = new Service(repo);
  try {
    service.create("XLSX fictif");
    let catalogSnapshot = repo.read();
    let seeded = catalogSnapshot.articles[0];
    const { emptyDefinition } = require("../dist/desktop/dictionary");
    const unit = catalogSnapshot.directory.units.find(
      (entry) => entry.reference,
    );
    const withRange = service.manage({
      section: "dictionary",
      catalog: catalogSnapshot.id,
      token: catalogSnapshot.token,
      entry: {
        ...emptyDefinition("property"),
        name: "XLSX range",
        en: "XLSX range",
        code: "xlsx-range",
        kind: "decimal",
        quantity: unit.quantity,
        form: "range",
      },
    });
    const rangeDefinition = withRange.directory.dictionary.find(
      (entry) => entry.code === "xlsx-range",
    );
    const ruled = service.manage({
      section: "rule",
      catalog: catalogSnapshot.id,
      token: withRange.token,
      family: seeded.identification.family,
      property: rangeDefinition.id,
      confirmed: true,
      rule: { property: rangeDefinition.id, mode: "add", settings: {} },
    });
    catalogSnapshot = ruled;
    seeded = catalogSnapshot.articles[0];
    const { makeRow } = require("../dist/desktop/answers");
    const rangeRow = makeRow(rangeDefinition, catalogSnapshot.directory);
    rangeRow.cells[0] = {
      ...rangeRow.cells[0],
      text: "129",
      unit: unit.id,
      end: "130",
      endUnit: unit.id,
      openLow: true,
      meta: { locked: true, reason: "fixture lock" },
    };
    const rangeAnswers = [...structuredClone(seeded.answers ?? []), rangeRow];
    service.update(seeded.id, { ...seeded, answers: rangeAnswers });
    seeded = repo.read().articles[0];
    assert.equal(
      seeded.answers.find((answer) => answer.property === rangeDefinition.id)
        .cells[0].end,
      "130",
    );
    const withBoolean = service.manage({
      section: "dictionary",
      catalog: catalogSnapshot.id,
      token: repo.read().token,
      entry: {
        ...emptyDefinition("property"),
        name: "XLSX toggle",
        en: "XLSX toggle",
        code: "xlsx-toggle",
        kind: "boolean",
        form: "single",
      },
    });
    const booleanDefinition = withBoolean.directory.dictionary.find(
      (entry) => entry.code === "xlsx-toggle",
    );
    const booleanRule = service.manage({
      section: "rule",
      catalog: catalogSnapshot.id,
      token: withBoolean.token,
      family: seeded.identification.family,
      property: booleanDefinition.id,
      confirmed: true,
      rule: { property: booleanDefinition.id, mode: "add", settings: {} },
    });
    seeded = booleanRule.articles[0];
    const booleanRow = makeRow(booleanDefinition, booleanRule.directory);
    booleanRow.cells[0].text = "false";
    const localizedText = service.manage({
      section: "dictionary",
      catalog: catalogSnapshot.id,
      token: booleanRule.token,
      entry: {
        ...emptyDefinition("property"),
        name: "XLSX occurrences",
        en: "XLSX occurrences",
        code: "xlsx-occurrences",
        kind: "text",
        multiple: true,
        translatable: true,
        form: "single",
      },
    });
    const localizedDefinition = localizedText.directory.dictionary.find(
      (entry) => entry.code === "xlsx-occurrences",
    );
    const localizedRule = service.manage({
      section: "rule",
      catalog: catalogSnapshot.id,
      token: localizedText.token,
      family: seeded.identification.family,
      property: localizedDefinition.id,
      confirmed: true,
      rule: { property: localizedDefinition.id, mode: "add", settings: {} },
    });
    const { copyRow } = require("../dist/desktop/answers");
    const firstOccurrence = makeRow(
      localizedDefinition,
      localizedRule.directory,
    );
    firstOccurrence.cells[0].text = "first";
    firstOccurrence.cells[0].en = "première";
    const secondOccurrence = copyRow(firstOccurrence);
    secondOccurrence.cells[0].text = "second";
    secondOccurrence.cells[0].en = "seconde";
    const compoundRoles = [
      {
        id: require("node:crypto").randomUUID(),
        property: booleanDefinition.id,
        name: "Activation",
        en: "Enabled",
        required: true,
        key: true,
      },
      {
        id: require("node:crypto").randomUUID(),
        property: localizedDefinition.id,
        name: "Libellé",
        en: "Label",
        required: true,
        key: true,
      },
    ];
    const compoundResult = service.manage({
      section: "dictionary",
      catalog: catalogSnapshot.id,
      token: localizedRule.token,
      entry: {
        ...emptyDefinition("property"),
        name: "XLSX compound",
        en: "XLSX compound",
        code: "xlsx-compound",
        kind: "compound",
        policy: { roles: compoundRoles, duplicates: "warn" },
        form: "single",
      },
    });
    const compoundDefinition = compoundResult.directory.dictionary.find(
      (entry) => entry.code === "xlsx-compound",
    );
    const compoundRule = service.manage({
      section: "rule",
      catalog: catalogSnapshot.id,
      token: compoundResult.token,
      family: seeded.identification.family,
      property: compoundDefinition.id,
      confirmed: true,
      rule: { property: compoundDefinition.id, mode: "add", settings: {} },
    });
    const compoundRow = makeRow(compoundDefinition, compoundRule.directory);
    compoundRow.cells[0].text = "false";
    compoundRow.cells[1].text = "compound value";
    compoundRow.cells[1].en = "valeur composée";
    seeded = repo.read().articles[0];
    service.update(seeded.id, {
      ...seeded,
      answers: [
        ...seeded.answers,
        booleanRow,
        firstOccurrence,
        secondOccurrence,
        compoundRow,
      ],
    });
    seeded = repo.read().articles[0];
    const { asset, original } = require("../dist/desktop/image-store");
    const stagedPhoto = repo.stage(
      asset(
        original(join(__dirname, "../resources/branding/gear42-light.png")),
        Buffer.from("thumb"),
        Buffer.from("picture"),
      ),
      "fixture.png",
    ).photo;
    service.update(seeded.id, {
      ...seeded,
      image: { ...stagedPhoto, rights: "allowed", credit: "Fixture studio" },
      net_kg: 0,
    });
    seeded = repo.read().articles[0];
    const exported = await service.exportXlsx();
    const exportedBook = await readXlsx(exported.bytes);
    assert.equal(exportedBook.sheets[0].name, "Gear42");
    assert.equal(exportedBook.sheets[0].rows[0][0], "code");
    const plan = await service.previewXlsx(exported.bytes);
    assert.equal(plan.rows[0].action, "unchanged");
    const completeBytes = await exportCompleteCatalogXlsx(repo.read());
    const externalPath = join(root, "complete-independent.xlsx");
    require("node:fs").writeFileSync(externalPath, completeBytes);
    const { execFileSync } = require("node:child_process");
    assert.match(
      execFileSync("unzip", ["-t", externalPath], { encoding: "utf8" }),
      /No errors detected/,
    );
    const workbookXml = execFileSync(
      "unzip",
      ["-p", externalPath, "xl/workbook.xml"],
      { encoding: "utf8" },
    );
    assert.match(workbookXml, /name="Manifest"/);
    assert.match(workbookXml, /name="Articles"/);
    const sharedStringsXml = execFileSync(
      "unzip",
      ["-p", externalPath, "xl/sharedStrings.xml"],
      { encoding: "utf8" },
    );
    assert.match(sharedStringsXml, /"text":"129"/);
    assert.match(sharedStringsXml, /"end":"130"/);
    const complete = await readXlsx(completeBytes);
    assert.deepEqual(
      complete.sheets.map((sheet) => sheet.name),
      ["Manifest", "Articles", "Answers", "Presentation", "Images"],
    );
    assert.equal(complete.sheets[0].rows[1][1], "gear42.complete/1");
    assert.equal(
      complete.sheets[1].rows.length,
      repo.read().articles.length + 1,
    );
    const imported = await readCompleteCatalogXlsx(
      await exportCompleteCatalogXlsx(repo.read()),
    );
    assert.equal(imported.catalog, repo.read().id);
    assert.equal(imported.articles.length, repo.read().articles.length);
    assert.equal(imported.images.length, 1);
    assert.equal(imported.images[0].source, "fixture.png");
    assert.equal(imported.images[0].rights, "allowed");
    assert.equal(imported.articles[0].net_kg, "0");
    assert(imported.presentations.some((row) => row.short_fr && row.short_en));
    assert.equal(
      JSON.parse(
        imported.answers.find(
          (row) => row.property_id === booleanDefinition.id && row.cell_json,
        ).cell_json,
      ).text,
      "false",
    );
    assert.equal(
      imported.answers.filter(
        (row) => row.property_id === localizedDefinition.id && row.cell_json,
      ).length,
      2,
    );
    assert.equal(
      JSON.parse(
        imported.answers.find(
          (row) =>
            row.property_id === compoundDefinition.id &&
            row.cell_json &&
            JSON.parse(row.cell_json).property === localizedDefinition.id,
        ).cell_json,
      ).en,
      "valeur composée",
    );
    const exportedRange = imported.answers.find(
      (row) => row.property_id === rangeDefinition.id && row.cell_json,
    );
    const publicRangeCell = JSON.parse(exportedRange.cell_json);
    assert.equal(publicRangeCell.text, "129");
    assert.equal(publicRangeCell.end, "130");
    assert.equal(publicRangeCell.openLow, true);
    assert.equal("meta" in publicRangeCell, false);
    const completePreview = await service.previewXlsx(
      await exportCompleteCatalogXlsx(repo.read()),
    );
    assert.equal(completePreview.profile, "gear42.complete/1");
    assert(completePreview.rows.every((row) => row.action === "unchanged"));
    const changedSheets = complete.sheets.map((sheet) => ({
      name: sheet.name,
      rows: sheet.rows.map((row) => [...row]),
    }));
    changedSheets[1].rows[1][3] = "Nom mis à jour";
    const changedPlan = await service.previewXlsx(
      await require("../dist/desktop/xlsx").writeXlsx(changedSheets),
    );
    assert.equal(changedPlan.rows[0].action, "update");
    const result = service.importXlsx(changedPlan);
    assert.equal(result.updated, 1);
    assert.equal(result.catalog.articles[0].name, "Nom mis à jour");
    const restoredOccurrences = result.catalog.articles[0].answers.filter(
      (answer) => answer.property === localizedDefinition.id,
    );
    assert.equal(restoredOccurrences.length, 2);
    assert.deepEqual(restoredOccurrences.map((answer) => answer.cells[0].text), ["first", "second"]);
    assert.equal(
      result.catalog.articles[0].answers.find(
        (answer) => answer.property === compoundDefinition.id,
      ).cells[1].en,
      "valeur composée",
    );
    const bundle = await service.exportCompleteCsvBundle();
    assert.deepEqual(
      Object.keys(bundle).sort(),
      [
        "Answers.csv",
        "Articles.csv",
        "Images.csv",
        "Manifest.csv",
        "Presentation.csv",
      ].sort(),
    );
    const { parseCsv, writeCsv } = require("../dist/desktop/catalog-csv");
    const articleTable = parseCsv(bundle["Articles.csv"]);
    articleTable.rows[0][articleTable.headers.indexOf("name")] =
      "Nom CSV complet";
    bundle["Articles.csv"] = writeCsv(articleTable);
    const bundlePlan = await service.previewCompleteCsvBundle(bundle);
    assert.equal(bundlePlan.rows[0].action, "update");
    const bundleResult = service.importXlsx(bundlePlan);
    assert.equal(bundleResult.catalog.articles[0].name, "Nom CSV complet");
    const protectedWorkbook = await readXlsx(
      await exportCompleteCatalogXlsx(repo.read()),
    );
    const answerSheet = protectedWorkbook.sheets.find(
      (sheet) => sheet.name === "Answers",
    );
    const cellRow = answerSheet.rows.find(
      (row) => row[1] === rangeDefinition.id && row[4],
    );
    const changedCell = JSON.parse(cellRow[6]);
    changedCell.text = "128";
    cellRow[6] = JSON.stringify(changedCell);
    const protectedPlan = await service.previewXlsx(
      await require("../dist/desktop/xlsx").writeXlsx(protectedWorkbook.sheets),
    );
    assert.equal(
      protectedPlan.rows.find((row) => row.code === "DEMO-001").action,
      "conflict",
    );
    assert(
      protectedPlan.rows
        .find((row) => row.code === "DEMO-001")
        .messages.some((message) => message.includes("Protected cell")),
    );
  } finally {
    repo.close();
    rmSync(root, { recursive: true, force: true });
  }
  await assert.rejects(
    readXlsx(Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])),
    /binary XLS is unsupported/,
  );
  await assert.rejects(
    readXlsx(Uint8Array.from([0x50, 0x4b, 0x03, 0x04])),
    /XLSX|ZIP|archive/i,
  );
  await assert.rejects(
    readXlsx(new Uint8Array(16 * 1024 * 1024 + 1)),
    /exceeds 16 MiB/,
  );
  const encryptedBytes = await writeXlsx([
    { name: "Gear42", rows: [["code"]] },
  ]);
  const centralOffset = Buffer.from(encryptedBytes).indexOf(
    "PK\x01\x02",
    4,
    "binary",
  );
  assert(centralOffset > 0);
  encryptedBytes[centralOffset + 8] |= 1;
  await assert.rejects(readXlsx(encryptedBytes), /Encrypted XLSX/);
  await assert.rejects(
    readXlsx(zipSync({ "xl/vbaProject.bin": Uint8Array.from([0]) })),
    /VBA macros/,
  );
  await assert.rejects(
    readXlsx(await writeXlsx([{ name: "Gear42", rows: [["code"], [42]] }])),
    /Product codes must be stored as text/,
  );

  const { workbookToBytes } = await import("@office-kit/xlsx/io");
  const { createWorkbook, addWorksheet } =
    await import("@office-kit/xlsx/workbook");
  const { setCell } = await import("@office-kit/xlsx/worksheet");
  const { makeFormula } = await import("@office-kit/xlsx/cell");
  const formulaBook = createWorkbook();
  const worksheet = addWorksheet(formulaBook, "Articles");
  setCell(worksheet, 1, 1, "code");
  setCell(worksheet, 2, 1, makeFormula("1+1"));
  await assert.rejects(
    readXlsx(await workbookToBytes(formulaBook)),
    /Formula cells are not imported/,
  );
}

run()
  .then(() =>
    console.log("XLSX worker, bounded parsing, typing and formula refusal OK"),
  )
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
