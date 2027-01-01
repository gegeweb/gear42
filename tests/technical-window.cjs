const { launchElectron, catalogRoot } = require("./electron-launch.cjs");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const root = mkdtempSync(
  require("node:path").join(require("node:os").tmpdir(), "gear42-tech-"),
);
function enrich() {
  const { SQLite } = require("../dist/desktop/sqlite"),
    { Service } = require("../dist/desktop/service");
  const { emptyDefinition } = require("../dist/desktop/dictionary"),
    { makeRow, copyRow } = require("../dist/desktop/answers");
  const repo = new SQLite(catalogRoot(root));
  try {
    const service = new Service(repo),
      c = service.open(repo.list()[0].id);
    const catalog = service.manage({
      section: "dictionary",
      catalog: c.id,
      token: c.token,
      entry: {
        ...emptyDefinition("property"),
        kind: "integer",
        multiple: true,
        name: "Sorties",
        en: "Outputs",
        code: "outputs",
      },
    });
    const p = catalog.directory.dictionary.find((r) => r.code === "outputs"),
      a = catalog.articles[0];
    const row = makeRow(p, catalog.directory);
    row.cells[0].text = "4";
    const other = copyRow(row);
    other.cells[0].text = "12";
    service.update(a.id, {
      ...a,
      net_kg: 10.45,
      answers: [...a.answers, row, other],
      nomenclature: {
        token: catalog.token,
        changes: {
          [p.id]: { property: p.id, mode: "add", settings: { kpi: true } },
        },
      },
    });
  } finally {
    repo.close();
  }
}
async function run(en) {
  const appEnvironment = { ...process.env };
  delete appEnvironment.ELECTRON_RUN_AS_NODE;
  const app = await launchElectron({
    args: ["--user-data-dir=" + root, "."],
    env: appEnvironment,
    timeout: 12000,
  });
  try {
    const w = await app.firstWindow();
    w.setDefaultTimeout(5000);
    const click = (page, name) =>
      page.getByRole("button", { name, exact: true }).click();
    const close = async (page, name) => {
      const closed = page.waitForEvent("close", { timeout: 10000 });
      await click(page, name).catch((error) => {
        if (!page.isClosed()) throw error;
      });
      await closed;
    };
    if (en)
      await w.locator("select").first().selectOption({ label: "Technique 8" });
    else {
      await w.locator("input").fill("Technique 8");
      await click(w, "Créer la démo");
    }
    await click(w, en ? "Speakers" : "Enceintes");
    if (en) {
      await w.getByRole("button", { name: /^Filters/ }).click();
      await w
        .getByRole("combobox", { name: "Technical property", exact: true })
        .selectOption({ label: "Outputs" });
      await w.getByLabel("Sum one role").check();
      await w.getByPlaceholder("Value", { exact: true }).fill("16");
      await w
        .getByRole("combobox", { name: "And property", exact: true })
        .selectOption({ label: "Maximum SPL" });
      await w.getByPlaceholder("Value", { exact: true }).last().fill("127");
    }
    const pending = app.waitForEvent("window", { timeout: 5000 });
    await click(w, en ? "View" : "Consulter");
    const sheet = await pending;
    sheet.setDefaultTimeout(5000);
    const tab = (name) => sheet.getByRole("tab", { name, exact: true }).click();
    const state = await sheet.evaluate(() => window.gear.current());
    const article = state.catalog.articles.find(
      (item) => item.id === state.article,
    );
    assert.ok(article);
    const overview = sheet.locator(".summary");
    if (article.net_kg !== null)
      await overview
        .getByText(
          Number(article.net_kg).toLocaleString(en ? "en" : "fr", {
            maximumSignificantDigits: 15,
          }) + " kg",
          { exact: true },
        )
        .waitFor();
    await sheet
      .getByText(en ? "127 dB SPL" : "129 dB SPL", { exact: true })
      .first()
      .waitFor();
    await tab(en ? "Technical" : "Technique");
    await click(sheet, en ? "Edit" : "Modifier");
    await sheet
      .getByLabel(en ? "Width (W) (mm)" : "Largeur (L) (mm)")
      .waitFor();
    await sheet
      .getByLabel(en ? "Height (H) (mm)" : "Hauteur (H) (mm)")
      .waitFor();
    await sheet
      .getByLabel(en ? "Depth (D) (mm)" : "Profondeur (P) (mm)")
      .waitFor();
    await sheet.getByLabel(en ? "Net weight (kg)" : "Poids net (kg)").waitFor();
    await sheet
      .getByLabel(en ? "Maximum SPL (dB SPL)" : "SPL maximal (dB SPL)")
      .fill(en ? "128" : "127");
    await tab(en ? "Presentation" : "Présentation");
    const insert = sheet.getByLabel(
      en ? "Insert property" : "Insérer une propriété",
    );
    await sheet.locator(".rich [contenteditable=true]").first().click();
    await sheet.keyboard.press(
      process.platform === "darwin" ? "Meta+End" : "Control+End",
    );
    await insert.selectOption({ label: en ? "Maximum SPL" : "SPL maximal" });
    if (en) await insert.selectOption({ label: "Outputs · Sum" });

    await tab(en ? "Logistics" : "Logistique");
    await sheet
      .getByText(
        en
          ? "Edit physical specifications in Technical."
          : "Les caractéristiques physiques se modifient dans Technique.",
      )
      .waitFor();
    if (
      await sheet.getByLabel(en ? "Net weight (kg)" : "Poids net (kg)").count()
    )
      throw Error("Net weight has a duplicate Logistics editor");
    await tab(en ? "Presentation" : "Présentation");

    if (en) await click(sheet, "Confirm");
    await click(sheet, en ? "Public preview" : "Aperçu public");
    await sheet
      .locator(".report")
      .getByText(en ? /128\s+dB SPL/ : /127\s+dB SPL/)
      .first()
      .waitFor();

    if (en)
      await sheet
        .locator(".report")
        .getByText(/128\s+dB SPL\s+16/)
        .first()
        .waitFor();
    await click(sheet, en ? "Save" : "Enregistrer");
    await sheet
      .getByRole("button", { name: en ? "Edit" : "Modifier", exact: true })
      .waitFor();
    await tab(en ? "Overview" : "Vue d’ensemble");
    await sheet
      .locator(".metric")
      .filter({ hasText: en ? "128 dB SPL" : "127 dB SPL" })
      .waitFor();
    if (en) {
      await click(sheet, "Item history");
      const journal = sheet.locator("dialog.audit");
      await journal.getByLabel("Technical values", { exact: true }).check();
      await journal.getByLabel(/Maximum SPL · 127/).check();
      await journal.getByLabel("Restoration reason").fill("Restore test");
      await journal.getByRole("button", { name: "Restore selection" }).click();
      await journal.waitFor({ state: "detached" });
      await sheet
        .locator(".metric")
        .filter({ hasText: "127 dB SPL" })
        .waitFor();
    }
    await close(sheet, en ? "Close" : "Fermer");
    if (en) {
      await click(w, "Reset");
      await click(w, "Speakers");
      const reopened = app.waitForEvent("window", { timeout: 5000 });
      await click(w, "View");
      const again = await reopened;
      await again
        .locator(".reading .prose")
        .filter({ hasText: /127\s+dB SPL\s+16/ })
        .waitFor({ timeout: 5000 });
      await close(again, "Close");
    }
    if (!en) {
      await click(w, "EN");
      await w.getByRole("button", { name: "View", exact: true }).waitFor();
    }
  } finally {
    await app.evaluate(({ BrowserWindow }) => {
      for (const win of BrowserWindow.getAllWindows())
        if (win.webContents.getURL().endsWith("#article")) win.destroy();
    });
    await app.close();
  }
}
run(false)
  .then(enrich)
  .then(() => run(true))
  .then(() => console.log("Technical UI FR/EN OK"))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => rmSync(root, { recursive: true, force: true }));
