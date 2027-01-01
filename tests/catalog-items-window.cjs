const { launchElectron } = require("./electron-launch.cjs");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
async function test() {
  const root = mkdtempSync(join(tmpdir(), "gear42-catalog-ui-"));
  const app = await launchElectron({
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
    assert.equal(await form.getByLabel("Nature").inputValue(), "0");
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
    await click("Référentiels");
    await click("Dictionnaire");
    const dictionary = w.locator(".dictionary");
    await dictionary
      .getByRole("button", { name: "Listes", exact: true })
      .click();
    async function addOption(panel, name, code) {
      await panel.getByLabel("Libellé français").fill(name);
      await panel.getByLabel("Code court").fill(code);
      await panel
        .getByRole("button", { name: "Enregistrer", exact: true })
        .click();
      await panel.getByText("Enregistré", { exact: true }).waitFor();
    }
    await dictionary.getByLabel("Autoriser l’ajout depuis la fiche").check();
    await addOption(dictionary, "Connecteurs", "CON");
    await w.keyboard.press("Escape");
    await sheet.getByRole("button", { name: "Modifier", exact: true }).click();
    await sheet.getByRole("tab", { name: "Technique" }).click();
    await sheet.getByText("Ajouter une option commune").click();
    sheet.once("dialog", (dialog) => dialog.accept());
    await addOption(sheet.locator(".dictionary"), "XLR 3", "XLR3");
    await click("Référentiels");
    await click("Dictionnaire");
    await dictionary
      .getByRole("button", { name: "Options", exact: true })
      .click();
    await dictionary.getByRole("button", { name: /XLR 3/ }).waitFor();
    await dictionary
      .getByRole("button", { name: "Propriétés", exact: true })
      .click();
    await dictionary
      .getByRole("combobox", { name: "Type", exact: true })
      .selectOption("choice");
    await dictionary
      .getByLabel("Liste partagée")
      .selectOption({ label: "Connecteurs" });
    await addOption(dictionary, "Entrée", "IN");
    await dictionary
      .getByRole("button", { name: "Unités", exact: true })
      .click();
    await dictionary
      .getByRole("combobox", { name: "Grandeur" })
      .selectOption({ label: "Longueur · mm" });
    await dictionary.getByLabel("Symbole personnalisé").fill("dm");
    await dictionary.getByLabel("Facteur vers").fill("100");
    await dictionary.getByRole("button", { name: "Ajouter l’unité" }).click();
    await dictionary.getByText("Enregistré", { exact: true }).waitFor();
    await dictionary
      .getByRole("button", { name: "Propriétés", exact: true })
      .click();
    await dictionary
      .getByRole("combobox", { name: "Type", exact: true })
      .selectOption("decimal");
    await dictionary
      .getByRole("combobox", { name: "Grandeur" })
      .selectOption({ label: "Longueur · mm" });
    await dictionary.getByText("Essayer la mesure").click();
    await dictionary
      .getByRole("combobox", { name: "Unité de saisie" })
      .selectOption({ label: "in" });
    await dictionary.getByLabel("Valeur", { exact: true }).fill("34");
    await dictionary.locator("output").getByText("863,6 mm").waitFor();
    await dictionary
      .getByRole("combobox", { name: "Convertir en" })
      .selectOption({ label: "dm" });
    await dictionary.locator("output").getByText("8,636 dm").waitFor();
    const formula = dictionary
      .locator("details")
      .filter({ has: w.locator("summary", { hasText: /^Calcul$/ }) })
      .last();
    await formula.locator("summary").first().click();
    await formula.locator("select").first().selectOption("expression");
    await formula
      .getByLabel("Opération", { exact: true })
      .selectOption("constant");
    await formula.getByLabel("Constante", { exact: true }).fill("2");
    await formula
      .locator(".expression select")
      .last()
      .selectOption({ label: "dm" });
    await formula.locator("select").last().selectOption({ index: 1 });
    await formula.locator("output").getByText("200", { exact: true }).waitFor();
    await formula.locator("select").first().selectOption("");
    await addOption(dictionary, "Diapason", "SCALE");
    await w.keyboard.press("Escape");
    const units = sheet.getByLabel("Unité d’impédance");
    await units.selectOption({ label: "kΩ" });
    await sheet.getByLabel("Impédance (kΩ)", { exact: true }).fill("0,01200");
    await sheet
      .locator("summary")
      .filter({ hasText: "Ajouter une option commune" })
      .click();
    await sheet
      .getByRole("button", { name: "Enregistrer", exact: true })
      .click();
    await sheet.getByText("12 Ω", { exact: true }).waitFor();
    await sheet.getByRole("button", { name: "Modifier", exact: true }).click();
    await sheet.getByRole("tab", { name: "Technique" }).click();
    assert.equal(
      await sheet.getByLabel("Impédance (kΩ)", { exact: true }).inputValue(),
      "0,01200",
    );
    await units.selectOption({ label: "Ω" });
    await sheet.getByRole("button", { name: /Corriger l’unité/ }).click();
    assert.equal(
      await sheet.getByLabel("Impédance (Ω)", { exact: true }).inputValue(),
      "0,01200",
    );
    await sheet
      .getByRole("button", { name: "Enregistrer", exact: true })
      .click();
    await sheet.getByText("0,012 Ω", { exact: true }).waitFor();
    await click("Référentiels");
    await click("Nomenclature");
    const rules = w.locator(".registry-body.nomenclature");
    await rules.getByLabel("Famille cible").selectOption({ label: "Backline" });
    await rules.getByRole("button", { name: "Impédance", exact: true }).click();
    await rules.getByLabel("Affectation").selectOption("exclude");
    w.once("dialog", (d) => d.accept());
    await click("Appliquer la règle");
    await rules.getByText("Enregistré", { exact: true }).waitFor();
    await w.keyboard.press("Escape");
    const action = (name) =>
      sheet.getByRole("button", { name, exact: true }).click();
    const move = async () => {
      await action("Modifier");
      await sheet.getByRole("tab", { name: "Identification" }).click();
      await sheet
        .getByLabel("Famille principale", { exact: true })
        .selectOption({ label: "Backline" });
      await sheet.getByText("Aperçu du reclassement").waitFor();
      await sheet
        .locator(".rule-preview")
        .getByText(/Exclue/)
        .waitFor();
    };
    await move();
    sheet.once("dialog", (d) => d.accept());
    await action("Annuler");
    await move();
    await sheet.getByLabel(/Conserver comme secondaire/).check();
    await action("Enregistrer");
    await sheet.getByRole("tab", { name: "Technique" }).click();
    const historicalImpedance = sheet
      .locator(".tech-group")
      .filter({ hasText: "Exceptions" })
      .locator(".answer-property")
      .filter({ hasText: "Impédance" });
    await historicalImpedance.waitFor();
    assert.match(await historicalImpedance.innerText(), /0,012\s*Ω/);
    await sheet.locator("summary").filter({ hasText: "Nomenclature" }).click();
    await sheet.getByRole("button", { name: "Exceptions uniquement" }).click();
    await sheet
      .locator(".rule-preview")
      .getByText(/Exclue/)
      .waitFor();
    console.log("Catalog, dictionary, measures and reclassification UI OK");
  } catch (error) {
    for (const page of app.windows()) {
      const cancel = page
        .getByRole("button", { name: "Annuler", exact: true })
        .first();
      if (await cancel.isVisible()) {
        page.once("dialog", (d) => d.accept());
        await cancel.click({ timeout: 1500 }).catch(() => {});
      }
    }
    throw error;
  } finally {
    await app.close();
    rmSync(root, { recursive: true, force: true });
  }
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
