const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { launchElectron } = require("./electron-launch.cjs");

async function run() {
  const root = process.env.GEAR42_QUALIFICATION_DIR;
  assert.ok(root, "qualification root must be explicit");
  const app = await launchElectron({ args: ["."], timeout: 12000 });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(6000);
    await page.getByText("MODE QUALIFICATION", { exact: true }).waitFor();
    assert.equal(
      await page.evaluate(() => window.gear.qualificationMode()),
      true,
    );
    assert.deepEqual(
      await page.evaluate(async () => window.gear.enrichmentCredentialStatus()),
      { available: false, langsearch: false, openai: false },
    );
    const observed = await app.evaluate(({ app }) =>
      Object.fromEntries(
        ["appData", "userData", "sessionData", "cache", "temp", "logs"].map(
          (name) => [name, app.getPath(name)],
        ),
      ),
    );
    for (const [name, location] of Object.entries(observed)) {
      assert.equal(
        path.relative(path.join(root, "electron"), location).startsWith(".."),
        false,
        `${name} escaped the qualification root`,
      );
      assert.ok(fs.existsSync(location), `${name} path was not created`);
    }
    const chromiumCache = path.join(
      observed.sessionData,
      "Cache",
      "Cache_Data",
    );
    assert.ok(
      fs.existsSync(chromiumCache),
      "Chromium disk cache escaped sessionData",
    );
    await page.locator("input").fill("Isolation smoke catalogue");
    await page
      .getByRole("button", { name: "Créer la démo", exact: true })
      .click();
    const catalogRoot = path.join(observed.userData, "catalogs");
    const catalogId = fs
      .readdirSync(catalogRoot)
      .find((entry) =>
        fs.existsSync(path.join(catalogRoot, entry, "catalog.sqlite")),
      );
    assert.ok(
      catalogId,
      "synthetic catalog was not persisted in isolated userData",
    );
    const manifest = JSON.parse(
      fs.readFileSync(path.join(root, "isolation.json"), "utf8"),
    );
    assert.equal(manifest.isolation, "passed");
    assert.deepEqual(manifest.observedPaths, observed);
    manifest.verifiedWrites = {
      chromiumDiskCache: chromiumCache,
      isolatedCatalogDatabase: path.join(
        catalogRoot,
        catalogId,
        "catalog.sqlite",
      ),
      credentialsAvailable: false,
      providers: "disabled; no external provider calls",
    };
    fs.writeFileSync(
      path.join(root, "isolation.json"),
      JSON.stringify(manifest, null, 2) + "\n",
      { mode: 0o600 },
    );
  } finally {
    await app.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
