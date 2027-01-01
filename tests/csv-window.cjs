const { launchElectron } = require("./electron-launch.cjs");
const assert = require("node:assert/strict");
const {
  mkdtempSync,
  readFileSync,
  rmSync,
  existsSync,
  mkdirSync,
} = require("node:fs");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { parseCsv, writeCsv } = require("../dist/desktop/catalog-csv");
const { readXlsx, writeXlsx } = require("../dist/desktop/xlsx");

async function run() {
  const root = mkdtempSync(join(tmpdir(), "gear42-csv-ui-"));
  const launch = () =>
    launchElectron({
      args: ["--user-data-dir=" + join(root, "profile"), "."],
      timeout: 12000,
    });
  let app = await launch();
  try {
    let page = await app.firstWindow();
    let mainPage = page;
    await page.bringToFront();
    await page.waitForFunction(() => document.hasFocus());
    page.setDefaultTimeout(6000);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    async function openExchangeMenu(id) {
      const opened = app.waitForEvent("window");
      await app.evaluate(({ Menu }, itemId) => {
        const item = Menu.getApplicationMenu()?.getMenuItemById(itemId);
        if (!item) throw new Error("Exchange menu item is missing");
        item.click();
      }, id);
      page = await opened;
      page.setDefaultTimeout(6000);
      page.on("dialog", (dialog) => dialog.accept());
      assert.notEqual(page, mainPage);
      const nativeWindow = await app.evaluate(({ BrowserWindow }) => {
        const child = BrowserWindow.getAllWindows().find((window) =>
          window.webContents.getURL().includes("#exchange"),
        );
        if (!child) throw new Error("Exchange window was not found");
        return {
          title: child.getTitle(),
          resizable: child.isResizable(),
        };
      });
      assert.equal(nativeWindow.title, "Échanges de données — Gear42");
      assert.equal(nativeWindow.resizable, true);
      const exchangeDialog = page.locator(".catalog-csv");
      await exchangeDialog.waitFor();
      const previewDir = process.env.GEAR42_PREVIEW;
      if (previewDir) {
        mkdirSync(previewDir, { recursive: true });
        await page.screenshot({
          path: join(previewDir, "exchange-csv-fr-dark.png"),
        });
      }
      const initialWidth = await exchangeDialog.evaluate((element) => ({
        dialog: element.getBoundingClientRect().width,
        viewport: window.innerWidth,
      }));
      assert.ok(initialWidth.dialog > initialWidth.viewport * 0.85);
      await app.evaluate(({ BrowserWindow }) => {
        BrowserWindow.getAllWindows()
          .find((window) => window.webContents.getURL().includes("#exchange"))
          ?.setSize(960, 720);
      });
      const narrowWidth = await exchangeDialog.evaluate((element) => ({
        dialog: element.getBoundingClientRect().width,
        viewport: window.innerWidth,
      }));
      assert.ok(narrowWidth.dialog > narrowWidth.viewport * 0.85);
      if (previewDir) {
        await page.screenshot({
          path: join(previewDir, "exchange-csv-fr-dark-resized.png"),
        });
      }
    }
    async function closeExchange() {
      const exchangePage = page;
      const closed = exchangePage.waitForEvent("close", { timeout: 10000 });
      await exchangePage
        .getByRole("button", { name: "Fermer", exact: true })
        .click()
        .catch((error) => {
          if (!exchangePage.isClosed()) throw error;
        });
      await closed;
      page = mainPage;
    }
    await page.locator("input").fill("CSV UI");
    await click("Créer la démo");
    const exportedPath = join(root, "catalog.csv");
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    }, exportedPath);
    await openExchangeMenu("export-csv");
    await page.getByRole("status").getByText("CSV enregistré.").waitFor();
    assert.ok(existsSync(exportedPath));
    const exported = parseCsv(readFileSync(exportedPath, "utf8"));
    assert.ok(exported.rows.some((row) => row[0] === "'DEMO-001"));
    const family = exported.rows[0][exported.headers.indexOf("family_id")];

    const xlsxPath = join(root, "catalog.xlsx");
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    }, xlsxPath);
    await closeExchange();
    await openExchangeMenu("export-xlsx");
    await page
      .getByRole("status")
      .getByText("Classeur XLSX enregistré.")
      .waitFor();
    assert.equal(readFileSync(xlsxPath).subarray(0, 2).toString(), "PK");
    const xlsxBook = await readXlsx(readFileSync(xlsxPath));
    assert.equal(xlsxBook.sheets[0].rows[0][0], "code");
    const completePath = join(root, "catalog-complete.xlsx");
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    }, completePath);
    await click("Exporter toutes les tables en XLSX");
    await page
      .getByRole("status")
      .getByText("Classeur complet XLSX enregistré.")
      .waitFor();
    assert.deepEqual(
      (await readXlsx(readFileSync(completePath))).sheets.map(
        (sheet) => sheet.name,
      ),
      ["Manifest", "Articles", "Answers", "Presentation", "Images"],
    );
    await app.evaluate(({ dialog }, directory) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [directory],
      });
    }, root);
    await click("Exporter toutes les tables en CSV");
    await page
      .getByRole("status")
      .getByText("Ensemble CSV complet enregistré.")
      .waitFor();
    const { readdirSync } = require("node:fs");
    const bundleDirectory = join(
      root,
      readdirSync(root).find((name) => name.startsWith("Gear42-complete-")),
    );
    const articleCsvPath = join(bundleDirectory, "Articles.csv");
    const completeCsv = parseCsv(
      readFileSync(articleCsvPath, "utf8").replace(/^\uFEFF/, ""),
    );
    completeCsv.rows[0][completeCsv.headers.indexOf("name")] =
      "Nom issu de l’ensemble CSV";
    require("node:fs").writeFileSync(
      articleCsvPath,
      "\uFEFF" + writeCsv(completeCsv),
    );
    await app.evaluate(({ dialog }, directory) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [directory],
      });
    }, bundleDirectory);
    await click("Choisir un ensemble CSV et prévisualiser");
    await page
      .getByText("Aperçu · " + require("node:path").basename(bundleDirectory), {
        exact: true,
      })
      .waitFor();
    await page.getByText("Modification · 1", { exact: true }).waitFor();
    await click("Appliquer les lignes valides");
    await page
      .getByRole("status")
      .getByText(/Import enregistré/)
      .waitFor();
    const completeBook = await readXlsx(readFileSync(completePath));
    const articlesSheet = completeBook.sheets.find(
      (sheet) => sheet.name === "Articles",
    );
    articlesSheet.rows[1][3] = "Nom modifié par XLSX complet";
    require("node:fs").writeFileSync(
      completePath,
      await writeXlsx(
        completeBook.sheets.map((sheet) => ({
          name: sheet.name,
          rows: sheet.rows,
        })),
      ),
    );
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [filePath],
      });
    }, completePath);
    await closeExchange();
    await openExchangeMenu("import-xlsx");
    await page
      .getByText("Aperçu · catalog-complete.xlsx", { exact: true })
      .waitFor();
    await page.getByText("Modification · 1", { exact: true }).waitFor();
    await click("Appliquer les lignes valides");
    await page
      .getByRole("status")
      .getByText(/Import enregistré · 0 création\(s\), 1 modification\(s\)/)
      .waitFor();

    const supplierPath = join(root, "supplier-fixture.csv");
    require("node:fs").writeFileSync(
      supplierPath,
      "code;name\r\nDEMO-001;Nom fournisseur\r\n",
    );
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [filePath],
      });
    }, supplierPath);
    await click("Choisir un fichier fournisseur CSV");
    await page
      .getByText("supplier-fixture.csv · 1 lignes", { exact: true })
      .waitFor();
    await page.getByLabel("Nom du profil").fill("Fournisseur fixture");
    await page.getByLabel("Séparateur fournisseur").selectOption(";");
    await click("Enregistrer le profil");
    await page
      .getByRole("status")
      .getByText("Profil fournisseur enregistré sur cet appareil.")
      .waitFor();
    const savedProfiles = await page.evaluate(() =>
      Object.entries(localStorage).filter(([key]) =>
        key.startsWith("gear42.supplierProfiles."),
      ),
    );
    assert.equal(savedProfiles.length, 1);
    assert.equal(
      JSON.parse(savedProfiles[0][1])[0].name,
      "Fournisseur fixture",
    );
    assert.equal(JSON.parse(savedProfiles[0][1])[0].delimiter, ";");
    await click("Prévisualiser l’enrichissement");
    await page.getByText("Modification · 1", { exact: true }).waitFor();
    await page.getByLabel("Valeur corrigée name").fill("Nom corrigé par revue");
    await click("Appliquer les lignes valides");
    await page
      .getByRole("status")
      .getByText(/Import enregistré/)
      .waitFor();
    await app.close();
    app = await launch();
    page = await app.firstWindow();
    mainPage = page;
    page.setDefaultTimeout(6000);
    await page.getByLabel("Catalogue").selectOption({ label: "CSV UI" });
    await openExchangeMenu("exchange-open");
    await page
      .getByLabel("Profil fournisseur enregistré")
      .selectOption("Fournisseur fixture");
    for (const outcome of ["reject", "defer"]) {
      await app.evaluate(({ dialog }, filePath) => {
        dialog.showOpenDialog = async () => ({
          canceled: false,
          filePaths: [filePath],
        });
      }, supplierPath);
      await click("Choisir un fichier fournisseur CSV");
      await click("Prévisualiser l’enrichissement");
      await page.getByText("Modification · 1", { exact: true }).waitFor();
      await page.getByLabel("Inclure name").uncheck();
      await page.getByLabel("Décision name").selectOption(outcome);
      await click("Appliquer les lignes valides");
      await page
        .getByRole("status")
        .getByText(/Import enregistré/)
        .waitFor();
    }
    xlsxBook.sheets[0].rows[1][1] = "X8 XLSX modifiée";
    require("node:fs").writeFileSync(
      xlsxPath,
      await writeXlsx(
        xlsxBook.sheets.map((sheet) => ({
          name: sheet.name,
          rows: sheet.rows,
        })),
      ),
    );
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [filePath],
      });
    }, xlsxPath);
    await click("Choisir un XLSX et prévisualiser");
    await page.getByText("Aperçu · catalog.xlsx", { exact: true }).waitFor();
    await page.getByText("Modification · 1", { exact: true }).waitFor();
    await click("Appliquer les lignes valides");
    await page
      .getByRole("status")
      .getByText(/Import enregistré · 0 création\(s\), 1 modification\(s\)/)
      .waitFor();

    const legacyPath = join(root, "legacy-as-xlsx.xlsx");
    require("node:fs").writeFileSync(
      legacyPath,
      Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
    );
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [filePath],
      });
    }, legacyPath);
    await click("Choisir un XLSX et prévisualiser");
    await page
      .getByRole("alert")
      .getByText("Classeur XLSX invalide ou non pris en charge.")
      .waitFor();

    const importPath = join(root, "import.csv");
    const importSource = writeCsv({
      headers: ["code", "name", "family_id", "net_kg"],
      rows: [
        ["DEMO-001", "X8 importée", "", "0"],
        ["CSV-UI-NEW", "Nouvel article fictif", family, ""],
      ],
    });
    require("node:fs").writeFileSync(importPath, importSource);
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [filePath],
      });
    }, importPath);
    await closeExchange();
    await openExchangeMenu("import-csv");
    await page.getByText("Aperçu · import.csv", { exact: true }).waitFor();
    await page.getByText("Création · 1", { exact: true }).waitFor();
    await page.getByText("Modification · 1", { exact: true }).waitFor();
    await click("Appliquer les lignes valides");
    await page
      .getByRole("status")
      .getByText(/Import enregistré/)
      .waitFor();
    await closeExchange();
    await page
      .locator(".catalog-row")
      .filter({ hasText: "DEMO-001" })
      .locator("button")
      .click();
    await page.getByText("X8 importée", { exact: true }).waitFor();
    assert.match(
      await page
        .locator(".catalog-row")
        .filter({ hasText: "CSV-UI-NEW" })
        .innerText(),
      /Nouvel article fictif/,
    );
    console.log("CSV native dialogs, preview, confirmation and import UI OK");
  } finally {
    await app.close();
    rmSync(root, { recursive: true, force: true });
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
