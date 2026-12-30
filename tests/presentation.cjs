const test = require("node:test");
const assert = require("node:assert/strict");
const { DatabaseSync } = require("node:sqlite");
const { randomUUID } = require("node:crypto");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { Service } = require("../dist/desktop/service");
const { SQLite } = require("../dist/desktop/sqlite");
const { documentJSON, fieldIds } = require("../dist/desktop/presentation");

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "gear42-presentation-"));
  const repo = new SQLite(root),
    service = new Service(repo),
    c = service.create("A");
  const db = new DatabaseSync(join(root, c.id, "catalog.sqlite"), {
    readOnly: true,
  });
  t.after(() => {
    db.close();
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const update = (a, value, options = {}) =>
    service.update(a.id, { ...a, presentationEdit: { value, ...options } });
  const reopen = () => {
    repo.close();
    return service.open(c.id);
  };
  return { c, db, update, reopen };
}
const paragraph = (text) => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});
test("structured documents, local uses and translation revisions survive restart", (t) => {
  const { c, db, update, reopen } = fixture(t);
  const [a] = c.articles;
  const p = structuredClone(a.presentation);
  p.detail.fr.blocks.push(
    {
      type: "heading",
      level: 3,
      content: [
        {
          type: "text",
          text: " <literal> ",
          marks: ["bold", "underline"],
          href: "https://example.org/",
        },
      ],
    },
    { type: "list", ordered: true, items: [[{ type: "text", text: "A" }]] },
  );
  p.short.fr = "  Français  ";
  p.uses.reverse();
  p.uses.splice(1, 0, {
    id: randomUUID(),
    shared: false,
    label: {
      fr: "Local",
      en: "Use",
      revision: 0,
      sourceRevision: 0,
      confirmed: false,
      bind: true,
    },
  });
  update(a, p);
  let [saved] = reopen().articles;
  assert.equal(saved.identification.review, 1);
  assert.deepEqual(saved.presentation.detail.fr, p.detail.fr);
  assert.deepEqual(saved.presentation.detail.en, a.presentation.detail.en);
  assert.equal(saved.presentation.short.fr, "  Français  ");
  assert.deepEqual(
    saved.presentation.uses.map((u) => u.id),
    p.uses.map((u) => u.id),
  );
  assert.equal(saved.presentation.uses[1].label.sourceRevision, 1);
  assert.equal(
    db
      .prepare(
        "SELECT count(*) n FROM description_translation_state WHERE translation_state='needs_update'",
      )
      .get().n,
    2,
  );
  assert.throws(() => update(a, p), /Stale/);
  const confirmed = structuredClone(saved.presentation);
  confirmed.detail.bind = true;
  confirmed.short.en = "Edited";
  confirmed.short.confirmed = false;
  confirmed.short.bind = true;
  update(saved, confirmed);
  saved = reopen().articles[0];
  assert.equal(saved.presentation.detail.sourceRevision, 2);
  assert.equal(saved.presentation.detail.revision, 2);
  assert.equal(saved.presentation.short.confirmed, false);
  assert.equal(saved.presentation.short.sourceRevision, 2);
  const removed = structuredClone(saved.presentation);
  removed.short.fr = "";
  removed.short.en = "";
  assert.throws(() => update(saved, removed), /confirmation/);
  update(saved, removed, { removeTranslated: true });
  const again = reopen().articles[0];
  const restored = structuredClone(again.presentation);
  restored.short.fr = "New";
  assert.ok(
    update(again, restored).articles[0].presentation.short.revision > 2,
  );
});
test("private notes preserve validation and invalid documents roll back", (t) => {
  const { c, update, reopen } = fixture(t);
  const [a] = c.articles;
  const p = structuredClone(a.presentation);
  p.note = { version: 1, kind: "internalNote", blocks: [paragraph("Private")] };
  update(a, p);
  const [saved] = reopen().articles;
  assert.equal(saved.identification.review, 2);
  assert.deepEqual(saved.presentation.note, p.note);
  for (const invalid of [
    { type: "property", propertyId: fieldIds.net_kg },
    { type: "text", text: "x", marks: ["underline"] },
    { type: "text", text: "x", href: "javascript:alert(1)" },
  ]) {
    const bad = structuredClone(p);
    bad.short.fr = "Rollback";
    bad.note.blocks[0].content = [invalid];
    assert.throws(() => update(saved, bad), /Invalid presentation/);
  }
  assert.deepEqual(reopen().articles[0], saved);
  let run = { type: "property", propertyId: fieldIds.impedance };
  for (let i = 0; i < 14; i++)
    run = { type: "ifPresent", propertyId: fieldIds.impedance, content: [run] };
  assert.throws(() =>
    documentJSON(
      {
        version: 1,
        kind: "description",
        blocks: [{ type: "paragraph", content: [run] }],
      },
      "description",
    ),
  );
});
test("shared edits require a fresh confirmed batch and local copies stay isolated", (t) => {
  const { c, db, update, reopen } = fixture(t);
  const [a, b] = c.articles;
  const p = structuredClone(b.presentation);
  p.uses = [a.presentation.uses[0]];
  const attached = update(b, p);
  const edit = structuredClone(attached.articles[1].presentation);
  edit.uses[0].label.en = "Monitor";
  edit.uses[0].label.bind = true;
  assert.throws(() => update(attached.articles[1], edit), /confirmation/);
  assert.throws(
    () => update(attached.articles[1], edit, { sharedToken: c.token }),
    /Stale/,
  );
  assert.deepEqual(reopen(), attached);
  const [first, second] = update(attached.articles[1], edit, {
    sharedToken: attached.token,
  }).articles;
  assert.equal(first.presentation.uses[0].label.en, "Monitor");
  assert.equal(first.identification.review, 1);
  assert.equal(second.identification.review, 0);
  assert.equal(
    db
      .prepare(
        "SELECT count(*) n FROM article_revision WHERE change_id=(SELECT change_id FROM article_revision WHERE article_id=? ORDER BY revision DESC LIMIT 1)",
      )
      .get(first.id).n,
    2,
  );
  const local = structuredClone(second.presentation);
  local.uses[0] = {
    id: randomUUID(),
    shared: false,
    label: {
      fr: "Mine",
      en: "",
      revision: 0,
      sourceRevision: 0,
      confirmed: false,
    },
  };
  update(second, local);
  assert.deepEqual(reopen().articles[0], first);
  const invalid = structuredClone(first.presentation);
  invalid.uses.push(local.uses[0]);
  assert.throws(() => update(first, invalid));
  assert.deepEqual(reopen().articles[0], first);
});
