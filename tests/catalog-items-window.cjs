const { _electron } = require("playwright-core");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
async function test() {
  const root = mkdtempSync(join(tmpdir(), "gear42-catalog-ui-"));
  const app = await _electron.launch({
    args: ["--user-data-dir=" + root, "."],
    timeout: 12000,
  });
  try {
    const w = await app.firstWindow();
    w.setDefaultTimeout(5000);
    const click = (name) =>
      w.getByRole("button", { name, exact: true }).click();
    await w.locator("input").fill("Articles");
    await click("Créer la démo");
    await click("Enceintes");
    await click("+ Article");
    const form = w.locator(".new-item");
    await form.getByLabel("Désignation française").fill("Essai");
    const code = form.locator(".item-code input");
    assert.equal(await code.inputValue(), "000003");
    await code.fill("DEMO-001");
    assert.equal(
      await form.getByRole("button", { name: "Créer et ouvrir" }).isDisabled(),
      true,
    );
    await code.fill("CUSTOM");
    await form.getByLabel("Modèle").fill("M42");
    assert.equal(await code.inputValue(), "CUSTOM");
    await click("Annuler");
    await click("Dupliquer");
    assert.equal(await code.inputValue(), "000003");
    async function create() {
      const pending = app.waitForEvent("window", { timeout: 5000 });
      await click("Créer et ouvrir");
      const sheet = await pending;
      sheet.setDefaultTimeout(4500);
      await sheet.locator(".article-sheet").waitFor();
      return sheet;
    }
    const sheet = await create();
    await sheet.getByText("000003", { exact: true }).first().waitFor();
    await click("+ Article");
    await form.getByLabel("Désignation française").fill("Autre");
    assert.equal(await code.inputValue(), "000004");
    const other = await create();
    await other.getByText("000004", { exact: true }).first().waitFor();
    // A saved family change must immediately update both catalog branches.
    await other.getByRole("button", { name: "Modifier", exact: true }).click();
    await other
      .getByRole("combobox", { name: "Famille principale" })
      .selectOption({ label: "Backline" });
    await other
      .getByRole("button", { name: "Enregistrer", exact: true })
      .click();
    const moved = w.getByLabel("Sélectionner 000004");
    await moved.waitFor({ state: "detached" });
    await w.getByLabel("Sélectionner 000003").waitFor();
    await click("Backline");
    await moved.waitFor();
    await click("Toutes");
    for (const code of ["000003", "000004"])
      await w.getByLabel("Sélectionner " + code).check();
    w.once("dialog", (d) => d.accept());
    await click("Archiver (2)");
    await click("Archives");
    await w.getByLabel("Sélectionner 000004").waitFor();
    assert.equal(await w.locator(".catalog-row").count(), 2);
    w.once("dialog", (d) => d.accept());
    await click("Désarchiver");
    await w.locator(".catalog-row").nth(1).waitFor({ state: "detached" });
    await click("Enceintes");
    await w.locator(".catalog-row").nth(1).waitFor();
    assert.equal(await w.locator(".catalog-row").count(), 2);
    console.log("Catalog item UI OK");
  } finally {
    await app.close();
    rmSync(root, { recursive: true, force: true });
  }
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
