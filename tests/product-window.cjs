const { launchElectron, catalogRoot } = require("./electron-launch.cjs");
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
    const previewDir = process.env.GEAR42_PREVIEW;
    if (previewDir)
      await w.screenshot({
        path: join(previewDir, "qualification-accueil.png"),
      });
    const click = (page, name) =>
      page.getByRole("button", { name, exact: true }).click();
    await w.locator("input").fill("Test PDF");
    await click(w, "Créer la démo");
    await click(w, "Enceintes");
    await w.getByRole("button", { name: "Consulter", exact: true }).waitFor();
    if (previewDir)
      await w.screenshot({ path: join(previewDir, "article-catalogue.png") });
    const pending = app.waitForEvent("window", { timeout: 6000 });
    await click(w, "Consulter");
    const sheet = await pending;
    sheet.setDefaultTimeout(6000);
    await sheet.locator(".article-sheet").waitFor();
    const overviewText = await sheet.locator(".summary").innerText();
    assert.match(overviewText, /Marque\s+L-Acoustics/);
    assert.match(overviewText, /Modèle\s+X8/);
    assert.match(overviewText, /Dimensions de l’article[\s\S]*×[\s\S]*mm/);
    const initialState = await sheet.evaluate(() => window.gear.current());
    const initialArticle = initialState.catalog.articles.find(
      (article) => article.id === initialState.article,
    );
    assert.ok(initialArticle);
    if (initialArticle.net_kg !== null)
      await sheet
        .locator(".summary")
        .getByText(
          Number(initialArticle.net_kg).toLocaleString(
            initialState.catalog.locale,
            { maximumSignificantDigits: 15 },
          ) + " kg",
          { exact: true },
        )
        .waitFor();
    await sheet.getByRole("tab", { name: "Technique", exact: true }).click();
    assert.doesNotMatch(
      await sheet.locator(".tech").innerText(),
      /Dimensions identiques en utilisation/,
    );
    await sheet
      .getByRole("tab", { name: "Vue d’ensemble", exact: true })
      .click();
    if (previewDir)
      await sheet.screenshot({
        path: join(previewDir, "article-consultation.png"),
      });
    if (previewDir) {
      await sheet.getByRole("tab", { name: "Technique", exact: true }).click();
      await sheet.screenshot({
        path: join(previewDir, "physique-consultation.png"),
      });
      await sheet
        .getByRole("tab", { name: "Vue d’ensemble", exact: true })
        .click();
    }
    await sheet
      .getByRole("button", { name: "Enrichir la fiche", exact: true })
      .waitFor();
    await click(sheet, "Modifier");
    await sheet.getByRole("tab", { name: "Technique", exact: true }).click();
    const accent = await sheet
      .locator(".physical-same input")
      .evaluate((input) => {
        const probe = document.createElement("span");
        probe.style.color = "var(--accent)";
        document.querySelector("main").append(probe);
        const expected = getComputedStyle(probe).color;
        probe.remove();
        return { actual: getComputedStyle(input).accentColor, expected };
      });
    assert.equal(accent.actual, accent.expected);
    if (previewDir)
      await sheet.screenshot({
        path: join(previewDir, "physique-modification.png"),
      });
    await sheet.getByRole("tab", { name: "Identification" }).click();
    if (previewDir)
      await sheet.screenshot({
        path: join(previewDir, "article-modification.png"),
      });
    const designation = sheet.getByLabel("Désignation");
    const familyField = sheet.getByLabel("Famille principale");
    const originalFamily = await familyField.inputValue();
    await designation.fill("X8 · brouillon préservé");
    await click(sheet, "+ Créer une marque");
    const brandDialog = sheet.getByRole("dialog", { name: "Créer une marque" });
    await brandDialog.getByLabel("Nom *").fill("Fabricant de test");
    await brandDialog.getByLabel("Code court").fill("FT");
    await brandDialog
      .getByLabel("Domaine officiel du fabricant")
      .fill("maker-test.example");
    await click(brandDialog, "Créer");
    assert.equal(await designation.inputValue(), "X8 · brouillon préservé");
    assert.equal(
      await sheet
        .getByRole("button", { name: "Enrichir la fiche", exact: true })
        .isDisabled(),
      true,
    );
    await click(sheet, "+ Créer une famille");
    const familyDialog = sheet.getByRole("dialog", {
      name: "Créer une famille",
    });
    await familyDialog.getByLabel("Nom *").fill("Famille de test");
    await familyDialog.getByLabel("Famille parente").selectOption({ index: 0 });
    await click(familyDialog, "Créer");
    assert.equal(await designation.inputValue(), "X8 · brouillon préservé");
    await familyField.selectOption(originalFamily);
    await designation.fill("X8");
    await sheet.getByLabel("Référence fabricant (SKU)").fill("FIXTURE-X8");
    await sheet.getByRole("tab", { name: "Technique", exact: true }).click();
    const physicalFields = [
      "Largeur (L) (mm)",
      "Hauteur (H) (mm)",
      "Profondeur (P) (mm)",
    ];
    const transportValues = await Promise.all(
      physicalFields.map((label) => sheet.getByLabel(label).inputValue()),
    );
    const sameInUse = sheet.locator(".physical-same input[type=checkbox]");
    if (await sameInUse.isChecked()) await sameInUse.uncheck();
    const useFields = sheet.locator(".physical-use input");
    for (let index = 0; index < 3; index++)
      await useFields.nth(index).fill(transportValues[index]);
    await click(sheet, "Enregistrer");
    await sheet
      .getByRole("button", { name: "Modifier", exact: true })
      .waitFor();
    await sheet.getByRole("tab", { name: "Technique", exact: true }).click();
    assert.doesNotMatch(
      await sheet.locator(".tech").innerText(),
      /Dimensions en utilisation/,
    );
    await click(sheet, "Modifier");
    await sheet.getByRole("tab", { name: "Technique", exact: true }).click();
    const widthInUse = sheet.locator(".physical-use input").nth(0);
    await widthInUse.fill(String(Number(transportValues[0]) + 25));
    await click(sheet, "Enregistrer");
    await sheet
      .getByRole("button", { name: "Modifier", exact: true })
      .waitFor();
    await sheet.getByRole("tab", { name: "Technique", exact: true }).click();
    await sheet
      .getByText("Dimensions en utilisation", { exact: true })
      .waitFor();
    await sheet
      .getByRole("tab", { name: "Vue d’ensemble", exact: true })
      .click();
    await sheet
      .getByRole("button", { name: "Modifier", exact: true })
      .waitFor();
    await click(sheet, "Modifier");
    await sheet.getByRole("tab", { name: "Identification" }).click();
    await sheet.getByText("Statuts et archivage").click();
    await sheet.getByLabel("Statut interne").selectOption({ label: "Validé" });
    await click(sheet, "Enregistrer");
    const out =
      process.env.GEAR42_RECIPE_EXPORTS || process.env.GEAR42_PREVIEW || root;
    const destination = (file) =>
      app.evaluate(({ dialog }, filePath) => {
        dialog.showSaveDialog = async () => ({ canceled: !filePath, filePath });
      }, file);
    const publish = "Enregistrer la fiche publique";
    await sheet.getByRole("button", { name: /^Fiche produit PDF/ }).click();
    const button = sheet.getByRole("button", { name: publish });
    async function generate(name) {
      const path = join(out, name + ".pdf");
      await destination(path);
      await button.click();
      await sheet
        .getByRole("status")
        .filter({ hasText: "PDF enregistré" })
        .waitFor();
      assert.equal(readFileSync(path).subarray(0, 5).toString(), "%PDF-");
      return path;
    }
    async function pdfContent(path) {
      const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
      const loadingTask = getDocument({
        data: new Uint8Array(readFileSync(path)),
        useSystemFonts: true,
      });
      const pdf = await loadingTask.promise;
      try {
        const pages = [];
        for (let page = 1; page <= pdf.numPages; page++) {
          const content = await (await pdf.getPage(page)).getTextContent();
          pages.push(content.items.map((item) => item.str).join(" "));
        }
        return { pages: pdf.numPages, text: pages.join("\n") };
      } finally {
        await loadingTask.destroy();
      }
    }
    const french = await pdfContent(await generate("gear42-public-fr"));
    assert.equal(french.pages, 1);
    assert.match(french.text, /DEMO-001/);
    await sheet.getByLabel("Langue publique").selectOption("en");
    assert(await button.isDisabled());
    await sheet.getByLabel("Traductions").selectOption("strict");
    assert(await button.isDisabled());
    await sheet.getByLabel("Traductions").selectOption("standard");
    await sheet.getByLabel("Confirmer le repli français").check();
    const english = await pdfContent(await generate("gear42-public-en"));
    assert.equal(english.pages, 1);
    assert.match(english.text, /DEMO-001/);
    await sheet.getByLabel("Modèle A4").selectOption("summary");
    await sheet.getByLabel("Confirmer le repli français").check();
    const summary = await pdfContent(await generate("gear42-summary"));
    assert.equal(summary.pages, 1);
    await destination("");
    await button.click();
    await sheet.getByText("Annulé", { exact: true }).waitFor();
    await destination(join(root, "missing", "test.pdf"));
    await button.click();
    await sheet.getByText("Échec de génération", { exact: true }).waitFor();
    const path = join(root, "stale.pdf");
    await app.evaluate(({ dialog }) => {
      dialog.showSaveDialog = () =>
        new Promise((resolve) => {
          dialog.resumeGeneration = resolve;
        });
    });
    await button.click();
    const { SQLite } = require("../dist/desktop/sqlite"),
      { Service } = require("../dist/desktop/service");
    const repo = new SQLite(catalogRoot(root)),
      service = new Service(repo);
    try {
      const c = service.open(repo.list()[0].id),
        a = c.articles[0];
      const b = service.update(a.id, { ...a, impedance: 4 }).articles[0];
      assert.equal(b.identification.review, 1);
      await app.evaluate(
        ({ dialog }, filePath) =>
          dialog.resumeGeneration({ filePath, canceled: false }),
        path,
      );
      await sheet
        .getByText("Fiche modifiée. Actualisez l’aperçu.", { exact: true })
        .waitFor();
      assert(!existsSync(path));
      assert(
        !require("node:fs")
          .readdirSync(root)
          .some((n) => n.endsWith(".tmp")),
      );
      assert.deepEqual(
        repo.generations(a.id).map((g) => g.result),
        ["stale", "failed", "cancelled", "saved", "saved", "saved"],
      );
      const { emptyDefinition } = require("../dist/desktop/dictionary"),
        { makeRow } = require("../dist/desktop/answers");
      const cat = service.manage({
        section: "dictionary",
        catalog: c.id,
        token: repo.read().token,
        entry: {
          ...emptyDefinition("property"),
          kind: "integer",
          multiple: true,
          policy: { ...emptyDefinition("property").policy, verify: true },
          name: "Sorties",
          en: "Outputs",
          code: "outputs",
        },
      });
      const p = cat.directory.dictionary.find((r) => r.code === "outputs");
      const required = service.manage({
        section: "dictionary",
        catalog: c.id,
        token: cat.token,
        entry: {
          ...emptyDefinition("property"),
          name: "Montage",
          en: "Setup",
          code: "required-setup",
        },
      });
      const q = required.directory.dictionary.find(
        (r) => r.code === "required-setup",
      );
      const answers = Array.from({ length: 85 }, (_, i) => {
        const row = makeRow(p, cat.directory);
        row.cells[0].text = String(i);
        row.cells[0].meta = { verification: "verified" };
        return row;
      });
      const logo = join(__dirname, "../resources/branding/gear42-light.png");
      const jpeg = Buffer.from(
        await app.evaluate(
          ({ nativeImage }, file) =>
            nativeImage
              .createFromPath(file)
              .resize({ width: 220 })
              .toJPEG(90)
              .toString("base64"),
          logo,
        ),
        "base64",
      );
      const { asset } = require("../dist/desktop/image-store");
      const image = {
        ...repo.stage(asset(readFileSync(logo), jpeg, jpeg), "PRIVATE.png")
          .photo,
        rights: "allowed",
        credit: "Atelier fictif",
      };
      const changed = service.update(a.id, {
        ...b,
        image,
        answers: [...b.answers, ...answers],
        nomenclature: {
          token: required.token,
          changes: {
            [p.id]: { property: p.id, mode: "add", settings: {} },
            [q.id]: {
              property: q.id,
              mode: "add",
              settings: { requirement: "required" },
            },
          },
        },
      }).articles[0];
      await sheet.reload();
      await click(sheet, "Fiche produit PDF · R" + changed.revision);
      assert(await button.isDisabled());
      await click(sheet, "Validation de la fiche requise → Corriger");
      await sheet.getByLabel("Statut interne").waitFor();
      await click(sheet, "Annuler");
      await click(sheet, "Fiche produit PDF · R" + changed.revision);
      await click(sheet, "Montage · Valeur manquante ou invalide → Corriger");
      assert.equal(
        await sheet
          .getByRole("tab", { name: "Technique" })
          .getAttribute("aria-selected"),
        "true",
      );
      await sheet.locator("#tech-" + q.id).waitFor();
      await click(sheet, "Annuler");
      const requiredAnswer = makeRow(q, required.directory);
      requiredAnswer.cells[0].text = "Ready";
      const valid = service.update(a.id, {
        ...changed,
        answers: [...changed.answers, requiredAnswer],
        identification: { ...changed.identification, review: 2 },
      }).articles[0];
      assert.equal(valid.identification.review, 2);
      const noPhoto = service.update(a.id, { ...valid, image: null })
        .articles[0];
      const noPhotoValid = service.update(a.id, {
        ...noPhoto,
        identification: { ...noPhoto.identification, review: 2 },
      }).articles[0];
      await sheet.reload();
      await click(sheet, "Fiche produit PDF · R" + noPhotoValid.revision);
      await sheet.getByLabel("Image publique").selectOption("required");
      await sheet
        .getByRole("button")
        .filter({ hasText: "Image disponible et autorisée requise" })
        .click();
      await sheet.locator(".photo-editor").waitFor();
      await click(sheet, "Annuler");
      const withPhoto = service.update(a.id, {
        ...noPhotoValid,
        image,
      }).articles[0];
      const withPhotoValid = service.update(a.id, {
        ...withPhoto,
        identification: { ...withPhoto.identification, review: 2 },
      }).articles[0];
      await sheet.reload();
      await click(sheet, "Fiche produit PDF · R" + withPhotoValid.revision);
      await sheet.getByLabel("Image publique").selectOption("required");
      const multipage = await generate("gear42-multipage");
      const extracted = await pdfContent(multipage);
      assert(extracted.pages > 1);
      assert.match(extracted.text, /Atelier fictif/);
    } finally {
      repo.close();
    }
    console.log(
      "Public PDF FR/EN, multipage, cancellation, failure, stale and revalidation OK",
    );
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
