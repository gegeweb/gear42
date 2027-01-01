const assert = require("node:assert/strict");
const test = require("node:test");
const { join } = require("node:path");
const {
  packagedSessionDataPath,
  packagedUserDataPath,
} = require("../dist/desktop/app-paths.js");

test("packaged data stays isolated from the development userData directory", () => {
  const appData = "/Users/example/Library/Application Support";
  const development = join(appData, "Gear42");

  assert.equal(packagedUserDataPath(appData), join(development, "Packaged"));
  assert.equal(
    packagedSessionDataPath(appData),
    join(development, "Packaged", "Session"),
  );
  assert.notEqual(packagedUserDataPath(appData), development);
});
