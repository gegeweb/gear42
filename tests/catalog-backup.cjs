const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { SQLite } = require("../dist/desktop/sqlite");
const { Service } = require("../dist/desktop/service");
const { verifyCatalogBackup } = require("../dist/desktop/catalog-backup");

test("verified catalog backup restores as an independent catalog", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gear42-backup-"));
  const catalogRoot = path.join(root, "catalogs");
  const backupRoot = path.join(root, "backups");
  fs.mkdirSync(backupRoot);
  const repo = new SQLite(catalogRoot);
  const service = new Service(repo);
  t.after(() => {
    repo.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  const source = service.create("Fictitious backup");
  const sourceId = source.id;
  const firstArticle = source.articles[0];
  const plannerProfile = {
    version: 1,
    compatibilityRules: [],
    compatibilityAssessments: [],
    requirements: [],
    composition: [],
  };
  const logisticsProfile = {
    version: 1,
    same: true,
    use: ["", "", ""],
    inside: ["", "", ""],
    usable: ["", "", ""],
    compartments: [],
    principal: "",
    origin: "FR",
    variable: false,
    system: "SH",
    tariff: "",
    edition: "",
    source: "Fictitious scale record",
    verified: false,
    amount: "",
    currency: "EUR",
    configurations: [
      {
        id: require("node:crypto").randomUUID(),
        revision: 1,
        name: "Transport case",
        contents: [
          {
            article: source.articles[1].id,
            quantity: 1,
            role: "content",
            compartment: "main",
          },
        ],
        tareKg: 3,
        payloadLimitKg: 10,
        grossLimitKg: 13,
        partialAllowed: false,
        status: "confirmed",
        publish: false,
        weighings: [
          {
            id: require("node:crypto").randomUUID(),
            configRevision: 1,
            grossKg: 8.2,
            date: "2026-12-31T12:00:00.000Z",
            source: "Fictitious scale record",
            proof: "test-proof",
          },
        ],
      },
    ],
  };
  service.update(firstArticle.id, {
    ...firstArticle,
    plannerProfile,
    logisticsProfile,
  });
  const populated = service.open(sourceId);
  const accessoryResult = service.articleAction({
    type: "create",
    catalog: sourceId,
    name: "Fictitious accessory",
    family: populated.articles[0].family_id,
    brand: "",
    model: "",
    kind: 1,
    automatic: false,
    code: "BACKUP-ACCESSORY",
  });
  const accessoryCatalog = repo.read();
  const relationship = {
    id: require("node:crypto").randomUUID(),
    from: firstArticle.id,
    to: accessoryResult.created,
    type: 0,
    qty: 1,
    option: 0,
    condition: "",
    note: "Fictitious backup relationship",
    proof: "",
    publish: false,
    inverse: false,
    removed: "",
    reason: "",
    revision: 0,
    preferred: false,
  };
  repo.transaction(() =>
    repo.saveRelationships(firstArticle.id, {
      catalogToken: accessoryCatalog.token,
      articleRevisions: Object.fromEntries(
        accessoryCatalog.articles.map((article) => [
          article.id,
          article.revision,
        ]),
      ),
      links: [relationship],
    }),
  );
  fs.mkdirSync(path.join(catalogRoot, sourceId, "media", "proofs"), {
    recursive: true,
  });
  fs.writeFileSync(
    path.join(catalogRoot, sourceId, "media", "proofs", "sample.txt"),
    "Fictitious evidence",
  );
  const before = repo.read();
  const beforeArticle = before.articles.find(
    (article) => article.id === firstArticle.id,
  );
  assert.deepEqual(beforeArticle.plannerProfile, plannerProfile);
  assert.deepEqual(beforeArticle.logisticsProfile, logisticsProfile);
  assert.deepEqual(
    populated.articles.find((article) => article.id === firstArticle.id)
      .logisticsProfile,
    logisticsProfile,
  );
  assert.equal(before.relationships.length, 1);
  assert.equal(before.relationshipEvents.length, 1);
  const backup = repo.backupCatalog(backupRoot, "0.8.0-test");
  const secondBackup = repo.backupCatalog(backupRoot, "0.8.0-test");
  assert.notEqual(secondBackup, backup);
  const manifest = verifyCatalogBackup(backup);
  assert.equal(manifest.catalogId, sourceId);
  assert.equal(manifest.catalogName, "Fictitious backup");
  assert.equal(manifest.schemaVersion, 15);
  assert.equal(
    fs.readFileSync(path.join(backup, "media", "proofs", "sample.txt"), "utf8"),
    "Fictitious evidence",
  );
  assert.deepEqual(repo.read().articles, before.articles);
  assert.deepEqual(repo.read().relationships, before.relationships);
  assert.deepEqual(repo.read().relationshipEvents, before.relationshipEvents);

  const restored = repo.restoreCatalogBackup(backup);
  assert.notEqual(restored.id, sourceId);
  assert.equal(restored.name, "Fictitious backup");
  assert.equal(
    fs.existsSync(path.join(catalogRoot, sourceId, "catalog.sqlite")),
    true,
  );
  assert.equal(
    fs.existsSync(path.join(catalogRoot, restored.id, "catalog.sqlite")),
    true,
  );
  assert.equal(
    fs.readFileSync(
      path.join(catalogRoot, restored.id, "media", "proofs", "sample.txt"),
      "utf8",
    ),
    "Fictitious evidence",
  );
  const restoredRepo = new SQLite(catalogRoot);
  t.after(() => restoredRepo.close());
  restoredRepo.open(restored.id);
  assert.equal(restoredRepo.read().name, before.name);
  assert.deepEqual(restoredRepo.read().articles, before.articles);
  assert.deepEqual(restoredRepo.read().relationships, before.relationships);
  assert.deepEqual(
    restoredRepo.read().relationshipEvents,
    before.relationshipEvents,
  );
  const restoredArticle = restoredRepo
    .read()
    .articles.find((article) => article.id === firstArticle.id);
  new Service(restoredRepo).update(restoredArticle.id, {
    ...restoredArticle,
    name: "Edited restored copy",
  });
  repo.open(sourceId);
  assert.equal(
    repo.read().articles.find((article) => article.id === firstArticle.id).name,
    beforeArticle.name,
  );
  restoredRepo.close();

  fs.writeFileSync(
    path.join(backup, "media", "proofs", "sample.txt"),
    "altered",
  );
  assert.throws(() => verifyCatalogBackup(backup), /verification failed/);
  assert.throws(() => repo.restoreCatalogBackup(backup), /verification failed/);
  assert.equal(
    fs.existsSync(path.join(catalogRoot, restored.id, "catalog.sqlite")),
    true,
  );
});

test("backup verifier refuses extra files, malformed manifests and symlinks", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "gear42-backup-invalid-"));
  const repo = new SQLite(path.join(root, "catalogs"));
  const service = new Service(repo);
  t.after(() => {
    repo.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  const catalog = service.create("Fictitious security");
  const parent = path.join(root, "backup");
  fs.mkdirSync(parent);
  const media = path.join(root, "catalogs", catalog.id, "media");
  fs.mkdirSync(media, { recursive: true });
  assert.throws(
    () => repo.backupCatalog(media, "0.8.0-test"),
    /inside the catalog/,
  );
  const backup = repo.backupCatalog(parent, "0.8.0-test");
  const validManifest = fs.readFileSync(path.join(backup, "manifest.json"));
  fs.writeFileSync(path.join(backup, "unexpected.txt"), "not listed");
  assert.throws(
    () => verifyCatalogBackup(backup),
    /file list mismatch|Invalid backup path/,
  );
  fs.rmSync(path.join(backup, "unexpected.txt"));
  fs.writeFileSync(path.join(backup, "manifest.json"), "{");
  assert.throws(() => verifyCatalogBackup(backup));
  fs.writeFileSync(path.join(backup, "manifest.json"), validManifest);
  const traversal = path.join(parent, "traversal");
  fs.cpSync(backup, traversal, { recursive: true });
  const traversalManifest = JSON.parse(
    fs.readFileSync(path.join(traversal, "manifest.json"), "utf8"),
  );
  traversalManifest.files[0].path = "../catalog.sqlite";
  fs.writeFileSync(
    path.join(traversal, "manifest.json"),
    JSON.stringify(traversalManifest),
  );
  assert.throws(() => verifyCatalogBackup(traversal), /Invalid backup path/);

  const future = path.join(parent, "future");
  fs.cpSync(backup, future, { recursive: true });
  const { DatabaseSync } = require("node:sqlite");
  const futureDatabase = new DatabaseSync(path.join(future, "catalog.sqlite"));
  futureDatabase.exec("PRAGMA user_version=16");
  futureDatabase.close();
  const futureManifest = JSON.parse(
    fs.readFileSync(path.join(future, "manifest.json"), "utf8"),
  );
  const bytes = fs.readFileSync(path.join(future, "catalog.sqlite"));
  futureManifest.files[0].size = bytes.length;
  futureManifest.files[0].sha256 = require("node:crypto")
    .createHash("sha256")
    .update(bytes)
    .digest("hex");
  fs.writeFileSync(
    path.join(future, "manifest.json"),
    JSON.stringify(futureManifest),
  );
  assert.throws(() => verifyCatalogBackup(future), /Unsupported backup schema/);

  const foreignKeys = path.join(parent, "foreign-keys");
  fs.cpSync(backup, foreignKeys, { recursive: true });
  const invalidDatabase = new DatabaseSync(
    path.join(foreignKeys, "catalog.sqlite"),
  );
  invalidDatabase.exec(
    "PRAGMA foreign_keys=OFF; INSERT INTO article_keyword(article_id,keyword_id) VALUES('missing-article','missing-keyword')",
  );
  invalidDatabase.close();
  const invalidManifest = JSON.parse(
    fs.readFileSync(path.join(foreignKeys, "manifest.json"), "utf8"),
  );
  const invalidBytes = fs.readFileSync(
    path.join(foreignKeys, "catalog.sqlite"),
  );
  invalidManifest.files[0].size = invalidBytes.length;
  invalidManifest.files[0].sha256 = require("node:crypto")
    .createHash("sha256")
    .update(invalidBytes)
    .digest("hex");
  fs.writeFileSync(
    path.join(foreignKeys, "manifest.json"),
    JSON.stringify(invalidManifest),
  );
  assert.throws(
    () => verifyCatalogBackup(foreignKeys),
    /foreign key violations/,
  );

  const unwritable = path.join(root, "not-a-directory");
  fs.writeFileSync(unwritable, "fictitious");
  assert.throws(() => repo.backupCatalog(unwritable, "0.8.0-test"));
  assert.equal(repo.read().name, "Fictitious security");
  fs.symlinkSync(path.join(root, "missing-target"), path.join(media, "link"));
  assert.throws(
    () => repo.backupCatalog(parent, "0.8.0-test"),
    /symbolic links/,
  );
  assert.equal(
    fs.readdirSync(parent).filter((name) => name.includes("tmp-")).length,
    0,
  );
});
