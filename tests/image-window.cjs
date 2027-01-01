const { launchElectron, catalogRoot } = require("./electron-launch.cjs");
const assert = require("node:assert/strict");
const { mkdtempSync, readFileSync, rmSync } = require("node:fs");
const { join } = require("node:path");
async function run() {
  const root = mkdtempSync(join(require("node:os").tmpdir(), "gear42-pdf-"));
  const { SQLite } = require("../dist/desktop/sqlite"),
    { Service } = require("../dist/desktop/service");
  const repo = new SQLite(catalogRoot(root));
  const service = new Service(repo),
    c = service.create("Test PDF"),
    a = c.articles[0],
    p = a.answers[0].property;
  service.update(a.id, {
    ...a,
    answers: [],
    nomenclature: {
      token: c.token,
      changes: {
        [p]: {
          property: p,
          mode: "add",
          settings: { requirement: "expected" },
        },
      },
    },
  });
  repo.close();
  const app = await launchElectron({
    args: ["--user-data-dir=" + root, "."],
    timeout: 12000,
  });
  try {
    const w = await app.firstWindow();
    w.setDefaultTimeout(6000);
    const click = (page, name) =>
      page.getByRole("button", { name, exact: true }).click();
    await w.locator("select").first().selectOption({ label: "Test PDF" });
    await click(w, "Enceintes");
    await w.getByRole("button", { name: /^Filtres/ }).click();
    const quality = w.getByLabel("À traiter", { exact: true });
    await quality.selectOption("enrich");
    const pending = app.waitForEvent("window", { timeout: 6000 });
    await click(w, "Consulter");
    const sheet = await pending;
    sheet.setDefaultTimeout(6000);
    const tab = (name) => sheet.getByRole("tab", { name, exact: true }).click();
    const fs = require("node:fs");
    const file = join(root, "example.png");
    fs.copyFileSync(
      join(__dirname, "../resources/branding/gear42-light.png"),
      file,
    );
    await app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [file],
      });
    }, file);
    const spl = sheet.getByLabel("SPL maximal (dB SPL)", { exact: true });
    await spl.waitFor();
    assert.equal(await spl.inputValue(), "");
    await spl.fill("126");
    await tab("Identification");
    await quality.selectOption("photo");
    await click(sheet, "Choisir une image");
    await sheet.getByLabel("Crédit", { exact: true }).fill("Atelier fictif");
    await sheet
      .getByLabel("Diffusion", { exact: true })
      .selectOption("allowed");
    await click(sheet, "Enregistrer");
    await sheet.locator("header img.main-image").waitFor();
    fs.renameSync(file, file + ".moved");
    await w.locator(".catalog-row").first().waitFor({ state: "detached" });
    await quality.selectOption("review");
    await w.locator(".catalog-row img").first().waitFor();
    await quality.selectOption("");
    await sheet.close();
    const opened = app.waitForEvent("window", { timeout: 6000 });
    await click(w, "Consulter");
    const next = await opened;
    next.setDefaultTimeout(6000);
    await next.locator("header img.main-image").waitFor();
    await click(next, "Modifier");
    await click(next, "Retirer l’image");
    next.once("dialog", (d) => d.accept());
    await click(next, "Annuler");
    await next.locator("header img.main-image").waitFor();
    await click(next, "PDF interne · Brouillon · R3");
    await next.getByLabel("Illustration PDF").selectOption("required");
    await next.frameLocator("iframe").getByText("Atelier fictif").waitFor();
    const path = join(process.env.GEAR42_PREVIEW || root, "image.pdf");
    await app.evaluate(({ dialog }, filePath) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath });
    }, path);
    await click(next, "Enregistrer le PDF interne");
    await next.getByText("PDF interne enregistré", { exact: true }).waitFor();
    assert.equal(readFileSync(path).subarray(0, 5).toString(), "%PDF-");
    await click(next, "Modifier");
    await next.getByLabel("Diffusion", { exact: true }).selectOption("denied");
    await click(next, "Enregistrer");
    await click(next, "PDF interne · Brouillon · R4");
    await next.getByLabel("Illustration PDF").selectOption("required");
    assert(
      await next
        .getByRole("button", { name: "Enregistrer le PDF interne" })
        .isDisabled(),
    );
    await next.getByLabel("Illustration PDF").selectOption("auto");
    await app.evaluate(
      ({ dialog }, filePath) => {
        dialog.showSaveDialog = async () => ({ canceled: false, filePath });
      },
      join(process.env.GEAR42_PREVIEW || root, "denied.pdf"),
    );
    await click(next, "Enregistrer le PDF interne");
    await next.getByText("PDF interne enregistré", { exact: true }).waitFor();
    await click(next, "Modifier");
    await tabNext("Présentation");
    await click(next, "Aperçu public");
    assert.equal(await next.locator(".report img").count(), 0);
    async function tabNext(name) {
      await next.getByRole("tab", { name, exact: true }).click();
    }
    console.log("Image + PDF OK");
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
