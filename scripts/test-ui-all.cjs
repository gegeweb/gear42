const { spawnSync } = require("node:child_process");

const tests = [
  "window",
  "search-window",
  "catalog-items-window",
  "technical-window",
  "enrichment-window",
  "pdf-window",
  "product-window",
  "planner-window",
  "backup-window",
  "image-window",
  "csv-window",
];

for (const test of tests) {
  console.log(`\n--- Electron UI: ${test} ---`);
  const result = spawnSync(process.execPath, [`tests/${test}.cjs`], {
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.signal) {
    console.error(`${test} terminated by ${result.signal}`);
    process.exitCode = 1;
    break;
  }
  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
    break;
  }
}
