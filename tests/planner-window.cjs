const { launchElectron, catalogRoot } = require("./electron-launch.cjs");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { join } = require("node:path");

async function run() {
  const root = mkdtempSync(
    join(require("node:os").tmpdir(), "gear42-planner-"),
  );
  const app = await launchElectron({
    args: ["--user-data-dir=" + root, "."],
    timeout: 12000,
  });
  const repo = new (require("../dist/desktop/sqlite").SQLite)(
    catalogRoot(root),
  );
  const service = new (require("../dist/desktop/service").Service)(repo);
  try {
    const main = await app.firstWindow();
    main.setDefaultTimeout(6000);
    const click = (page, name) =>
      page.getByRole("button", { name, exact: true }).click();
    await main.locator("input").fill("Planner test");
    await click(main, "Créer la démo");
    repo.open(repo.list()[0].id);
    const catalog = repo.read(),
      equipment = catalog.articles[0];
    const kitId = service.articleAction({
      type: "create",
      catalog: catalog.id,
      name: "Set fictif",
      family: equipment.family_id,
      brand: "",
      model: "",
      kind: 3,
      code: "SET-42",
      automatic: false,
    }).created;
    const packageId = service.articleAction({
      type: "create",
      catalog: catalog.id,
      name: "Caisse fictive",
      family: equipment.family_id,
      brand: "",
      model: "",
      kind: 2,
      code: "CASE-42",
      automatic: false,
    }).created;
    async function openArticle(id) {
      const pending = app.waitForEvent("window");
      await main.evaluate(
        (articleId) => window.gear.showArticle(articleId, false),
        id,
      );
      const page = await pending;
      page.setDefaultTimeout(6000);
      return page;
    }
    const kit = await openArticle(kitId);
    await click(kit, "Modifier");
    await kit.getByRole("tab", { name: "Besoins / Composition" }).click();
    await kit.getByLabel("Article inclus").selectOption(equipment.id);
    await kit.getByLabel("Quantité incluse").fill("2");
    await click(kit, "Ajouter");
    await click(kit, "Enregistrer");
    const savedKit = repo.read().articles.find((item) => item.id === kitId);
    assert.equal(savedKit.plannerProfile.composition[0].article, equipment.id);
    assert.equal(savedKit.plannerProfile.composition[0].quantity, 2);
    assert(repo.history(kitId)[0].fields.includes("plannerProfile"));

    const box = await openArticle(packageId);
    await click(box, "Modifier");
    await box.getByRole("tab", { name: "Logistique" }).click();
    await click(box, "Ajouter une configuration");
    await box.getByLabel("Nom", { exact: true }).fill("M · 2 unités");
    await box.getByLabel("Tare kg").fill("15");
    await box.getByLabel("Article du chargement").selectOption(equipment.id);
    await box.getByLabel("Quantité chargée").fill("2");
    await box.getByLabel("Compartiment de la ligne").fill("A");
    await click(box, "Ajouter ligne");
    await box.getByLabel("Brut mesuré kg").fill("39");
    await box.getByLabel("Source et justificatif").fill("Pesée fictive");
    await click(box, "Ajouter la pesée");
    await click(box, "Enregistrer");
    const savedBox = repo.read().articles.find((item) => item.id === packageId);
    assert.equal(
      savedBox.logisticsProfile.configurations[0].contents[0].quantity,
      2,
    );
    assert.equal(
      savedBox.logisticsProfile.configurations[0].contents[0].compartment,
      "A",
    );
    assert.equal(
      savedBox.logisticsProfile.configurations[0].weighings[0].grossKg,
      39,
    );
    assert.equal(
      savedBox.logisticsProfile.configurations[0].weighings[0].configRevision,
      savedBox.logisticsProfile.configurations[0].revision,
    );
    console.log(
      "Planner UI composition, persistent configuration and weighing OK",
    );
  } finally {
    repo.close();
    await app.close();
    rmSync(root, { recursive: true, force: true });
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
