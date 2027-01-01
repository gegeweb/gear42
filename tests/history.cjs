const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { SQLite } = require("../dist/desktop/sqlite");
const { Service } = require("../dist/desktop/service");
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "gear42-history-"));
  const repo = new SQLite(root),
    service = new Service(repo);
  let c = service.create("A");
  repo.close();
  const db = new DatabaseSync(join(root, c.id, "catalog.sqlite"));
  const brand = c.directory.brand[0].id;
  const addFixtureSku = (item, sku) => {
    db.prepare(
      "UPDATE article SET brand_id=?,brand_reason=NULL,sku_reason=NULL WHERE id=?",
    ).run(brand, item.id);
    const current = db
      .prepare(
        "SELECT id FROM manufacturer_ref WHERE article_id=? AND role='primary' AND valid_until IS NULL",
      )
      .get(item.id);
    if (!current)
      db.prepare(
        "INSERT INTO manufacturer_ref VALUES(?,?,?, ?,?,'primary','2027-01-01',NULL,NULL)",
      ).run(randomUUID(), item.id, brand, sku, sku);
  };
  addFixtureSku(c.articles[0], "FIXTURE-X8");
  addFixtureSku(c.articles[1], "FIXTURE-BASS42");
  db.close();
  repo.open(c.id);
  c = repo.read();
  const peer = new SQLite(root);
  peer.open(c.id);
  t.after(() => {
    repo.close();
    peer.close();
    rmSync(root, { recursive: true, force: true });
  });
  const update = (a, changes = {}, identity = {}) =>
    service
      .update(a.id, {
        ...a,
        ...changes,
        identification: { ...a.identification, ...identity },
      })
      .articles.find((x) => x.id === a.id);
  const restore = (a, fields, source = 1, reason = "Correction") =>
    update(a, { restore: { revision: a.revision, fields, source, reason } });
  return { repo, peer, update, restore, c };
}
test("effective changes, review, archive and idempotent retry", (t) => {
  const { repo, update, c } = fixture(t);
  const [a] = c.articles;
  assert.equal(update(a).revision, 1);
  const archived = update(a, {}, { archived: true });
  assert.equal(archived.identification.review, 2);
  assert.equal(repo.history(a.id)[0].origin, "archive");
  const data = { net_kg: 4, changeId: randomUUID() };
  const pending = update(archived, data);
  assert.equal(pending.identification.review, 1);
  assert.equal(pending.lastValidatedAt, a.lastValidatedAt);
  assert.equal(pending.archivedAt, archived.archivedAt);
  assert.deepEqual(update(archived, data), pending);
  assert.throws(() => update(archived, { ...data, net_kg: 5 }), /mismatch/);
  assert.equal(repo.history(a.id).length, 3);
  const valid = update(pending, {}, { review: 2 });
  assert.equal(valid.identification.review, 2);
  assert.equal(repo.history(a.id)[0].origin, "validate");
  const changed = update(valid, {}, { model: "X9" });
  assert.equal(changed.identification.review, 1);
  assert.deepEqual(repo.history(a.id)[0].fields, ["model", "review"]);
});
test("physical requirements, exemptions and immutable reference", (t) => {
  const { repo, update, c } = fixture(t);
  const a = c.articles[1],
    id = { review: 2, skuReason: "", brandReason: "" };
  assert.throws(() => update(a, {}, id), /physical/);
  assert.throws(() => update(a, { net_kg: 0 }, id), /physical/);
  assert.throws(
    () => update(a, {}, { ...id, kind: 4, brandReason: "generic" }),
    /exemption/,
  );
  assert.throws(() => update(a, {}, { reference: "999999" }), /Immutable/);
  assert.throws(
    () =>
      update(a, {
        physical: { dimensions: [1, -1, 2], distributedReason: "" },
      }),
    /dimensions/,
  );
  assert.equal(repo.history(a.id).length, 1);
  const valid = update(
    a,
    {
      net_kg: 4,
      physical: { dimensions: [10, 20, 30], distributedReason: "" },
    },
    id,
  );
  assert.equal(valid.identification.review, 2);
  assert.equal(repo.history(a.id)[0].significant, true);
  const next = update(valid, {
    physical: { dimensions: [10, 30, 30], distributedReason: "" },
  });
  assert.equal(next.identification.review, 1);
  const kit = update(
    next,
    {
      net_kg: null,
      physical: {
        dimensions: [null, null, null],
        distributedReason: "Two cases",
      },
    },
    { ...id, kind: 3 },
  );
  assert.equal(kit.identification.review, 2);
});
test("complete identity requires a manufacturer SKU or a generic or in-house brand", (t) => {
  const { c } = fixture(t);
  const item = c.articles[1];
  const { checkInput } = require("../dist/desktop/validation");
  const data = { ...item, name: item.name, net_kg: 1 };
  const physical = {
    dimensions: [100, 200, 300],
    distributedReason: "",
  };
  const manufacturer = {
    ...item.identification,
    review: 2,
    brandId: c.directory.brand[0].id,
    brand: c.directory.brand[0].name,
    brandReason: "",
    sku: "",
    skuReason: "none",
  };
  assert.throws(
    () => checkInput(data, manufacturer, physical, () => true, true),
    /Missing identity/,
  );
  assert.doesNotThrow(() =>
    checkInput(
      data,
      {
        ...manufacturer,
        brandId: "",
        brandReason: "none",
        sku: "",
        skuReason: "generic",
      },
      physical,
      (key) => key === "generic",
      true,
    ),
  );
  assert.doesNotThrow(() =>
    checkInput(
      data,
      {
        ...manufacturer,
        brandId: "",
        brandReason: "none",
        sku: "",
        skuReason: "internal",
      },
      physical,
      (key) => key === "in_house",
      true,
    ),
  );
  assert.throws(
    () =>
      checkInput(
        data,
        {
          ...manufacturer,
          brandId: "",
          brandReason: "none",
          sku: "",
          skuReason: "generic",
        },
        physical,
        () => false,
        true,
      ),
    /Invalid exemption/,
  );
  assert.doesNotThrow(() =>
    checkInput(
      data,
      { ...manufacturer, sku: "FIXTURE-001", skuReason: "" },
      physical,
      () => true,
      true,
    ),
  );
  for (const reason of ["generic", "internal"])
    assert.doesNotThrow(() =>
      checkInput(
        data,
        {
          ...manufacturer,
          brandId: "",
          brand: "",
          brandReason: reason,
          sku: "",
          skuReason: "",
        },
        physical,
        () => true,
        true,
      ),
    );
  assert.throws(
    () =>
      checkInput(
        data,
        {
          ...manufacturer,
          brandId: "",
          brand: "",
          brandReason: "none",
          sku: "",
          skuReason: "none",
        },
        physical,
        () => true,
        true,
      ),
    /Missing identity/,
  );
});
test("selective restoration is append-only, reversible and never revalidates", (t) => {
  const { repo, update, restore, c } = fixture(t);
  const [a] = c.articles;
  const edited = update(a, { name: "Later", net_kg: 7 }, { code: "CUSTOM" });
  const other = update(edited, {}, { commercial: 2 });
  assert.throws(() => restore(other, ["review"]));
  assert.throws(() => restore(other, ["code"], 1, " "));
  assert.throws(() => restore(other, ["code"], other.revision));
  const restored = restore(other, ["code", "net_kg"]);
  assert.equal(restored.code, a.code);
  assert.ok(restored.identification.history.includes("CUSTOM"));
  assert.equal(restored.net_kg, 12);
  assert.equal(restored.name, "Later");
  assert.equal(restored.identification.commercial, 2);
  assert.equal(restored.identification.review, 1);
  const event = repo.history(a.id)[0];
  assert.equal(event.origin, "restore");
  assert.deepEqual(event.sources, [1]);
  assert.equal(event.reason, "Correction");
  assert.equal(restore(restored, ["net_kg"], 2).net_kg, 7);
  assert.equal(repo.history(a.id).length, 5);
});
test("restore source text as a new revision without confirming old translations", (t) => {
  const { restore, update, c } = fixture(t);
  const [a] = c.articles;
  const p = structuredClone(a.presentation);
  p.short.fr = "New";
  p.note = {
    version: 1,
    kind: "internalNote",
    blocks: [{ type: "paragraph", content: [{ type: "text", text: "Keep" }] }],
  };
  const next = update(a, { presentationEdit: { value: p } });
  const restored = restore(next, ["short"]);
  assert.equal(restored.presentation.short.fr, a.presentation.short.fr);
  assert.equal(restored.presentation.short.confirmed, false);
  assert.equal(restored.presentation.short.revision, 3);
  assert.deepEqual(restored.presentation.note, p.note);
});
test("independent windows allow unrelated saves and reject stale edits even after a revert", (t) => {
  const { repo, peer, update, c } = fixture(t);
  const [a, b] = c.articles;
  const changed = update(a, { net_kg: 8 });
  update(changed, { net_kg: a.net_kg });
  new Service(peer).update(b.id, { ...b, name: "Independent" });
  assert.throws(
    () => new Service(peer).update(a.id, { ...a, name: "Outdated" }),
    /Stale/,
  );
  assert.equal(repo.history(a.id).length, 3);
  assert.equal(repo.history(b.id).length, 2);
});
test("shared usage conflicts are limited to linked articles", (t) => {
  const { c, repo, update } = fixture(t);
  const [a, b] = c.articles;
  const u = a.presentation.uses[0];
  const sharedBase = {
    [u.id]: { label: u.label, revisions: { [a.id]: a.revision } },
  };
  const value = structuredClone(a.presentation);
  value.uses[0].label.fr = "Stage";
  const independent = update(b, { name: "Other" });
  const next = update(a, { presentationEdit: { value, sharedBase } });
  assert.equal(next.presentation.uses[0].label.fr, "Stage");
  const linked = structuredClone(independent.presentation);
  linked.uses = [next.presentation.uses[0]];
  update(independent, { presentationEdit: { value: linked } });
  const stale = structuredClone(next.presentation);
  stale.uses[0].label.fr = "Changed";
  const wrong = {
    [u.id]: {
      label: next.presentation.uses[0].label,
      revisions: { [a.id]: next.revision },
    },
  };
  assert.throws(
    () =>
      update(next, { presentationEdit: { value: stale, sharedBase: wrong } }),
    /Stale shared/,
  );
  assert.equal(repo.history(a.id)[0].revision, next.revision);
});
test("duplicate manufacturer SKU requires a reason in the same transaction", (t) => {
  const { c, repo, update } = fixture(t);
  const [a, b] = c.articles;
  const fields = {
    brandId: a.identification.brandId,
    brand: a.identification.brand,
    sku: "42",
    skuReason: "",
  };
  update(a, {}, fields);
  assert.throws(() => update(b, {}, fields), /exception/);
  assert.equal(repo.history(b.id).length, 1);
  update(b, { skuException: "Shared manufacturer reference" }, fields);
  assert.equal(repo.history(b.id)[0].reason, "Shared manufacturer reference");
});
test("interleaved session saves merge distinct keys and reject overlapping changes", () => {
  const { mergeSession } = require("../dist/desktop/history");
  const base = {
      technical: [
        ["a", 1],
        ["b", 2],
      ],
    },
    local = {
      technical: [
        ["a", 3],
        ["b", 2],
      ],
    };
  assert.deepEqual(
    mergeSession(base, local, {
      technical: [
        ["a", 1],
        ["b", 4],
      ],
    }),
    {
      technical: [
        ["a", 3],
        ["b", 4],
      ],
    },
  );
  assert.throws(
    () => mergeSession(base, local, { technical: [["a", 5]] }),
    /Stale/,
  );
});
