const { launchElectron, catalogRoot } = require("./electron-launch.cjs");
const { mkdtempSync, rmSync } = require("node:fs");
const root = mkdtempSync(
  require("node:path").join(require("node:os").tmpdir(), "gear42-ui-"),
);
async function test() {
  const launch = () =>
    launchElectron({
      args: ["--user-data-dir=" + root, "."],
      timeout: 12000,
    });
  let app = await launch();
  try {
    let w = await app.firstWindow();
    let catalog = w;
    w.setDefaultTimeout(12000);
    async function openSheet(action) {
      const pending = app.waitForEvent("window", { timeout: 5000 });
      await action();
      w = await pending;
      w.setDefaultTimeout(12000);
      await w.locator(".article-sheet").waitFor();
    }
    async function click(name) {
      const action = () => w.getByRole("button", { name, exact: true }).click();
      if (w === catalog && ["Consulter", "View"].includes(name))
        return openSheet(action);
      if (w !== catalog && ["Fermer", "Close"].includes(name)) {
        const page = w;
        const closed = page.waitForEvent("close", { timeout: 10000 });
        await action().catch((error) => {
          if (!page.isClosed()) throw error;
        });
        await closed;
        w = catalog;
        return;
      }
      await action();
      if (["Enregistrer", "Save"].includes(name))
        await w
          .getByRole("button", {
            name: name === "Save" ? "Edit" : "Modifier",
            exact: true,
          })
          .waitFor();
    }
    const assert = require("node:assert/strict");
    async function checkLogo(selector, accent, wordmark, label) {
      const image = w.locator(selector + " .brand svg");
      const rgb = (hex) =>
        "rgb(" +
        (hex.match(/[a-f\d]{2}/gi) ?? [])
          .map((channel) => Number.parseInt(channel, 16))
          .join(", ") +
        ")";
      await w.waitForFunction(
        ({ selector, accent, wordmark }) => {
          const svg = document.querySelector(selector + " .brand svg");
          return (
            svg &&
            getComputedStyle(svg.querySelector(".accent")).fill === accent &&
            getComputedStyle(svg.querySelector(".wordmark")).fill === wordmark
          );
        },
        { selector, accent: rgb(accent), wordmark: rgb(wordmark) },
      );
      if (process.env.GEAR42_PREVIEW)
        await image.screenshot({
          scale: "css",
          path: require("node:path").join(
            process.env.GEAR42_PREVIEW,
            "logo-" + label + ".png",
          ),
        });
    }
    await checkLogo("article", "#f67b29", "#f7f2f1", "dark");
    await w.locator("input").fill("Scène principale");
    await click("Créer la démo");
    await click("Référentiels");
    const directory = w.locator(".registry");
    await directory.getByLabel("Libellé français").fill("Éclairage");
    await directory.getByLabel("Code court").fill("LUM");
    await directory.getByRole("button", { name: "Enregistrer" }).click();
    await directory.getByText("Enregistré", { exact: true }).waitFor();
    await directory.getByRole("button", { name: "Codes articles" }).click();
    await directory
      .getByLabel("Masque du catalogue")
      .fill("{brand}-{model}-{ref}");
    await directory.getByText(/LA-X8-000042/).waitFor();
    await directory.getByRole("button", { name: "Enregistrer" }).click();
    await directory.getByText("Enregistré", { exact: true }).waitFor();
    await click("×");
    await w.getByRole("button", { name: "Éclairage" }).waitFor();
    await click("Enceintes");
    await openSheet(() => catalog.locator("section button").dblclick());
    const preview = async (name) => {
      if (process.env.GEAR42_PREVIEW)
        await w.locator("dialog").screenshot({
          scale: "css",
          path: require("node:path").join(
            process.env.GEAR42_PREVIEW,
            name + ".png",
          ),
        });
    };
    await preview("consultation");
    const tab = (name) => w.getByRole("tab", { name, exact: true }).click();
    assert.equal(await w.getByRole("tab").count(), 5);
    await tab("Compatibilité");
    const comparison = w.getByLabel("Comparer avec");
    assert.ok((await comparison.locator("option").count()) > 1);
    await comparison.selectOption({ index: 1 });
    await w
      .getByRole("status", { name: "Résultat de compatibilité" })
      .waitFor();
    await tab("Documentation");
    await w.getByText("9 ressources").waitFor();
    await preview("media");
    await click("Accès limité · démo");
    await w.getByText("8 ressources").waitFor();
    await click("Accès limité · démo");
    await catalog.locator("section button").dblclick();
    assert.equal(app.windows().length, 2);
    await click("Tout développer");
    await click("Démonstration");
    await click("02:10 · Utilisation");
    assert.equal(await w.locator("progress").getAttribute("value"), "130");
    await click("Retour");
    await click("Tout réduire");
    await w.getByRole("button", { name: /Documents techniques \(2\)/ }).click();
    await click("Manuel utilisateur");
    await w.getByText(/Page 7/).waitFor();
    await w.keyboard.press("Escape");
    await click("1 · Indisponible");
    await w.getByText("Éditeur système").waitFor();
    await click("Effacer les filtres");
    await click("Modifier");
    await w
      .getByRole("button", { name: /Photos et illustrations \(3\)/ })
      .click();
    await click("Visuel principal · Profil");
    await click("+ Ajouter une ressource");
    await w.getByText("Guide de montage", { exact: true }).click();
    await click("Ajouter au brouillon (1)");
    await w.getByText("10 ressources").waitFor();
    w.once("dialog", (d) => d.accept());
    await click("Annuler");
    await w.getByText("9 ressources").waitFor();
    await tab("Vue d’ensemble");
    await click("Modifier");
    await preview("identification");
    const field = (name) => w.locator("dialog").getByLabel(name);
    const expand = (text) =>
      w.locator("summary").filter({ hasText: text }).click();
    await field("Modèle").fill("X12");
    await field("Référence fabricant (SKU)").fill("FIXTURE-X12");
    await w.locator("dialog").getByText("L-Acoustics X12").waitFor();
    await w.getByTitle("Régénérer le code").click();
    assert.equal(await field("Code article").inputValue(), "LA-X12-000001");
    await expand("Traductions");
    await field("English").fill("Test speaker");
    await expand("Classement");
    await field("Générique").check();
    await expand("Statuts");
    await expand("Références externes");
    await field("Obsolète").check();
    await expand("Codes-barres");
    await click("+ Générer avec 000001");
    assert.equal(await field("Valeur encodée").last().inputValue(), "000001");
    await w
      .locator("#details")
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    await preview("identifiants");
    await tab("Associations");
    await preview("associations");
    assert.equal(await w.locator(".assoc-group").count(), 6);
    await click("+ Association");
    assert.equal(await field("Article cible").locator("option").count(), 1);
    await click("Annuler cet ajout");
    w.once("dialog", (d) => d.accept());
    await click("Annuler");
    assert.equal(await w.getByRole("tab", { name: "Associations" }).count(), 0);
    await tab("Logistique");
    await preview("logistique");
    await tab("Technique");
    await w.getByText("8 Ω").waitFor();
    await click("Modifier");
    assert.equal(await w.getByRole("tab").count(), 8);
    assert.equal(await field("Impédance (Ω)").inputValue(), "8");
    await field("Unité d’impédance").selectOption({ label: "kΩ" });
    assert.equal(await field("Impédance (kΩ)").inputValue(), "0,008");
    await field("Unité d’impédance").selectOption({ label: "Ω" });
    assert.equal(await field("Impédance (Ω)").inputValue(), "8");
    await click("Tout replier");
    await field("Rechercher une propriété").fill("impedance");
    await field("Impédance (Ω)").waitFor();
    await field("Rechercher une propriété").fill("");
    await click("Tout déplier");
    await field("SPL maximal (dB SPL)").fill("126");
    await w.getByLabel("Détail · SPL maximal").click();
    await click("Verrouiller");
    assert.equal(await field("SPL maximal (dB SPL)").count(), 0);
    await field("Motif de déverrouillage").fill("Test");
    await click("Déverrouiller");
    await field("SPL maximal (dB SPL)").fill("129");
    await w.getByLabel("Détail · SPL maximal").click();
    w.once("dialog", (d) => d.accept());
    await click("Annuler");
    await w.getByText("129 dB SPL", { exact: true }).waitFor();
    await click("Modifier");
    await preview("modification");
    await tab("Présentation");
    await preview("presentation");
    await expand("Commentaire interne");
    const comment = w.getByRole("textbox", { name: "Commentaire interne" });
    await comment.fill("Vérifier les droits de la photographie.");
    await comment.press(process.platform === "darwin" ? "Meta+a" : "Control+a");
    await w.locator(".rich").last().getByTitle("Gras").click();
    await comment.locator("b").waitFor();
    await w
      .locator("#details")
      .evaluate((el) => (el.scrollTop = el.scrollHeight));
    await preview("usages");
    await click("Enregistrer");
    await w.locator("dialog").getByText("Validé", { exact: true }).waitFor();
    await click("Fermer");
    await click("Consulter");
    await expand("Commentaire interne");
    await w
      .locator(".reading details b")
      .filter({ hasText: /Vérifier les droits/ })
      .waitFor();
    await click("Modifier");
    await tab("Présentation");
    await click("EN · English");
    await w.getByRole("button", { name: "Reprendre" }).first().click();
    await click("Aperçu public");
    await click("Confirmer le repli");
    await w.getByText("Publication possible").waitFor();
    await click("Retour à la rédaction");
    await click("Confirmer");
    await click("FR · Français ★");
    await click("Aperçu public");
    await w.getByText("Publication possible").waitFor();
    await w.locator(".report").getByText(/8 Ω/).waitFor();
    await preview("publication");
    await click("Retour à la rédaction");
    await field("Description courte").fill("A".repeat(251));
    await w.getByText(/Longueur conseillée/).waitFor();
    await click("EN · English");
    await w.getByText("À actualiser", { exact: true }).waitFor();
    await w.getByText("À jour", { exact: true }).first().waitFor();
    await expand("Afficher le texte");
    await w.locator(".reference").getByText("A".repeat(251)).waitFor();
    await expand("Afficher le texte");
    await click("Aperçu public");
    await w.getByText(/Repli en français/).waitFor();
    await field("Mode de publication").selectOption("strict");
    await w.getByText("Publication bloquée").waitFor();
    await click("Retour à la rédaction");
    await click("Confirmer");
    await click("FR · Français ★");
    await click("Monter 2");
    await field("Sélectionner un usage").selectOption({
      label: "Installation fixe",
    });
    await click("+ Usage libre");
    await field("Nouvel usage FR").fill("Test usage");
    await click("Ajouter");
    await expand("Commentaire interne");
    await w
      .getByRole("textbox", { name: "Commentaire interne" })
      .fill("Note confidentielle");
    await click("Aperçu public");
    assert.equal(
      await w.locator(".report").getByText("Note confidentielle").count(),
      0,
    );
    await click("Retour à la rédaction");
    await tab("Logistique");
    await preview("logistique-edition");
    await expand("Origine et douane");
    await field("Pays d’origine").selectOption("FR");
    await field("Code douanier").fill("001");
    assert.equal(
      await w.getByRole("button", { name: "Enregistrer" }).isDisabled(),
      true,
    );
    await field("Code douanier").fill("001234");
    await tab("Technique");
    await field("Poids net (kg)").fill("12");
    await tab("Présentation");
    await click("Aperçu public");
    await w.locator(".report").getByText(/12 kg/).waitFor();
    await tab("Technique");
    await field("Poids net (kg)").fill("");
    await tab("Présentation");
    await click("Aperçu public");
    assert.doesNotMatch(await w.locator(".report .prose").innerText(), /kg/);
    await tab("Technique");
    await field("Impédance (Ω)").fill("");
    await tab("Présentation");
    await click("Aperçu public");
    await w.getByText(/Valeurs manquantes/).waitFor();
    w.once("dialog", (d) => d.accept());
    await click("Annuler");
    await tab("Technique");
    await click("Modifier");
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((win) => win.webContents.getURL().endsWith("#article"))
        .setSize(900, 560),
    );
    await w.waitForFunction(() => window.innerWidth <= 900);
    const checkLayout = async () => {
      assert.equal(
        await w
          .getByRole("tablist")
          .evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth ||
              getComputedStyle(el).overflowX === "auto",
          ),
        true,
      );
      assert.equal(
        await w
          .locator("dialog")
          .evaluate(
            (el) =>
              el.scrollHeight <= el.clientHeight &&
              el.getBoundingClientRect().bottom <= window.innerHeight,
          ),
        true,
      );
    };
    async function checkAllTabs() {
      const tabs = w.getByRole("tab");
      const labels = await tabs.allTextContents();
      assert.equal(labels.length, 8);
      for (const width of [760, 900]) {
        await app.evaluate(
          ({ BrowserWindow }, width) =>
            BrowserWindow.getAllWindows()
              .find((win) => win.webContents.getURL().endsWith("#article"))
              .setContentSize(width, 560),
          width,
        );
        await w.waitForFunction((width) => window.innerWidth === width, width);
        for (const label of labels) {
          await tab(label);
          await checkLayout();
          const overflow = await w
            .locator("#details")
            .evaluate((el) => el.scrollWidth - el.clientWidth);
          assert.ok(
            overflow <= 1,
            label + " · " + width + " px · overflow " + overflow,
          );
        }
      }
    }
    await checkAllTabs();
    await tab("Technique");
    await w.getByRole("tab", { name: "Technique" }).press("ArrowLeft");
    await w.locator("textarea").waitFor();
    await tab("Présentation");
    await checkLayout();
    await w
      .getByRole("textbox", { name: "Description détaillée" })
      .fill("Test description");
    await field("Insérer une propriété").selectOption("impedance:required");
    await w.locator(".rich [data-field]").waitFor();
    await w
      .getByRole("textbox", { name: "Description détaillée" })
      .fill("Test description");
    await tab("Technique");
    await field("Poids net (kg)").fill("-1");
    assert.equal(
      await w.getByRole("button", { name: "Enregistrer" }).isDisabled(),
      true,
    );
    await field("Poids net (kg)").fill("12,5");
    await tab("Logistique");
    await expand("Origine et douane");
    await field("Pays d’origine").selectOption("FR");
    await field("Code douanier").fill("001234");
    await preview("draft");
    await tab("Identification");
    await field("Désignation").fill("Test 42");
    await field("Modèle").fill("");
    await expand("Traductions");
    await field("English").fill("");
    await field("Code article").fill("DEMO-002");
    assert.equal(
      await w.getByRole("button", { name: "Enregistrer" }).isDisabled(),
      true,
    );
    await field("Code article").fill("ENC-42");
    // Hold a competing writer until the bounded retry fails, then reuse the draft.
    const catalogId = await catalog
      .getByLabel("Catalogue", { exact: true })
      .inputValue();
    const path = require("node:path").join(
      catalogRoot(root),
      catalogId,
      "catalog.sqlite",
    );
    assert.ok(require("node:fs").existsSync(path));
    const lock = new (require("node:sqlite").DatabaseSync)(path);
    try {
      lock.exec("BEGIN IMMEDIATE");
      const versions = lock.prepare(
        "SELECT id, revision FROM article ORDER BY id",
      );
      const before = versions.all();
      await w.getByRole("button", { name: "Enregistrer", exact: true }).click();
      await w
        .getByRole("alert")
        .filter({
          hasText: "Erreur de persistance ou erreur technique inattendue",
        })
        .waitFor({ timeout: 8000 });
      assert.equal(await field("Code article").inputValue(), "ENC-42");
      assert.equal(await field("Désignation").inputValue(), "Test 42");
      assert.deepEqual(versions.all(), before);
    } finally {
      lock.close();
    }
    await click("Enregistrer");
    await w.getByText("Test description").waitFor();
    await tab("Logistique");
    await w.getByText("12,5 kg").waitFor();
    await click("Modifier");
    await tab("Technique");
    await field("Poids net (kg)").fill("2");
    w.once("dialog", (d) => d.dismiss());
    await click("Annuler");
    assert.equal(await field("Poids net (kg)").inputValue(), "2");
    w.once("dialog", (d) => d.accept());
    await click("Annuler");
    await tab("Logistique");
    await w.getByText("12,5 kg").waitFor();
    await click("Fermer");
    await click("EN");
    await w.getByRole("button", { name: "View", exact: true }).waitFor();
    await w.getByLabel("Theme", { exact: true }).selectOption("light");
    await w.locator("main.light").waitFor();
    await checkLogo("header", "#f67b29", "#0b123b", "light-explicit");
    await w.getByLabel("Theme").selectOption("system");
    await w.locator("main.system").waitFor();
    await w.emulateMedia({ colorScheme: "dark" });
    await checkLogo("header", "#0028e0", "#f7f2f1", "system-dark");
    await w.emulateMedia({ colorScheme: "light" });
    await checkLogo("header", "#0028e0", "#0b123b", "system-light");
    await w.getByLabel("Theme").selectOption("light");
    await w.locator("main.light").waitFor();
    await w.emulateMedia({ colorScheme: "dark" });
    await checkLogo("header", "#f67b29", "#0b123b", "light-independent");
    await w.getByLabel("Theme").selectOption("dark");
    await w.locator("main.dark").waitFor();
    await checkLogo("header", "#f67b29", "#f7f2f1", "dark-explicit");
    await w.getByLabel("Theme").selectOption("light");
    await w.locator("main.light").waitFor();
    await w.emulateMedia({ colorScheme: "light" });
    await click("View");
    await preview("light");
    await click("Edit");
    await checkLayout();
    await checkAllTabs();
    await tab("Identification");
    await preview("identity-en");
    await tab("Technical");
    await checkLayout();
    await preview("technical-en");
    assert.equal(await field("Impedance (Ω)").inputValue(), "8");
    await tab("Identification");
    await tab("Presentation");
    await checkLayout();
    await click("EN · English");
    await preview("presentation-en");
    await tab("Identification");
    await expand(/^History/);
    await w.locator("details code").filter({ hasText: "DEMO-001" }).waitFor();
    await click("Cancel");
    await tab("Logistics");
    await w.getByText("12.5 kg").waitFor();
    await click("Edit");
    await checkLayout();
    await click("Cancel");
    await click("Close");
    await click("View");
    await tab("Technical");
    await click("Edit");
    await field("Maximum SPL (dB SPL)").fill("127");
    await click("Save");
    await tab("Overview");
    await w.getByText("127 dB SPL", { exact: true }).waitFor();
    await click("Close");
    await click("View");
    await click("Edit");
    await expand("Status and archiving");
    await click("Archive");
    await click("Save");
    await click("Close");
    await click("Archived");
    await w
      .locator("section")
      .getByText(/Test 42/)
      .waitFor();
    await click("View");
    await click("Edit");
    await expand("Status and archiving");
    await click("Restore");
    await click("Save");
    await click("Close");
    await click("Backline");
    await click("View");
    assert.equal(await w.getByRole("tab").count(), 2);
    await click("Edit");
    await field("Item type").selectOption("4");
    await expand("Status and archiving");
    await field("Internal status").selectOption("2");
    assert.equal(
      await w.getByRole("button", { name: "Save", exact: true }).isDisabled(),
      true,
    );
    await w
      .locator("dialog")
      .getByRole("combobox", { name: "Brand", exact: true })
      .selectOption({ index: 1 });
    await field("Manufacturer reference (SKU)").fill("FIXTURE-BASS42");
    await tab("Logistics");
    await expand("Origin and customs");
    await field("Unit value").fill("-1");
    assert.equal(
      await w.getByRole("button", { name: "Save", exact: true }).isDisabled(),
      true,
    );
    await field("Unit value").fill("42.50");
    assert.equal(await field("Quantity").count(), 0);
    await preview("licence");
    await click("Save");
    await w.getByText(/Intangible · no dimensions/).waitFor();
    assert.equal(await w.getByRole("tab", { name: "Technical" }).count(), 0);
    await click("Close");
    await click("View");
    await tab("Logistics");
    await expand("Origin and customs");
    await w.getByText(/42.50/).first().waitFor();
    await click("Close");
    await click("About");
    await checkLogo("dialog", "#f67b29", "#0b123b", "dialog-light");
    await w.getByText("Gear42 — Don't PIMic!").waitFor();
    const { version, author, license } = require("../package.json");
    assert.equal(await app.evaluate(({ app }) => app.getVersion()), version);
    await w
      .getByText(`${version} · ${author} · ${license}`, { exact: true })
      .waitFor();
    await click("×");
    let catalogSnapshot = await catalog.evaluate(async () => {
      const ids = await window.gear.list();
      return window.gear.open(ids[0].id);
    });
    const equipmentId = catalogSnapshot.articles.find(
      (a) => a.identification.kind === 0,
    ).id;
    async function createRelationTarget(name, kind, code) {
      const result = await catalog.evaluate(
        async ({ catalogId, family, name, kind, code }) =>
          window.gear.articleAction({
            type: "create",
            catalog: catalogId,
            family,
            name,
            kind,
            brand: "",
            model: "",
            code,
            automatic: false,
          }),
        {
          catalogId: catalogSnapshot.id,
          family: catalogSnapshot.articles[0].family_id,
          name,
          kind,
          code,
        },
      );
      catalogSnapshot = result.catalog;
      return result.catalog.articles.find(
        (article) => article.id === result.created,
      ).code;
    }
    const accessoryCode = await createRelationTarget(
      "Cable test",
      1,
      "UI-ASSOC-ACC",
    );
    const packageCode = await createRelationTarget(
      "Flight case test",
      2,
      "UI-ASSOC-CASE",
    );
    const openByCode = (code) => {
      const article = catalogSnapshot.articles.find((row) => row.code === code);
      assert(article);
      return openSheet(() =>
        catalog.evaluate((id) => window.gear.showArticle(id), article.id),
      );
    };
    const openById = (id) =>
      openSheet(() =>
        catalog.evaluate((key) => window.gear.showArticle(key), id),
      );
    await openById(equipmentId);
    await click("Edit");
    await tab("Associations");
    await click("+ Association");
    await field("Target item").selectOption({
      label: `${accessoryCode} · Cable test`,
    });
    await click("Add to draft");
    await click("+ Association");
    await field("Relationship").selectOption("4-0");
    await field("Target item").selectOption({
      label: `${packageCode} · Flight case test`,
    });
    await click("Add to draft");
    const packageRow = w.locator(".assoc-row").filter({ hasText: packageCode });
    await field("Capacity").fill("2");
    await click("★ Preferred packaging");
    await click("Save");
    await w.getByText(accessoryCode, { exact: true }).waitFor();
    await tab("Logistics");
    await w
      .locator(".freight summary")
      .filter({ hasText: "Packaging and loads" })
      .click();
    await w
      .getByText(`${packageCode} · Flight case test`, { exact: true })
      .waitFor();
    const preferredPackage = w.getByRole("button", {
      name: `Default · ${packageCode} · Flight case test`,
    });
    assert.equal(await preferredPackage.getAttribute("aria-pressed"), "true");
    await w.getByText(/Capacity 2/).waitFor();
    await tab("Associations");
    await w.locator(".assoc-title").filter({ hasText: "Packaging" }).click();
    await w.getByText(packageCode, { exact: true }).waitFor();
    await w.getByLabel("Find a link").fill(packageCode);
    assert.equal(await w.locator(".assoc-row").count(), 1);
    await click("Close");
    await openByCode(accessoryCode);
    await tab("Associations");
    await w.getByText("Accessory of", { exact: true }).waitFor();
    await click("Edit");
    await w.locator(".assoc-row").getByRole("button").last().click();
    await field("Internal note").fill("Shared relation note");
    await click("Save");
    await click("Close");
    await openById(equipmentId);
    await tab("Associations");
    await w
      .locator(".assoc-row")
      .filter({ hasText: accessoryCode })
      .getByRole("button")
      .last()
      .click();
    assert.equal(
      await field("Internal note").inputValue(),
      "Shared relation note",
    );
    await w.locator(".assoc-title").filter({ hasText: "Packaging" }).click();
    await w.getByText(/Capacity 2/).waitFor();
    await click("Close");
    await click("+ Catalog");
    await w.locator("dialog input").fill("B");
    await click("Create demo");
    await w
      .locator("section")
      .getByText(/L-Acoustics/)
      .waitFor();
    await w
      .locator("select")
      .first()
      .selectOption({ label: "Scène principale" });
    await w
      .locator("main.light section")
      .getByText(/Test 42/)
      .waitFor();
    await click("Speakers");
    await click("View");
    const first = w;
    await tab("Documentation");
    await click("Edit");
    await click("Main image · Side view");
    await click("Details · Side view");
    await field("Caption").fill("Test media");
    await catalog
      .getByRole("button", { name: "Backline", exact: true })
      .click();
    await openSheet(() => catalog.locator("section button").first().dblclick());
    assert.equal(app.windows().length, 3);
    await click("Edit");
    await tab("Media and documents");
    assert.equal(await w.locator(".media-group").count(), 6);
    await click("+ Add resource");
    await w.getByText("Tutorial", { exact: true }).click();
    await click("Add to draft (1)");
    await click("Save");
    await w.getByText("1 resource", { exact: true }).waitFor();
    await click("Close");
    w = first;
    assert.equal(await field("Caption").inputValue(), "Test media");
    await click("Save");
    await click("Close");
    await click("Speakers");
    await click("View");
    await tab("Documentation");
    assert.equal(
      await w.getByLabel("Main image · Side view").getAttribute("aria-pressed"),
      "true",
    );
    await click("Details · Side view");
    await w.getByText("Test media").waitFor();
    await click("Close");
    await click("View");
    await click("Edit");
    await tab("Technical");
    await field("Net weight (kg)").fill("13.75");
    await catalog.locator("select").first().selectOption({ label: "B" });
    await catalog
      .locator("main.dark section")
      .getByText(/L-Acoustics/)
      .waitFor();
    await click("Save");
    await tab("Logistics");
    await w.getByText("13.75 kg", { exact: true }).first().waitFor();
    await click("Close");
    await click("Enceintes");
    await click("Consulter");
    await tab("Logistique");
    await w.getByText("12 kg", { exact: true }).first().waitFor();
    await click("Fermer");
    await catalog
      .locator("select")
      .first()
      .selectOption({ label: "Scène principale" });
    await click("Speakers");
    await click("View");
    await tab("Logistics");
    await w.getByText("13.75 kg", { exact: true }).first().waitFor();
    await app.close();
    app = await launch();
    catalog = w = await app.firstWindow();
    w.setDefaultTimeout(4500);
    await catalog
      .locator("select")
      .first()
      .selectOption({ label: "Scène principale" });
    await click("Speakers");
    await click("View");
    await w.locator("#article-title").filter({ hasText: "Test 42" }).waitFor();
    await w.locator(".reading .prose").filter({ hasText: "The X8" }).waitFor();
    await expand("Internal note");
    await w
      .locator(".reading details b")
      .filter({ hasText: /Vérifier les droits/ })
      .waitFor();
    await w.getByText("13.75 kg", { exact: true }).waitFor();
    await click("Edit");
    assert.equal(await field("Item code").inputValue(), "ENC-42");
    await tab("Logistics");
    await expand("Origin and customs");
    assert.equal(await field("Country of origin").inputValue(), "FR");
    assert.equal(await field("Customs code").inputValue(), "001234");
    await click("Cancel");
    await click("Edit");
    await tab("Identification");
    await expand(/^History/);
    await w.locator("details code").filter({ hasText: "DEMO-001" }).waitFor();
    await tab("Presentation");
    await click("EN · English");
    await w.getByText("Needs update", { exact: true }).waitFor();
    await w.locator(".rich [data-field]").first().waitFor();
    await click("FR · Français ★");
    await w.getByText("Test description", { exact: true }).waitFor();
    await click("Cancel");
    await tab("Overview");
    console.log(
      "After restart",
      await w.locator(".summary dl").first().innerText(),
    );
    await click("Item history");
    const journal = w.locator("dialog.audit");
    await journal.getByLabel("Net weight", { exact: true }).check();
    const restore = journal.getByRole("button", { name: "Restore selection" });
    assert.equal(await restore.isDisabled(), true);
    await journal
      .getByLabel("Restoration reason")
      .fill("Test selective restore");
    await restore.click();
    await journal.waitFor({ state: "detached" });
    await w.getByText("12.5 kg", { exact: true }).first().waitFor();
    await w.locator("#article-title").filter({ hasText: "Test 42" }).waitFor();
    await click("Item history");
    await journal
      .getByText(/Test selective restore/)
      .first()
      .waitFor();
    await click("Close history");
    await click("Edit");
    await tab("Technical");
    await field("Net weight (kg)").fill("11.25");
    await catalog.getByRole("button", { name: "Directories" }).click();
    const registry = catalog.locator(".registry");
    await registry.getByRole("button", { name: "Brands" }).click();
    await registry.getByRole("button", { name: /L-Acoustics/ }).click();
    await registry.getByLabel("Short code").fill("LA2");
    catalog.once("dialog", (d) => d.accept());
    await registry.getByRole("button", { name: "Save", exact: true }).click();
    await registry.getByText("Saved", { exact: true }).waitFor();
    await click("Compare draft");
    await journal.getByLabel("Net weight", { exact: true }).check();
    await click("Merge into draft");
    assert.equal(await field("Net weight (kg)").inputValue(), "11.25");
    await click("Save");
    await tab("Logistics");
    await w.getByText("11.25 kg", { exact: true }).first().waitFor();
    await click("Close");
    console.log("Electron UI OK");
  } finally {
    await app.evaluate(({ BrowserWindow }) => {
      for (const win of BrowserWindow.getAllWindows())
        if (win.webContents.getURL().endsWith("#article")) win.destroy();
    });
    await app.close();
    rmSync(root, { recursive: true });
  }
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
