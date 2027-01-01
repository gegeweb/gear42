const assert = require("node:assert/strict");
const { launchElectron, catalogRoot } = require("./electron-launch.cjs");
const { createServer } = require("node:http");
const {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const root = mkdtempSync(join(tmpdir(), "gear42-enrichment-e2e-"));
const keys = join(root, "fixture-keys.json");
writeFileSync(
  keys,
  JSON.stringify({ langsearch: "fixture", openai: "fixture" }),
);
let currentMode = "normal";
let properties = [];
let fixtureLines = [];
let articleModel = "X8";
const providerCalls = [];
let providerOrigin;
function makeTextPdf(lines) {
  const escape = (line) =>
    line.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
  const stream = `BT /F1 10 Tf 54 730 Td ${lines.map((line) => `(${escape(line)}) Tj 0 -14 Td`).join(" ")} ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n `)
    .join(
      "\n",
    )}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf, "ascii");
}
const server = createServer((request, response) => {
  const chunks = [];
  request.on("data", (chunk) => chunks.push(chunk));
  request.on("end", () => {
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    providerCalls.push({ url: request.url, body });
    const send = (value, status = 200) => {
      if (response.destroyed) return;
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(value));
    };
    if (currentMode === "delay" && request.url === "/v1/web-search") return;
    if (currentMode === "network_error" && request.url === "/v1/web-search") {
      send({ error: "fixture" }, 503);
      return;
    }
    if (currentMode === "analysis_error" && request.url === "/v1/responses") {
      send({ error: "fixture" }, 503);
      return;
    }
    if (request.url === "/v1/web-search") {
      const sku = body.query.includes('"E2E-SKU"') ? "E2E-SKU" : "";
      const documentSku = currentMode === "wrong_variant" ? "ALT-SKU" : sku;
      const text = `${articleModel} ${documentSku}\n${fixtureLines.map((name) => `${name}: 900`).join("\n")}\nMounting configuration: 35 mm pole socket
Dimensions (W x H x D): 250 mm (9.8 in) / 424 mm (16.7 in) / 164 mm (10.4 in)`;
      const domain = body.includeDomains?.[0] ?? "maker.example";
      send({
        data: {
          webPages: {
            value: [
              {
                name: "Fixture manufacturer manual",
                url:
                  currentMode === "wrong_domain"
                    ? "https://maker.example.attacker.invalid/manual"
                    : `https://docs.${domain}/manual`,
                text,
              },
              ...(!body.includeDomains?.length
                ? [
                    {
                      name: "Independent fixture review",
                      url: "https://review.example/specification",
                      text,
                    },
                  ]
                : []),
            ],
          },
        },
        usage: { input_tokens: 9, output_tokens: 24 },
      });
      return;
    }
    if (request.url === "/v1/responses") {
      if (currentMode === "incomplete") {
        send({
          status: "incomplete",
          incomplete_details: { reason: "max_output_tokens" },
        });
        return;
      }
      const payload = JSON.parse(
        body.input.find((row) => row.role === "user").content,
      );
      const extracted = payload.targets.map((target) => ({
        target_id: target.id,
        role_id: target.roleId ?? null,
        status: "found",
        raw_value: "900",
        unit_text: target.unitCodes[0] ?? null,
        normalized_candidate: "900",
        source_refs: [payload.sources[0].id],
        excerpt:
          payload.sources[0].text
            .split("\n")
            .find((line) => line.startsWith(target.label + ":")) ?? "",
        uncertainty: "low",
        ambiguity: null,
        contradiction: null,
      }));
      if (currentMode === "invalid_json") {
        send({
          status: "completed",
          output: [
            {
              type: "message",
              content: [{ type: "output_text", text: "not JSON" }],
            },
          ],
        });
        return;
      }
      send({
        status: "completed",
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  item_match: {
                    status: "exact",
                    model_text: payload.identity.model,
                    sku_text:
                      currentMode === "wrong_variant"
                        ? "ALT-SKU"
                        : currentMode === "ambiguous_match"
                          ? null
                          : payload.identity.sku,
                    notes:
                      currentMode === "ambiguous_match"
                        ? "The manufacturer page identifies model X8; a separate SKU is not stated."
                        : "Fixture exact identity",
                  },
                  properties:
                    currentMode === "omitted_target"
                      ? extracted.slice(1)
                      : extracted,
                  discovered_properties: [
                    {
                      label: "Mounting configuration",
                      raw_value: "35 mm pole socket",
                      unit_text: null,
                      existing_target_id: null,
                      source_refs: [payload.sources[0].id],
                      excerpt: "Mounting configuration: 35 mm pole socket",
                      uncertainty: "low",
                    },
                    {
                      label: "Dimensions (W x H x D)",
                      raw_value:
                        "250 mm (9.8 in) / 424 mm (16.7 in) / 164 mm (10.4 in)",
                      unit_text: "mm",
                      existing_target_id: null,
                      source_refs: [payload.sources[0].id],
                      excerpt:
                        "Dimensions (W x H x D): 250 mm (9.8 in) / 424 mm (16.7 in) / 164 mm (10.4 in)",
                      uncertainty: "low",
                    },
                  ],
                }),
              },
            ],
          },
        ],
        usage: { input_tokens: 800, output_tokens: 90 },
      });
      return;
    }
    send({ error: "unexpected fixture route" }, 404);
  });
});

function setMode(value) {
  currentMode = value;
}
function calls() {
  return providerCalls;
}
async function waitRateLimit() {
  await new Promise((resolve) => setTimeout(resolve, 10100));
}
function localTestSources() {
  return [
    {
      id: `manual-${require("node:crypto").randomUUID()}`,
      title: "Fixture document local",
      text: [
        ...fixtureLines.map((name) => `${name}: 901`),
        "Mounting configuration: 35 mm pole socket",
        "Dimensions (W x H x D): 250 mm (9.8 in) / 424 mm (16.7 in) / 164 mm (10.4 in)",
      ].join("\n"),
      origin: "manual",
      location: "Extrait manuel",
      method: "paste",
      consultedAt: new Date().toISOString(),
      truncated: false,
    },
  ];
}
async function launch() {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  env.GEAR42_ENRICHMENT_E2E = "1";
  env.GEAR42_ENRICHMENT_E2E_ORIGIN = providerOrigin;
  env.GEAR42_ENRICHMENT_TEST_KEYS = keys;
  const app = await launchElectron({
    args: [`--user-data-dir=${root}`, "."],
    env,
    timeout: 15000,
  });
  const page = await app.firstWindow();
  page.setDefaultTimeout(8000);
  return { app, page };
}

let catalogId;
let articleId;
let manufacturerName;
async function seed() {
  const { SQLite } = require("../dist/desktop/sqlite");
  const { Service } = require("../dist/desktop/service");
  const { emptyDefinition } = require("../dist/desktop/dictionary");
  const { makeRow, copyRow } = require("../dist/desktop/answers");
  const repo = new SQLite(catalogRoot(root));
  try {
    const initial = repo.list()[0];
    const service = new Service(repo);
    let catalog = service.open(initial.id);
    catalogId = initial.id;
    const article = catalog.articles[0];
    articleId = article.id;
    articleModel = article.identification.model;
    manufacturerName = catalog.directory.brand.find(
      (brand) => brand.id === article.identification.brandId,
    ).name;
    const specs = [
      ["Fixture accepted", "fixture_accepted", false],
      ["Fixture corrected", "fixture_corrected", false],
      ["Fixture repeated", "fixture_repeated", true],
      ["Fixture verified", "fixture_verified", false],
      ["Fixture refused", "fixture_refused", false],
      [
        "Very long technical property label that must remain readable in both languages",
        "fixture_long_label",
        false,
      ],
    ];
    for (const [name, code, multiple] of specs) {
      if (code === "fixture_accepted") {
        const roles = [];
        for (const suffix of ["A", "B"]) {
          const childName = `${name} ${suffix}`;
          catalog = service.manage({
            section: "dictionary",
            catalog: catalogId,
            token: catalog.token,
            entry: {
              ...emptyDefinition("property"),
              kind: "integer",
              name: childName,
              en: childName,
              code: code + "_" + suffix.toLowerCase(),
            },
          });
          const child = catalog.directory.dictionary.find(
            (property) => property.code === code + "_" + suffix.toLowerCase(),
          );
          fixtureLines.push(childName);
          roles.push({
            id: require("node:crypto").randomUUID(),
            property: child.id,
            name: childName,
            en: childName,
            required: true,
            key: false,
          });
        }
        catalog = service.manage({
          section: "dictionary",
          catalog: catalogId,
          token: catalog.token,
          entry: {
            ...emptyDefinition("property"),
            name,
            en: name,
            code,
            kind: "compound",
            form: "single",
            policy: { roles, duplicates: "warn" },
          },
        });
      } else {
        catalog = service.manage({
          section: "dictionary",
          catalog: catalogId,
          token: catalog.token,
          entry: {
            ...emptyDefinition("property"),
            kind: "integer",
            multiple,
            name,
            en: name,
            code,
          },
        });
        fixtureLines.push(name);
      }
      properties.push(
        catalog.directory.dictionary.find((property) => property.code === code),
      );
    }
    const currentArticle = catalog.articles.find(
      (item) => item.id === articleId,
    );
    const changes = Object.fromEntries(
      properties.map((property) => [
        property.id,
        { property: property.id, mode: "add", settings: { kpi: true } },
      ]),
    );
    const answers = [...currentArticle.answers];
    const repeated = makeRow(properties[2], catalog.directory);
    repeated.cells[0].text = "101";
    const repeatedCopy = copyRow(repeated);
    repeatedCopy.cells[0].text = "202";
    answers.push(repeated, repeatedCopy);
    const verified = makeRow(properties[3], catalog.directory);
    verified.cells[0].text = "77";
    verified.cells[0].meta = { verification: "verified" };
    answers.push(verified);
    service.update(articleId, {
      ...currentArticle,
      identification: {
        ...currentArticle.identification,
        sku: "E2E-SKU",
        skuReason: "",
      },
      answers,
      nomenclature: { token: catalog.token, changes },
    });
  } finally {
    repo.close();
  }
}

async function createDemo() {
  const { app, page } = await launch();
  try {
    await page.locator("input").fill("Technique 8");
    await page
      .getByRole("button", { name: "Créer la démo", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Enceintes", exact: true })
      .waitFor();
  } finally {
    await app.close();
  }
}

async function openArticle(page, app) {
  await page.getByRole("button", { name: "Enceintes", exact: true }).click();
  const pending = app.waitForEvent("window", { timeout: 8000 });
  await page.getByRole("button", { name: "Consulter", exact: true }).click();
  const sheet = await pending;
  sheet.setDefaultTimeout(8000);
  await sheet.getByRole("tab", { name: "Technique", exact: true }).click();
  await sheet.getByRole("button", { name: "Modifier", exact: true }).click();
  return sheet;
}

async function configure(page) {
  await page.getByRole("button", { name: /^Référentiels/ }).click();
  await page.getByRole("button", { name: "Marques", exact: true }).click();
  await page
    .getByRole("button", { name: new RegExp(`^${manufacturerName}`) })
    .click();
  await page.getByLabel("Domaine officiel du fabricant").fill("maker.example");
  await acceptConfirm(page, true);
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  assert.equal(
    await page.getByLabel("Domaine officiel du fabricant").inputValue(),
    "maker.example",
  );
  await page
    .getByRole("button", { name: "Importer les clés API…", exact: true })
    .click();
  await page.getByText("LangSearch:", { exact: false }).waitFor();
  const state = await page.evaluate(() =>
    window.gear.enrichmentCredentialStatus(),
  );
  assert.deepEqual(state, { available: true, langsearch: true, openai: true });
  assert.equal(
    existsSync(join(root, "enrichment", "credentials.enc.json")),
    false,
  );
  await page.keyboard.press("Escape");
}

async function acceptConfirm(page, accept, promptText = "") {
  page.removeAllListeners("dialog");
  page.once("dialog", (dialog) => {
    if (!accept) return dialog.dismiss();
    return dialog.type() === "prompt"
      ? dialog.accept(promptText)
      : dialog.accept();
  });
}

async function run() {
  await createDemo();
  await seed();
  const { app, page } = await launch();
  let sheet;
  let secondaryApp;
  try {
    await page.locator("select").first().selectOption({ label: "Technique 8" });
    await configure(page);
    sheet = await openArticle(page, app);
    await sheet
      .getByRole("button", { name: "Enrichir la fiche", exact: true })
      .click();
    const workspace = sheet.locator(".enrichment-workspace[open]");
    await workspace.waitFor();
    assert.match(
      await workspace.locator("summary").innerText(),
      /Enrichissement.*Gear42/,
    );
    const enrichment = sheet.locator(".document-enrichment");
    const layout = await enrichment.evaluate((element) => {
      const label = [...element.querySelectorAll("label")].find((item) =>
        item.textContent?.includes("Very long technical property label"),
      );
      const checkbox = label?.querySelector("input[type=checkbox]");
      const text = label?.querySelector("span");
      const labelRect = label?.getBoundingClientRect();
      const checkRect = checkbox?.getBoundingClientRect();
      const textRect = text?.getBoundingClientRect();
      const buttonRect = element
        .querySelector("button:not(.enrichment-workspace-close)")
        ?.getBoundingClientRect();
      return {
        labelWidth: labelRect?.width ?? 0,
        labelHeight: labelRect?.height ?? 0,
        textWidth: textRect?.width ?? 0,
        checkboxDistance:
          checkRect && textRect
            ? Math.abs(textRect.left - checkRect.right)
            : Number.POSITIVE_INFINITY,
        buttonWidth: buttonRect?.width ?? 0,
        buttonRight: buttonRect?.right ?? Number.POSITIVE_INFINITY,
        sectionRight: element.getBoundingClientRect().right,
      };
    });
    assert.ok(
      layout.labelWidth > 100,
      `long label width collapsed: ${JSON.stringify(layout)}`,
    );
    assert.ok(
      layout.textWidth > 100,
      `long label text fragmented: ${JSON.stringify(layout)}`,
    );
    assert.ok(
      layout.checkboxDistance < 24,
      `checkbox detached from its label: ${JSON.stringify(layout)}`,
    );
    assert.ok(
      layout.buttonWidth > 100,
      `enrichment action collapsed: ${JSON.stringify(layout)}`,
    );
    assert.ok(
      layout.buttonRight <= layout.sectionRight + 2,
      `enrichment action overflowed: ${JSON.stringify(layout)}`,
    );
    const previewDir = process.env.GEAR42_PREVIEW;
    if (previewDir) {
      mkdirSync(previewDir, { recursive: true });
      await sheet.screenshot({
        path: join(previewDir, "enrichment-workspace-fr-dark.png"),
      });
    }
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()
        .find((window) => window.webContents.getURL().endsWith("#article"))
        ?.setSize(780, 680);
    });
    await sheet.waitForTimeout(250);
    const narrowLayout = await enrichment.evaluate((element) => {
      const label = [...element.querySelectorAll("label")].find((item) =>
        item.textContent?.includes("Very long technical property label"),
      );
      const button = element.querySelector(
        "button:not(.enrichment-workspace-close)",
      );
      const section = element.getBoundingClientRect();
      return {
        labelWidth: label?.getBoundingClientRect().width ?? 0,
        buttonRight:
          button?.getBoundingClientRect().right ?? Number.POSITIVE_INFINITY,
        sectionRight: section.right,
      };
    });
    assert.ok(
      narrowLayout.labelWidth > 100,
      `narrow property label collapsed: ${JSON.stringify(narrowLayout)}`,
    );
    assert.ok(
      narrowLayout.buttonRight <= narrowLayout.sectionRight + 2,
      `narrow enrichment action overflowed: ${JSON.stringify(narrowLayout)}`,
    );
    if (previewDir)
      await sheet.screenshot({
        path: join(previewDir, "enrichment-workspace-fr-dark-narrow.png"),
      });
    await app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()
        .find((window) => window.webContents.getURL().endsWith("#article"))
        ?.setSize(940, 760);
    });
    await sheet.waitForTimeout(250);
    const localSupplierFile = join(root, "supplier-local.txt");
    writeFileSync(localSupplierFile, "X8\nFixture accepted A: 900\n");
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [filePath],
      });
    }, localSupplierFile);
    const supplierExcerpt = workspace.getByLabel("Extrait fournisseur");
    await workspace
      .getByRole("button", { name: "Lire un fichier fournisseur" })
      .click();
    await sheet.waitForFunction(() =>
      [...document.querySelectorAll("textarea")].some((item) =>
        item.value.includes("Fixture accepted A: 900"),
      ),
    );
    assert.match(await supplierExcerpt.inputValue(), /Fixture accepted A: 900/);
    assert.equal(
      providerCalls.length,
      0,
      "reading a local file called a provider",
    );
    await workspace
      .getByRole("button", {
        name: "Ajouter cet extrait de fichier au dossier",
      })
      .click();
    assert.equal(
      providerCalls.length,
      0,
      "adding a local file called a provider",
    );
    await workspace.getByLabel("Source de l’extrait").fill("Note contrôlée");
    const manualExcerpt = [
      ...fixtureLines.map((name) => `${name}: 900`),
      "Impédance: 8 Ω",
      "SPL maximal: 127 dB",
      "Mounting configuration: 35 mm pole socket",
      "Dimensions (W x H x D): 250 mm (9.8 in) / 424 mm (16.7 in) / 164 mm (10.4 in)",
    ].join("\n");
    await supplierExcerpt.fill(manualExcerpt);
    assert.equal(
      providerCalls.length,
      0,
      "pasting an excerpt called a provider",
    );
    await workspace
      .getByRole("button", { name: "Ajouter cet extrait manuel au dossier" })
      .click();
    assert.equal(
      providerCalls.length,
      0,
      "adding a manual excerpt called a provider",
    );
    const pdfPath = join(root, "supplier-manual.pdf");
    writeFileSync(
      pdfPath,
      makeTextPdf([
        "X8 E2E-SKU",
        ...fixtureLines.map((name) => `${name}: 900`),
        "SPL maximal: 127 dB",
        "Mounting configuration: 35 mm pole socket",
        "Dimensions (W x H x D): 250 mm (9.8 in) / 424 mm (16.7 in) / 164 mm (10.4 in)",
      ]),
    );
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [filePath],
      });
    }, pdfPath);
    await workspace
      .getByRole("button", { name: "Lire un fichier fournisseur" })
      .click();
    await sheet.waitForFunction(() =>
      [...document.querySelectorAll("textarea")].some((item) =>
        item.value.includes("Mounting configuration"),
      ),
    );
    assert.match(await supplierExcerpt.inputValue(), /Mounting configuration/);
    await workspace
      .getByRole("button", {
        name: "Ajouter cet extrait de fichier au dossier",
      })
      .click();
    assert.equal(
      providerCalls.length,
      0,
      "reading or adding a PDF called a provider",
    );
    const pdfSource = enrichment
      .locator(".local-source-card")
      .filter({ hasText: "supplier-manual.pdf" });
    await pdfSource.waitFor();
    await pdfSource.locator("input[type=checkbox]").check();
    const impedanceTarget = enrichment
      .locator(":scope > div > label")
      .filter({ hasText: "Impédance" })
      .locator("input[type=checkbox]");
    if (await impedanceTarget.isChecked()) await impedanceTarget.uncheck();
    const beforeLocalAnalysis = providerCalls.length;
    await sheet.evaluate(() =>
      window.gear.removeEnrichmentCredential("langsearch"),
    );
    await acceptConfirm(sheet, true);
    await enrichment
      .getByRole("button", { name: "Analyser les sources retenues" })
      .click();
    await sheet.waitForFunction(() => {
      const text = document.body.innerText;
      return (
        text.includes("Correspondance article") ||
        text.includes("Échec") ||
        text.includes("Analysis failed")
      );
    });
    assert.equal(
      await enrichment
        .getByText("Correspondance article", { exact: false })
        .count(),
      1,
      "local-only analysis did not produce a reviewable result",
    );
    assert.equal(providerCalls.length, beforeLocalAnalysis + 1);
    assert.equal(providerCalls.at(-1).url, "/v1/responses");
    const localPayload = JSON.parse(
      providerCalls.at(-1).body.input.find((row) => row.role === "user")
        .content,
    );
    assert.equal(localPayload.sources.length, 1);
    assert.equal(localPayload.sources[0].origin, "file");
    assert.match(localPayload.sources[0].text, /Dimensions \(W x H x D\)/);
    assert.doesNotMatch(
      JSON.stringify(localPayload),
      new RegExp(root.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    );
    await waitRateLimit();
    const manualSource = enrichment
      .locator(".local-source-card")
      .filter({ hasText: "Note contrôlée" });
    await pdfSource.locator("input[type=checkbox]").uncheck();
    await manualSource.locator("input[type=checkbox]").check();
    const beforeManualAnalysis = providerCalls.length;
    await acceptConfirm(sheet, true);
    await enrichment
      .getByRole("button", { name: "Analyser les sources retenues" })
      .click();
    await enrichment
      .getByText("Correspondance article", { exact: false })
      .waitFor();
    assert.equal(providerCalls.length, beforeManualAnalysis + 1);
    assert.equal(providerCalls.at(-1).url, "/v1/responses");
    const manualPayload = JSON.parse(
      providerCalls.at(-1).body.input.find((row) => row.role === "user")
        .content,
    );
    assert.equal(manualPayload.sources.length, 1);
    assert.equal(manualPayload.sources[0].origin, "manual");
    await waitRateLimit();
    await sheet.evaluate(() => window.gear.importEnrichmentCredentials());
    const txtSource = enrichment
      .locator(".local-source-card")
      .filter({ hasText: "supplier-local.txt" });
    await txtSource.locator("input[type=checkbox]").check();
    await manualSource.locator("input[type=checkbox]").check();
    const targetProperties = properties.filter(
      (property) => property.code !== "fixture_long_label",
    );
    const selectedNames = new Set(
      targetProperties.map((property) => property.name),
    );
    const targetRows = enrichment.locator(":scope > div > label");
    for (let index = 0; index < (await targetRows.count()); index++) {
      const label = targetRows.nth(index);
      const propertyName = (await label.innerText()).split(" · ")[0];
      const checkbox = label.locator("input");
      const shouldSelect = selectedNames.has(propertyName);
      if (shouldSelect !== (await checkbox.isChecked())) {
        if (shouldSelect) await checkbox.check();
        else await checkbox.uncheck();
      }
    }
    const enrichButton = enrichment.getByRole("button", {
      name: "Rechercher sur le domaine officiel",
      exact: true,
    });
    assert.equal(await enrichButton.isDisabled(), false);
    setMode("ambiguous_match");
    await acceptConfirm(sheet, true);
    await enrichButton.click();
    const sourceCards = enrichment.locator(".web-source-card");
    await sourceCards.first().waitFor();
    assert.equal(await sourceCards.count(), 1);
    await enrichment
      .getByRole("button", { name: "Élargir la recherche" })
      .click();
    await sourceCards.nth(1).waitFor();
    assert.equal(await sourceCards.count(), 2);
    assert.match(await sourceCards.nth(0).innerText(), /Source Web officielle/);
    assert.match(await sourceCards.nth(1).innerText(), /Source Web secondaire/);
    await sourceCards.nth(0).locator("input[type=checkbox]").check();
    await sourceCards.nth(1).locator("input[type=checkbox]").uncheck();
    const sourceLayout = await enrichment
      .locator(".enrichment-source-stage")
      .evaluate((stage) => {
        const cards = [...stage.querySelectorAll(".web-source-card")];
        const first = cards[0].getBoundingClientRect();
        const second = cards[1].getBoundingClientRect();
        return {
          columns:
            getComputedStyle(stage).gridTemplateColumns.split(" ").length,
          firstRight: first.right,
          secondLeft: second.left,
          checkboxDistance: (() => {
            const checkbox = cards[0]
              .querySelector("input[type=checkbox]")
              .getBoundingClientRect();
            const label = cards[0]
              .querySelector("label span")
              .getBoundingClientRect();
            return Math.abs(label.left - checkbox.right);
          })(),
          viewport: innerWidth,
        };
      });
    assert.equal(
      sourceLayout.columns,
      1,
      `source stage must stack: ${JSON.stringify(sourceLayout)}`,
    );
    assert.ok(
      sourceLayout.firstRight <= sourceLayout.viewport + 2,
      `source card overflow: ${JSON.stringify(sourceLayout)}`,
    );
    assert.ok(
      sourceLayout.checkboxDistance < 24,
      `source checkbox detached: ${JSON.stringify(sourceLayout)}`,
    );
    if (previewDir)
      await sheet.screenshot({
        path: join(previewDir, "enrichment-sources-fr-dark.png"),
      });
    await sourceCards.nth(1).locator("input[type=checkbox]").uncheck();
    await acceptConfirm(sheet, true);
    await enrichment
      .getByRole("button", { name: "Analyser les sources retenues" })
      .click();
    await enrichment
      .getByText("Correspondance article", { exact: false })
      .waitFor();
    assert.equal(providerCalls.at(-1).url, "/v1/responses");
    const extractionPayload = JSON.parse(
      providerCalls.at(-1).body.input.find((row) => row.role === "user")
        .content,
    );
    assert.equal(extractionPayload.sources.length, 3);
    assert.equal(
      extractionPayload.sources[0].url,
      "https://docs.maker.example/manual",
    );
    assert.deepEqual(
      extractionPayload.sources.map((candidate) => candidate.origin),
      ["web", "file", "manual"],
    );
    assert.equal(
      extractionPayload.sources.some((candidate) =>
        candidate.url?.includes("review.example"),
      ),
      false,
      "deselected web source was sent to analysis",
    );
    const cards = enrichment.locator("article:not(.enrichment-source)");
    await cards.first().waitFor();
    assert.equal(await cards.count(), targetProperties.length + 3);
    await enrichment
      .getByText("Correspondance article", { exact: false })
      .waitFor();
    assert.match(await enrichment.innerText(), /ambiguous/);
    const acceptCard = cards.filter({
      has: sheet.locator("h4").getByText("Fixture corrected", { exact: true }),
    });
    assert.equal(
      await acceptCard
        .getByRole("button", { name: "Accepter dans le brouillon" })
        .isDisabled(),
      true,
    );
    await enrichment
      .getByLabel(
        "J’ai vérifié que cette source officielle concerne bien l’article, même si aucun SKU distinct n’y est indiqué.",
      )
      .check();
    assert.equal(
      await acceptCard
        .getByRole("button", { name: "Accepter dans le brouillon" })
        .isDisabled(),
      false,
    );
    setMode("normal");
    const physicalCard = cards.filter({
      has: sheet.locator("h4").filter({ hasText: "Dimensions" }),
    });
    await physicalCard.waitFor();
    assert.equal(
      await physicalCard
        .getByRole("button", {
          name: /Créer cette propriété texte|Create this text property/,
        })
        .count(),
      0,
    );
    assert.equal(
      await physicalCard
        .getByRole("button", {
          name: /Accept into physical fields|Accepter dans les champs physiques/,
        })
        .isDisabled(),
      true,
    );
    await physicalCard.getByRole("textbox").nth(0).fill("250 × 424 × 264,16");
    await physicalCard
      .getByRole("textbox")
      .nth(1)
      .fill(
        "Manufacturer values disagree; verified the metric dimensions in the cited source.",
      );
    await physicalCard
      .getByRole("button", { name: /Correct and accept|Corriger et accepter/ })
      .click();
    await sheet.getByLabel(/Width \(W\).*mm|Largeur \(L\).*mm/).waitFor();
    assert.equal(
      await sheet.getByLabel(/Width \(W\).*mm|Largeur \(L\).*mm/).inputValue(),
      "250",
    );
    assert.equal(
      await sheet
        .getByLabel(/Depth \(D\).*mm|Profondeur \(P\).*mm/)
        .inputValue(),
      "264.16",
    );
    await enrichment
      .getByText("Fixture manufacturer manual", { exact: true })
      .first()
      .waitFor();
    for (const name of ["Fixture accepted A", "Fixture accepted B"])
      await enrichment
        .locator("blockquote")
        .filter({ hasText: name + ": 900" })
        .waitFor();
    await enrichment
      .getByRole("button", { name: "Créer cette propriété texte", exact: true })
      .click();
    await enrichment
      .getByRole("button", { name: "Ajouter au brouillon", exact: true })
      .click();
    assert.equal(
      calls().filter((call) => call.url.includes("web-search")).length,
      2,
    );
    assert.equal(
      calls().filter((call) => call.url.includes("responses")).length,
      3,
    );

    await waitRateLimit();
    const current = await sheet.evaluate(() => window.gear.current());
    const item = current.catalog.articles.find(
      (value) => value.id === current.article,
    );
    const preview = await sheet.evaluate(
      ({ articleId, revision, propertyIds, localSources }) =>
        window.gear.enrichmentPreview({
          requestId: crypto.randomUUID(),
          articleId,
          expectedRevision: revision,
          propertyIds,
          localSources,
        }),
      {
        articleId,
        revision: item.revision,
        propertyIds: targetProperties.map((property) => property.id),
        localSources: localTestSources(),
      },
    );
    assert.equal(
      preview.cacheHit,
      false,
      "a different source selection must not reuse the previous analysis",
    );
    assert.equal(preview.itemMatch.status, "ambiguous");
    assert.equal(calls().length, 6);
    await assert.rejects(
      sheet.evaluate(
        ({ articleId, revision, propertyIds, localSources }) =>
          window.gear.enrichmentPreview({
            requestId: crypto.randomUUID(),
            articleId,
            expectedRevision: revision + 1,
            propertyIds,
          }),
        {
          articleId,
          revision: item.revision,
          propertyIds: targetProperties.map((property) => property.id),
        },
      ),
      /Stale/,
    );
    await assert.rejects(
      sheet.evaluate(
        ({ articleId, revision, propertyIds, localSources }) =>
          window.gear.enrichmentPreview({
            requestId: crypto.randomUUID(),
            articleId,
            expectedRevision: revision,
            propertyIds,
          }),
        {
          articleId,
          revision: item.revision,
          propertyIds: [
            ...targetProperties.map((property) => property.id),
            "extra",
          ],
        },
      ),
      /Unknown enrichment property/,
    );

    const card = (name) =>
      cards.filter({
        has: sheet.locator("h4").getByText(name, { exact: true }),
      });
    for (const name of [
      "Fixture accepted A",
      "Fixture accepted B",
      "Fixture repeated",
    ]) {
      const targetCard = card(name);
      await targetCard
        .getByLabel("Inclure dans la validation groupée", { exact: true })
        .check();
    }
    await enrichment
      .getByRole("button", {
        name: "Accepter les propositions sélectionnées dans le brouillon",
        exact: true,
      })
      .click();
    const corrected = card("Fixture corrected");
    const correctionInput = corrected.getByLabel("Corriger la valeur");
    await correctionInput.fill("901");
    await corrected
      .getByLabel("Motif de la correction")
      .fill("Correction de la fixture");
    assert.equal(await correctionInput.inputValue(), "901");
    assert.equal(
      await corrected
        .getByRole("button", { name: "Corriger et accepter" })
        .isDisabled(),
      false,
    );
    await corrected
      .getByRole("button", { name: "Corriger et accepter" })
      .click();
    const rejected = card("Fixture refused");
    await rejected
      .getByRole("button", { name: "Refuser", exact: true })
      .click();
    const verified = card("Fixture verified");
    await acceptConfirm(sheet, false);
    await verified
      .getByRole("button", { name: "Accepter dans le brouillon" })
      .click();
    assert.match(await verified.innerText(), /77/);
    await acceptConfirm(sheet, true);
    await verified
      .getByRole("button", { name: "Accepter dans le brouillon" })
      .click();

    await waitRateLimit();
    setMode("network_error");
    await acceptConfirm(sheet, true);
    await enrichment
      .getByRole("button", {
        name: "Rechercher sur le domaine officiel",
        exact: true,
      })
      .click();
    const networkDiagnostic = workspace.getByRole("status");
    await networkDiagnostic.getByText(/HTTP 503.*recherche/i).waitFor();
    assert.doesNotMatch(await networkDiagnostic.innerText(), /fixture|Bearer/i);
    await waitRateLimit();
    setMode("analysis_error");
    await acceptConfirm(sheet, true);
    await enrichment
      .getByRole("button", {
        name: "Rechercher sur le domaine officiel",
        exact: true,
      })
      .click();
    const officialSource = enrichment
      .locator(".enrichment-source")
      .first()
      .locator("input[type=checkbox]");
    await officialSource.waitFor();
    await officialSource.check();
    await acceptConfirm(sheet, true);
    await enrichment
      .getByRole("button", { name: "Analyser les sources retenues" })
      .click();
    const analysisDiagnostic = workspace.getByRole("status");
    await analysisDiagnostic.getByText(/HTTP 503.*analyse/i).waitFor();
    assert.doesNotMatch(
      await analysisDiagnostic.innerText(),
      /fixture|Bearer/i,
    );
    await waitRateLimit();
    setMode("incomplete");
    await assert.rejects(
      sheet.evaluate(
        ({ articleId, revision, propertyIds, localSources }) =>
          window.gear.enrichmentPreview({
            requestId: crypto.randomUUID(),
            articleId,
            expectedRevision: revision,
            propertyIds,
            localSources,
            forceRefresh: true,
          }),
        {
          articleId,
          revision: item.revision,
          propertyIds: targetProperties.map((property) => property.id),
          localSources: localTestSources(),
        },
      ),
      /Incomplete/,
    );
    await waitRateLimit();
    setMode("invalid_json");
    await assert.rejects(
      sheet.evaluate(
        ({ articleId, revision, propertyIds, localSources }) =>
          window.gear.enrichmentPreview({
            requestId: crypto.randomUUID(),
            articleId,
            expectedRevision: revision,
            propertyIds,
            localSources,
            forceRefresh: true,
          }),
        {
          articleId,
          revision: item.revision,
          propertyIds: targetProperties.map((property) => property.id),
          localSources: localTestSources(),
        },
      ),
    );
    await waitRateLimit();
    setMode("wrong_domain");
    await acceptConfirm(sheet, true);
    await enrichment
      .getByRole("button", {
        name: "Rechercher sur le domaine officiel",
        exact: true,
      })
      .click();
    await workspace
      .getByRole("status")
      .getByText(/Aucune source exploitable trouvée/i)
      .waitFor();
    await waitRateLimit();
    setMode("wrong_variant");
    const wrongVariant = await sheet.evaluate(
      ({ articleId, revision, propertyIds, localSources }) =>
        window.gear.enrichmentPreview({
          requestId: crypto.randomUUID(),
          articleId,
          expectedRevision: revision,
          propertyIds,
          localSources,
          forceRefresh: true,
        }),
      {
        articleId,
        revision: item.revision,
        propertyIds: targetProperties.map((property) => property.id),
        localSources: localTestSources(),
      },
    );
    assert.equal(wrongVariant.itemMatch.status, "mismatch");
    await waitRateLimit();
    setMode("delay");
    await acceptConfirm(sheet, true);
    await enrichment
      .getByRole("button", {
        name: "Rechercher sur le domaine officiel",
        exact: true,
      })
      .click();
    const cancelButton = enrichment.getByRole("button", {
      name: "Annuler l’opération",
      exact: true,
    });
    await cancelButton.waitFor();
    await cancelButton.click();
    await cancelButton.waitFor({ state: "detached" });
    setMode("normal");
    await workspace
      .getByRole("button", { name: "Fermer l’enrichissement", exact: true })
      .click();
    await workspace.waitFor({ state: "detached" });
    sheet.on("dialog", (dialog) => void dialog.accept());
    await sheet
      .getByRole("button", { name: "Enregistrer", exact: true })
      .click();
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const savedState = await sheet.evaluate(() => window.gear.current());
    assert.ok(
      savedState.catalog.articles.find(
        (value) => value.id === savedState.article,
      )?.revision > item.revision,
      await sheet.locator("body").innerText(),
    );
    assert.equal(
      await sheet
        .getByText("Échec de l’enregistrement", { exact: true })
        .count(),
      0,
    );
    await sheet.close();
    await app.close();
    sheet = undefined;

    const { SQLite } = require("../dist/desktop/sqlite");
    const { Service } = require("../dist/desktop/service");
    const { DatabaseSync } = require("node:sqlite");
    const repo = new SQLite(catalogRoot(root));
    const state = new Service(repo).open(catalogId);
    const savedArticle = state.articles.find((value) => value.id === articleId);
    assert.deepEqual(savedArticle.physical.dimensions, [250, 424, 264.16]);
    const db = new DatabaseSync(
      join(catalogRoot(root), catalogId, "catalog.sqlite"),
      { readOnly: true },
    );
    const accepted = (code) => {
      const property = properties.find((item) => item.code === code);
      return savedArticle.answers.find((row) => row.property === property.id);
    };
    assert.deepEqual(
      accepted("fixture_accepted").cells.map((cell) => cell.text),
      ["900", "900"],
    );
    assert.equal(accepted("fixture_corrected").cells[0].text, "901");
    assert.deepEqual(
      savedArticle.answers
        .filter((row) => row.property === properties[2].id)
        .map((row) => row.cells[0].text)
        .sort(),
      ["101", "202", "900"],
    );
    assert.equal(accepted("fixture_verified").cells[0].text, "900");
    assert.equal(
      accepted("fixture_verified").cells[0].meta.verification,
      "pending",
    );
    assert(
      !savedArticle.answers.some((row) => row.property === properties[4].id),
    );
    assert.equal(
      Number(
        db.prepare("SELECT count(*) count FROM enrichment_source").get().count,
      ),
      7,
    );
    assert.ok(
      Number(
        db.prepare("SELECT count(*) count FROM enrichment_proposal").get()
          .count,
      ) >= 12,
    );
    assert.equal(
      Number(
        db.prepare("SELECT count(*) count FROM enrichment_decision").get()
          .count,
      ),
      6,
    );
    assert.equal(
      Number(
        db
          .prepare("SELECT count(*) count FROM enrichment_discovery_decision")
          .get().count,
      ),
      2,
    );
    const physicalDecision = db
      .prepare(
        "SELECT d.action,d.candidate,d.resulting_article_revision,p.label FROM enrichment_discovery_decision d JOIN enrichment_discovery_proposal p ON p.id=d.proposal_id WHERE p.label LIKE 'Dimensions%' LIMIT 1",
      )
      .get();
    assert.equal(physicalDecision.action, "correct");
    assert.equal(
      JSON.parse(physicalDecision.candidate).physicalField,
      "dimensions_mm",
    );
    assert.ok(physicalDecision.resulting_article_revision > item.revision);
    const createdProperty = state.directory.dictionary.find(
      (property) => property.name === "Mounting configuration",
    );
    assert.ok(createdProperty);
    const createdAnswer = savedArticle.answers.find(
      (answer) => answer.property === createdProperty.id,
    );
    assert.equal(createdAnswer.cells[0].text, "35 mm pole socket");
    assert.equal(
      Number(
        db
          .prepare(
            "SELECT count(*) count FROM enrichment_decision WHERE reason LIKE '%vérifiée manuellement%'",
          )
          .get().count,
      ),
      5,
    );
    assert.equal(
      db
        .prepare(
          "SELECT s.status FROM enrichment_session s WHERE EXISTS (SELECT 1 FROM enrichment_decision d JOIN enrichment_proposal p ON p.id=d.proposal_id WHERE p.session_id=s.id) ORDER BY s.rowid DESC LIMIT 1",
        )
        .get().status,
      "completed",
    );
    db.close();
    repo.close();
    const externalCountBeforeOffline = calls().length;
    const next = await launch();
    secondaryApp = next.app;
    await next.page
      .locator("select")
      .first()
      .selectOption({ label: "Technique 8" });
    const articleWindowPromise = next.app.waitForEvent("window", {
      timeout: 8000,
    });
    await next.page.evaluate((id) => window.gear.showArticle(id), articleId);
    const offlineSheet = await articleWindowPromise;
    await offlineSheet.evaluate(() =>
      window.gear.removeEnrichmentCredential("langsearch"),
    );
    const offline = await offlineSheet.evaluate(
      async (propertyIds) => {
        const current = await window.gear.current();
        const article = current.catalog.articles.find(
          (item) => item.id === current.article,
        );
        try {
          await window.gear.enrichmentPreview({
            requestId: crypto.randomUUID(),
            articleId: article.id,
            expectedRevision: article.revision,
            propertyIds,
          });
          return false;
        } catch {
          return true;
        }
      },
      targetProperties.map((property) => property.id),
    );
    assert.equal(offline, true);
    assert.equal(calls().length, externalCountBeforeOffline);
    await offlineSheet.close();
    await next.app.close();
    secondaryApp = undefined;
    console.log(
      "Enrichment Electron UI, mocked providers, cache, review and persistence OK",
    );
  } finally {
    if (sheet) {
      try {
        await sheet.close();
      } catch {}
    }
    try {
      await app.close();
    } catch {}
    try {
      await secondaryApp?.close();
    } catch {}
    rmSync(root, { recursive: true, force: true });
  }
}

server.listen(0, "127.0.0.1", () => {
  providerOrigin = `http://127.0.0.1:${server.address().port}`;
  run()
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => {
      server.close();
      server.closeAllConnections();
    });
});
