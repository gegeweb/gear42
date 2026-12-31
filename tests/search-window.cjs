const { launchElectron } = require("./electron-launch.cjs");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
async function test() {
  const root = mkdtempSync(join(tmpdir(), "gear42-search-ui-"));
  const app = await launchElectron({
    args: ["--user-data-dir=" + root, "."],
    timeout: 12000,
  });
  try {
    const w = await app.firstWindow();
    w.setDefaultTimeout(4500);
    const click = (name) =>
      w.getByRole("button", { name, exact: true }).click();
    await w.locator("input").fill("Recherche");
    await click("Créer la démo");
    const search = w.getByLabel("Rechercher des articles");
    const rows = w.locator(".catalog-row");
    await search.fill("bass");
    await search.fill("Acou X8");
    await rows.filter({ hasText: "DEMO-001" }).waitFor();
    assert.equal(await rows.count(), 1);
    await click("Filtres");
    await w.getByLabel("Statut interne").selectOption("0");
    await w.getByText("Aucun résultat", { exact: true }).waitFor();
    await click("Réinitialiser");
    await rows.nth(1).waitFor();
    await search.fill("004587");
    await rows.filter({ hasText: "Studio 42" }).waitFor();
    assert.equal(await rows.count(), 1);
    const pending = app.waitForEvent("window", { timeout: 4500 });
    await click("Consulter");
    const sheet = await pending;
    sheet.setDefaultTimeout(4500);
    const press = (name) =>
      sheet.getByRole("button", { name, exact: true }).click();
    await press("Modifier");
    await sheet.locator("summary").filter({ hasText: "Codes-barres" }).click();
    await press("+ Générer avec 000001");
    await press("Enregistrer");
    await sheet
      .getByRole("button", { name: "Modifier", exact: true })
      .waitFor();
    await sheet.close();
    await click("Code-barres / QR");
    await w.getByText("Aucun résultat", { exact: true }).waitFor();
    await search.fill("000001");
    await rows.filter({ hasText: "QR Code" }).waitFor();
    await search.fill("00000");
    await w.getByText("Aucun résultat", { exact: true }).waitFor();
    await click("Réinitialiser");
    await click("Reconstruire l’index");
    await w.getByText("Index reconstruit").waitFor();
    await search.fill("bass");
    await rows.filter({ hasText: "DEMO-002" }).waitFor();
    w.once("dialog", (d) => d.accept());
    await click("Archiver");
    await w.getByText("Aucun résultat", { exact: true }).waitFor();
    await click("Archives");
    await rows.filter({ hasText: "DEMO-002" }).waitFor();
    await click("EN");
    await w.getByLabel("Search items").waitFor();
    assert.equal(await rows.count(), 1);
    console.log("Search UI OK");
  } finally {
    await app.close();
    rmSync(root, { recursive: true, force: true });
  }
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
