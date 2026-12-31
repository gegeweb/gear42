const { copyFileSync, mkdirSync } = require("node:fs");
const { join } = require("node:path");

const output = join(__dirname, "..", "dist", "desktop");
mkdirSync(output, { recursive: true });
copyFileSync(
  join(__dirname, "..", "desktop", "xlsx-worker.mjs"),
  join(output, "xlsx-worker.mjs"),
);
