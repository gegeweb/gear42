const assert = require("node:assert/strict");
const test = require("node:test");
const { join } = require("node:path");
const {
  packagedSessionDataPath,
  packagedUserDataPath,
  qualificationPathInside,
  validateQualificationRoot,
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

test("qualification file destinations stay inside the resolved session", () => {
  const fs = require("node:fs");
  const os = require("node:os");
  const root = fs.mkdtempSync(join(os.tmpdir(), "gear42-dialog-"));
  const session = join(root, "session");
  const external = join(root, "external");
  fs.mkdirSync(session);
  fs.mkdirSync(external);
  fs.symlinkSync(external, join(session, "redirect"));
  try {
    assert.equal(
      qualificationPathInside(join(session, "exports", "sheet.pdf"), session),
      true,
    );
    assert.equal(
      qualificationPathInside(join(session, "redirect", "sheet.pdf"), session),
      false,
    );
    assert.equal(
      qualificationPathInside(join(external, "sheet.pdf"), session),
      false,
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("qualification rejects relative roots and production path overlap", () => {
  const fs = require("node:fs");
  const os = require("node:os");
  const root = fs.mkdtempSync(join(os.tmpdir(), "gear42-isolation-check-"));
  try {
    assert.throws(() => validateQualificationRoot("relative", {}), /absolute/);
    assert.throws(() => validateQualificationRoot("", {}), /absolute/);
    assert.throws(
      () =>
        validateQualificationRoot(join(root, "userData", "session"), {
          userData: join(root, "userData"),
        }),
      /overlaps production userData/,
    );
    assert.equal(fs.existsSync(join(root, "userData", "session")), false);
    assert.equal(
      validateQualificationRoot(join(root, "safe-session"), {
        userData: join(root, "production"),
      }),
      fs.realpathSync(join(root, "safe-session")),
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("qualification resolves symlink roots before checking overlap", () => {
  const fs = require("node:fs");
  const os = require("node:os");
  const root = fs.mkdtempSync(join(os.tmpdir(), "gear42-isolation-link-"));
  const production = join(root, "production");
  const link = join(root, "alias");
  fs.mkdirSync(production);
  fs.symlinkSync(production, link);
  try {
    assert.throws(
      () => validateQualificationRoot(link, { userData: production }),
      /overlaps production userData/,
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
