const assert = require("node:assert/strict");
const { launchElectron } = require("./electron-launch.cjs");
const { createServer } = require("node:http");
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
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
    if (request.url === "/v1/web-search") {
      const sku = body.query.includes('"E2E-SKU"') ? "E2E-SKU" : "";
      const documentSku = currentMode === "wrong_variant" ? "ALT-SKU" : sku;
      const text = `${articleModel} ${documentSku}\n${fixtureLines.map((name) => `${name}: 900`).join("\n")}\nMounting configuration: 35 mm pole socket`;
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
  const repo = new SQLite(join(root, "catalogs"));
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
  const encryptedCredentials = readFileSync(
    join(root, "enrichment", "credentials.enc.json"),
    "utf8",
  );
  assert(!encryptedCredentials.includes('"fixture"'));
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
      .getByText("Proposer depuis un extrait", { exact: true })
      .click();
    const enrichment = sheet.locator(".document-enrichment");
    const targetProperties = properties;
    for (const name of ["Fixture repeated", "Fixture verified"])
      await enrichment.locator("label").filter({ hasText: name }).click();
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
      name: "Enrichir la fiche",
      exact: true,
    });
    assert.equal(await enrichButton.isDisabled(), false);
    setMode("ambiguous_match");
    await acceptConfirm(sheet, true);
    await enrichButton.click();
    const cards = enrichment.locator("article");
    await cards.first().waitFor();
    assert.equal(await cards.count(), targetProperties.length + 2);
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
    await enrichment
      .getByText("Fixture manufacturer manual", { exact: true })
      .first()
      .waitFor();
    for (const name of ["Fixture accepted A", "Fixture accepted B"])
      await enrichment.getByText(name + ": 900", { exact: true }).waitFor();
    await enrichment
      .getByRole("button", { name: "Créer cette propriété texte", exact: true })
      .click();
    await enrichment
      .getByRole("button", { name: "Ajouter au brouillon", exact: true })
      .click();
    assert.equal(
      calls().filter((call) => call.url.includes("web-search")).length,
      1,
    );
    assert.equal(
      calls().filter((call) => call.url.includes("responses")).length,
      1,
    );

    const current = await sheet.evaluate(() => window.gear.current());
    const item = current.catalog.articles.find(
      (value) => value.id === current.article,
    );
    const cacheDb = new (require("node:sqlite").DatabaseSync)(
      join(root, "catalogs", catalogId, "catalog.sqlite"),
    );
    const legacySession = cacheDb
      .prepare(
        "SELECT id,usage FROM enrichment_session WHERE article_id=? ORDER BY rowid DESC LIMIT 1",
      )
      .get(articleId);
    const legacyUsage = JSON.parse(legacySession.usage);
    legacyUsage.itemMatch.status = "mismatch";
    cacheDb
      .prepare("UPDATE enrichment_session SET usage=? WHERE id=?")
      .run(JSON.stringify(legacyUsage), legacySession.id);
    cacheDb.close();
    const preview = await sheet.evaluate(
      ({ articleId, revision, propertyIds }) =>
        window.gear.enrichmentPreview({
          requestId: crypto.randomUUID(),
          articleId,
          expectedRevision: revision,
          propertyIds,
        }),
      {
        articleId,
        revision: item.revision,
        propertyIds: targetProperties.map((property) => property.id),
      },
    );
    assert.equal(preview.cacheHit, true);
    assert.equal(preview.itemMatch.status, "ambiguous");
    assert.equal(calls().length, 2);
    await assert.rejects(
      sheet.evaluate(
        ({ articleId, revision, propertyIds }) =>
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
        ({ articleId, revision, propertyIds }) =>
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

    setMode("network_error");
    await assert.rejects(
      sheet.evaluate(
        ({ articleId, revision, propertyIds }) =>
          window.gear.enrichmentPreview({
            requestId: crypto.randomUUID(),
            articleId,
            expectedRevision: revision,
            propertyIds,
            forceRefresh: true,
          }),
        {
          articleId,
          revision: item.revision,
          propertyIds: targetProperties.map((property) => property.id),
        },
      ),
    );
    await waitRateLimit();
    setMode("incomplete");
    await assert.rejects(
      sheet.evaluate(
        ({ articleId, revision, propertyIds }) =>
          window.gear.enrichmentPreview({
            requestId: crypto.randomUUID(),
            articleId,
            expectedRevision: revision,
            propertyIds,
            forceRefresh: true,
          }),
        {
          articleId,
          revision: item.revision,
          propertyIds: targetProperties.map((property) => property.id),
        },
      ),
      /Incomplete/,
    );
    await waitRateLimit();
    setMode("invalid_json");
    await assert.rejects(
      sheet.evaluate(
        ({ articleId, revision, propertyIds }) =>
          window.gear.enrichmentPreview({
            requestId: crypto.randomUUID(),
            articleId,
            expectedRevision: revision,
            propertyIds,
            forceRefresh: true,
          }),
        {
          articleId,
          revision: item.revision,
          propertyIds: targetProperties.map((property) => property.id),
        },
      ),
    );
    await waitRateLimit();
    setMode("wrong_domain");
    await assert.rejects(
      sheet.evaluate(
        ({ articleId, revision, propertyIds }) =>
          window.gear.enrichmentPreview({
            requestId: crypto.randomUUID(),
            articleId,
            expectedRevision: revision,
            propertyIds,
            forceRefresh: true,
          }),
        {
          articleId,
          revision: item.revision,
          propertyIds: targetProperties.map((property) => property.id),
        },
      ),
      /No official source/,
    );
    await waitRateLimit();
    setMode("wrong_variant");
    const wrongVariant = await sheet.evaluate(
      ({ articleId, revision, propertyIds }) =>
        window.gear.enrichmentPreview({
          requestId: crypto.randomUUID(),
          articleId,
          expectedRevision: revision,
          propertyIds,
          forceRefresh: true,
        }),
      {
        articleId,
        revision: item.revision,
        propertyIds: targetProperties.map((property) => property.id),
      },
    );
    assert.equal(wrongVariant.itemMatch.status, "mismatch");
    await waitRateLimit();
    setMode("delay");
    await acceptConfirm(sheet, true);
    await enrichment
      .getByRole("button", { name: "Rechercher à nouveau", exact: true })
      .click();
    const cancelButton = enrichment.getByRole("button", {
      name: "Annuler la recherche",
      exact: true,
    });
    await cancelButton.waitFor();
    await cancelButton.click();
    await cancelButton.waitFor({ state: "detached" });
    setMode("normal");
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
    const repo = new SQLite(join(root, "catalogs"));
    const state = new Service(repo).open(catalogId);
    const savedArticle = state.articles.find((value) => value.id === articleId);
    const db = new DatabaseSync(
      join(root, "catalogs", catalogId, "catalog.sqlite"),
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
      2,
    );
    assert.equal(
      Number(
        db.prepare("SELECT count(*) count FROM enrichment_proposal").get()
          .count,
      ),
      12,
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
      1,
    );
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
