const { _electron } = require("playwright-core");
const assert = require("node:assert/strict");
const { mkdtempSync, readFileSync, rmSync, existsSync } = require("node:fs");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { parseCsv, writeCsv } = require("../dist/desktop/catalog-csv");

async function run() {
  const root = mkdtempSync(join(tmpdir(), "gear42-csv-ui-"));
  const app = await _electron.launch({
    args: ["--user-data-dir=" + join(root, "profile"), "."],
    timeout: 12000,
  });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(6000);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.locator("input").fill("CSV UI");
    await click("Créer la démo");
    await click("Échanges CSV");
    const exportedPath = join(root, "catalog.csv");
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    }, exportedPath);
    page.on("dialog", (dialog) => dialog.accept());
    await click("Exporter le catalogue");
    await page.getByRole("status").getByText("CSV enregistré.").waitFor();
    assert.ok(existsSync(exportedPath));
    const exported = parseCsv(readFileSync(exportedPath, "utf8"));
    assert.ok(exported.rows.some((row) => row[0] === "'DEMO-001"));
    const family = exported.rows[0][exported.headers.indexOf("family_id")];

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
    await click("Choisir un CSV et prévisualiser");
    await page.getByText("Aperçu · import.csv", { exact: true }).waitFor();
    await page.getByText("Création · 1", { exact: true }).waitFor();
    await page.getByText("Modification · 1", { exact: true }).waitFor();
    await click("Appliquer les lignes valides");
    await page
      .getByRole("status")
      .getByText(/Import enregistré/)
      .waitFor();
    await click("Fermer");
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
