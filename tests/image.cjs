const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { join } = require("node:path");
const { SQLite } = require("../dist/desktop/sqlite");
const { Service } = require("../dist/desktop/service");
const { asset, original } = require("../dist/desktop/image-store");
const { internalSheet, sheetHTML } = require("../dist/desktop/internal-sheet");
const {
  emptyFilters,
  filterItems,
  incomplete,
} = require("../dist/desktop/search");

test("Image ownership, revision, restoration, backup and publication", (t) => {
  const root = fs.mkdtempSync(
    join(require("node:os").tmpdir(), "gear42-images-"),
  );
  const repo = new SQLite(root),
    service = new Service(repo);
  t.after(() => {
    repo.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  const catalog = service.create("A"),
    dir = join(root, catalog.id, "media");
  const stage = () =>
    repo.stage(
      asset(
        original(join(__dirname, "../resources/branding/gear42-light.png")),
        Buffer.from("small"),
        Buffer.from("large"),
      ),
      "sample.png",
    ).photo;
  const filter = (c, quality) =>
    filterItems(c, { ...emptyFilters, quality }, new Set([""]), false);
  const first = catalog.articles[0];
  assert.equal(filter(catalog, "photo").length, 2);
  assert.deepEqual(
    filter(catalog, "enrich").map((a) => a.id),
    catalog.articles
      .filter((a) => incomplete(catalog, a).length)
      .map((a) => a.id),
  );
  const canceled = stage();
  const photo = { ...stage(), rights: "allowed", credit: "<studio>" };
  assert.deepEqual(fs.readdirSync(dir), []);
  const save = (a, image) => service.update(a.id, { ...a, image }).articles[0];
  assert.throws(() => save(first, canceled));
  const a = save(first, photo);
  assert.equal(a.identification.review, 1);
  assert.equal(
    filter(repo.read(), "review").some((x) => x.id === a.id),
    true,
  );
  assert.equal(filter(repo.read(), "photo").length, 1);
  const print = (c, illustration) =>
    sheetHTML(
      internalSheet(
        c,
        a.id,
        {
          revision: c.articles[0].revision,
          token: c.token,
          lang: "fr",
          illustration,
        },
        (p) => repo.preview(p),
      ),
    );
  assert.match(print(repo.read(), "required"), /&lt;studio&gt;/);
  assert.doesNotMatch(print(repo.read(), "none"), /<img|studio/);
  const second = save(a, stage());
  assert.throws(() => print(repo.read(), "required"));
  assert.doesNotMatch(print(repo.read(), "auto"), /<img/);
  const removed = save(second, null);
  assert(!removed.image);
  const restored = service.update(a.id, {
    ...removed,
    restore: {
      revision: removed.revision,
      source: a.revision,
      fields: ["image"],
      reason: "Correction",
    },
  });
  assert.deepEqual({ ...restored.articles[0].image }, photo);
  assert.throws(() => save(restored.articles[1], photo));
  repo.close();
  const backup = join(root, "backup");
  fs.cpSync(join(root, catalog.id), join(backup, catalog.id), {
    recursive: true,
  });
  const copy = new SQLite(backup);
  try {
    copy.open(catalog.id);
    assert(copy.read().thumbnails[photo.id]);
    assert(copy.preview(photo));
  } finally {
    copy.close();
  }
  const other = service.create("B");
  assert.throws(() => save(other.articles[0], photo));
  assert.deepEqual(repo.read().thumbnails, {});
  service.open(catalog.id);
  fs.renameSync(join(dir, photo.id + ".original"), join(dir, "moved"));
  assert.equal(filter(repo.read(), "photo").length, 2);
  assert.throws(() => print(repo.read(), "required"));
  assert.doesNotMatch(print(repo.read(), "auto"), /<img|studio/);
});
