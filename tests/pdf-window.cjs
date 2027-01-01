const { launchElectron } = require("./electron-launch.cjs");
const assert = require("node:assert/strict");
const { mkdtempSync, readFileSync, rmSync, existsSync } = require("node:fs");
const { join } = require("node:path");
async function run() {
  const root = mkdtempSync(join(require("node:os").tmpdir(), "gear42-pdf-"));
  const app = await launchElectron({
    args: ["--user-data-dir=" + root, "."],
    timeout: 12000,
  });
  try {
    const w = await app.firstWindow();
    w.setDefaultTimeout(6000);
    const click = (page, name) =>
      page.getByRole("button", { name, exact: true }).click();
    await w.locator("input").fill("Test PDF");
    await click(w, "Créer la démo");
    await click(w, "Enceintes");
    const pending = app.waitForEvent("window", { timeout: 6000 });
    await click(w, "Consulter");
    const sheet = await pending;
    sheet.setDefaultTimeout(6000);
    const tab = (name) => sheet.getByRole("tab", { name, exact: true }).click();
    await tab("Technique");
    await click(sheet, "Modifier");
    await sheet
      .getByText("Proposer depuis un extrait", { exact: true })
      .click();
    await sheet
      .getByLabel("Source de l’extrait")
      .fill("Fournisseur fictif · page 4");
    await sheet
      .getByLabel("Extrait fournisseur")
      .fill("SPL maximal : 127 dB SPL");
    await click(sheet, "Accepter dans le brouillon");
    assert.equal(
      await sheet.getByLabel("SPL maximal (dB SPL)").inputValue(),
      "127",
    );
    await click(sheet, "Enregistrer");
    await sheet
      .getByRole("button", { name: "Modifier", exact: true })
      .waitFor();
    await tab("Vue d’ensemble");
    await click(sheet, "PDF interne · Brouillon · R2");
    await sheet
      .frameLocator("iframe")
      .getByText(/127\s+dB SPL/)
      .first()
      .waitFor();
    await sheet
      .frameLocator("iframe")
      .getByText("12 kg", { exact: true })
      .first()
      .waitFor();
    await sheet
      .frameLocator("iframe")
      .getByText("Dimensions (L × H × P)", { exact: true })
      .waitFor();
    const path = join(root, "sheet.pdf");
    const destination = (file) =>
      app.evaluate(({ dialog }, file) => {
        dialog.showSaveDialog = async () => ({
          canceled: !file,
          filePath: file,
        });
      }, file);
    assert.equal(
      await sheet.evaluate(() =>
        window.gear.internalPDF({ revision: 1, lang: "fr", token: "stale" }),
      ),
      "stale",
    );
    await destination("");
    await click(sheet, "Enregistrer le PDF interne");
    await sheet
      .getByRole("button", { name: "Enregistrer le PDF interne", exact: true })
      .waitFor();
    assert(!existsSync(path));
    for (const lang of ["fr", "en"]) {
      await destination(path);
      await sheet.getByLabel("Langue du PDF").selectOption(lang);
      await click(sheet, "Enregistrer le PDF interne");
      await sheet
        .getByText("PDF interne enregistré", { exact: true })
        .waitFor({ timeout: 12000 });
      const data = readFileSync(path);
      assert.equal(data.subarray(0, 5).toString(), "%PDF-");
      const output =
        process.env.GEAR42_RECIPE_EXPORTS || process.env.GEAR42_PREVIEW;
      if (output)
        require("node:fs").writeFileSync(
          join(output, "gear42-" + lang + ".pdf"),
          data,
        );
    }
    await sheet
      .getByRole("button", { name: "PDF interne · Brouillon · R2" })
      .waitFor();
    await tab("Technique");
    await click(sheet, "Modifier");
    const openAssist = () => sheet.locator(".assist summary").click();
    await openAssist();
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [file],
      });
    }, path);
    await click(sheet, "Lire un fichier fournisseur");
    await sheet
      .locator(".assist section")
      .filter({ hasText: "sheet.pdf" })
      .first()
      .waitFor({ timeout: 12000 });
    const text = sheet.getByLabel("Extrait fournisseur"),
      source = sheet.getByLabel("Source de l’extrait");
    await text.fill("Impédance : 0,008 kΩ");
    await source.fill("Source A");
    await sheet
      .locator(".assist section")
      .filter({ hasText: "Équivalente" })
      .waitFor();
    await click(sheet, "Accepter dans le brouillon");
    await text.fill("SPL maximal : 126 dB SPL");
    await click(sheet, "Extraire localement dans le brouillon");
    await source.fill("Source B");
    await text.fill("SPL maximal : 129 dB SPL");
    const first = sheet
      .locator(".assist section")
      .filter({ hasText: "126 dB SPL" });
    const second = sheet
      .locator(".assist section")
      .filter({ hasText: "129 dB SPL" });
    assert(
      await first
        .getByRole("button", { name: "Accepter dans le brouillon" })
        .isDisabled(),
    );
    await first.getByLabel("Motif").fill("Essai confirmé");
    await click(first, "Accepter dans le brouillon");
    await click(second, "Différer");
    await click(sheet, "Enregistrer");
    await click(sheet, "Modifier");
    await openAssist();
    await sheet
      .locator(".assist section")
      .filter({ hasText: "Source B" })
      .waitFor();
    await click(sheet, "Refuser");
    await click(sheet, "Enregistrer");
    await sheet
      .getByRole("button", { name: "Modifier", exact: true })
      .waitFor();
    const revisions = await sheet.evaluate(() => window.gear.history());
    assert.equal(revisions[0].enrichment[0].action, "reject");
    assert.equal(
      revisions[1].enrichment[1].alternatives[0].line,
      "SPL maximal : 129 dB SPL",
    );
    assert.equal(revisions[1].after.impedance, 8);
    assert.equal(revisions[1].after.impedanceInput.text, "0,008");
    assert.equal(revisions[1].after.answers[0].cells[0].text, "126");
    const csv = join(root, "source.csv");
    require("node:fs").writeFileSync(
      csv,
      "X8i;SPL maximal;121;dB SPL\nX8;SPL maximal;125;dB SPL",
    );
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [file],
      });
    }, csv);
    await click(sheet, "Modifier");
    await openAssist();
    await click(sheet, "Lire un fichier fournisseur");
    const card = sheet
      .locator(".assist section:not(.document-enrichment)")
      .filter({ hasText: "125 dB SPL" });
    await card.waitFor();
    assert.equal(
      await sheet.locator(".assist section:not(.document-enrichment)").count(),
      1,
    );
    await card.getByLabel("Correction avec unité").fill("124 dB SPL");
    await card.getByLabel("Motif").fill("Erratum fournisseur");
    await click(card, "Corriger dans le brouillon");
    await click(sheet, "Enregistrer");
    await sheet
      .getByRole("button", { name: "Modifier", exact: true })
      .waitFor();
    const latest = await sheet.evaluate(
      async () => (await window.gear.history())[0],
    );
    assert.equal(latest.enrichment[0].position, "L2");
    assert.equal(latest.enrichment[0].action, "correct");
    assert.equal(latest.after.answers[0].cells[0].text, "124");
    console.log("Internal PDF FR/EN and supplier evidence OK");
  } finally {
    await app.evaluate(({ BrowserWindow }) => {
      for (const win of BrowserWindow.getAllWindows())
        if (win.webContents.getURL().endsWith("#article")) win.destroy();
    });
    await app.close();
    rmSync(root, { recursive: true, force: true });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
