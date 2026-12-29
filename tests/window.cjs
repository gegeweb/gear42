const { _electron } = require("playwright-core");
const { mkdtempSync, rmSync } = require("node:fs");
const root = mkdtempSync(
  require("node:path").join(require("node:os").tmpdir(), "gear42-ui-"),
);
async function test() {
  const app = await _electron.launch({
    args: ["--user-data-dir=" + root, "."],
    timeout: 12000,
  });
  try {
    const w = await app.firstWindow();
    w.setDefaultTimeout(4000);
    const click = (name) =>
      w.getByRole("button", { name, exact: true }).click();
    await w.locator("input").fill("A");
    await click("Créer la démo");
    await click("Enceintes");
    await w.locator("section button").dblclick();
    await click("Modifier");
    await w.locator("dialog input").fill("Test 42");
    await click("Enregistrer");
    await click("EN");
    await w.locator("select").last().selectOption("light");
    await w.locator("main.light").waitFor();
    await click("About");
    await w.getByText("Gear42 — Don't PIMic!").waitFor();
    await click("×");
    await click("+ Catalog");
    await w.locator("dialog input").fill("B");
    await click("Create demo");
    await w
      .locator("section")
      .getByText(/L-Acoustics/)
      .waitFor();
    await w.locator("select").first().selectOption({ label: "A" });
    await w
      .locator("main.light section")
      .getByText(/Test 42/)
      .waitFor();
    console.log("Electron UI OK");
  } finally {
    await app.close();
    rmSync(root, { recursive: true });
  }
}
test().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
