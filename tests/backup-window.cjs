const {
  launchElectron,
  catalogRoot: getCatalogRoot,
} = require("./electron-launch.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

async function run() {
  const root = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "gear42-backup-ui-"),
  );
  const app = await launchElectron({
    args: ["--user-data-dir=" + root, "."],
    timeout: 12000,
  });
  const catalogRoot = getCatalogRoot(root);
  const repo = new (require("../dist/desktop/sqlite").SQLite)(catalogRoot);
  try {
    const window = await app.firstWindow();
    window.setDefaultTimeout(6000);
    const click = (name) =>
      window.getByRole("button", { name, exact: true }).click();
    await window.locator("input").fill("Backup fixture");
    await click("Créer la démo");
    const originalId = repo.list()[0].id;
    repo.open(originalId);
    const originalSnapshot = repo.read();
    const backupRoot = path.join(root, "backups");
    fs.mkdirSync(backupRoot);
    await app.evaluate(({ dialog }, directory) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [directory],
      });
    }, backupRoot);
    window.once("dialog", (dialog) => dialog.accept());
    await click("Sauvegarder");
    const backup = fs
      .readdirSync(backupRoot)
      .map((name) => path.join(backupRoot, name))[0];
    assert(fs.existsSync(path.join(backup, "manifest.json")));

    await app.evaluate(({ dialog }, directory) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [directory],
      });
    }, backup);
    window.once("dialog", (dialog) => dialog.accept());
    await click("Restaurer une copie");
    await window.waitForFunction((previous) => {
      const select = document.querySelector('select[aria-label="Catalogue"]');
      return !!select && select.value !== previous;
    }, originalId);
    const restoredId = await window.getByLabel("Catalogue").inputValue();
    assert.notEqual(restoredId, originalId);
    assert.equal(repo.list().length, 2);
    repo.open(originalId);
    assert.deepEqual(repo.read().articles, originalSnapshot.articles);
    repo.open(restoredId);
    assert.deepEqual(repo.read().articles, originalSnapshot.articles);

    await click("EN");
    await window
      .getByRole("button", { name: "Back up", exact: true })
      .waitFor();
    let cancellationAlerts = 0;
    const countCancellationAlert = (dialog) => {
      if (dialog.type() === "alert") {
        cancellationAlerts += 1;
        dialog.dismiss();
      }
    };
    window.on("dialog", countCancellationAlert);
    await app.evaluate(({ dialog }) => {
      dialog.showOpenDialog = async () => ({ canceled: true, filePaths: [] });
    });
    await click("Back up");
    window.once("dialog", (dialog) => dialog.accept());
    await click("Restore a copy");
    assert.equal(cancellationAlerts, 0);
    window.off("dialog", countCancellationAlert);

    const invalidParent = path.join(root, "not-a-folder");
    fs.writeFileSync(invalidParent, "fictitious");
    await app.evaluate(({ dialog }, directory) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [directory],
      });
    }, invalidParent);
    const failedBackup = window.waitForEvent("dialog");
    window.once("dialog", (dialog) => dialog.accept());
    await click("Back up");
    const backupAlert = await failedBackup;
    assert.equal(backupAlert.type(), "alert");
    assert.match(backupAlert.message(), /Backup failed/);

    const invalidBackup = path.join(root, "invalid-backup");
    fs.mkdirSync(invalidBackup);
    await app.evaluate(({ dialog }, directory) => {
      dialog.showOpenDialog = async () => ({
        canceled: false,
        filePaths: [directory],
      });
    }, invalidBackup);
    let restoreMessage = "";
    const handleRestoreDialog = (dialog) => {
      if (dialog.type() === "alert") restoreMessage = dialog.message();
      dialog.accept();
    };
    window.on("dialog", handleRestoreDialog);
    await click("Restore a copy");
    window.off("dialog", handleRestoreDialog);
    assert.match(restoreMessage, /Restore rejected/);
    console.log(
      "Backup UI covers French and English success, cancellation and failure OK",
    );
  } finally {
    repo.close();
    await app.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
