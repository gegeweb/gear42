const test = require("node:test"),
  assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs"),
  { join } = require("node:path");
const { SQLite } = require("../dist/desktop/sqlite"),
  { Service } = require("../dist/desktop/service");
test("catalog isolation, persistence and validation", (t) => {
  const root = mkdtempSync(join(require("node:os").tmpdir(), "gear42-"));
  const repo = new SQLite(root),
    service = new Service(repo);
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true });
  });
  const a = service.create("A"),
    item = a.articles[0];
  assert.deepEqual(
    a.articles.map((article) => article.code),
    ["DEMO-001", "DEMO-002"],
  );
  assert.throws(() => service.update(item.id, { ...item, name: " " }));
  assert.throws(() => service.open("../"));
  assert.throws(() => service.preferences("en", "red"));
  assert.throws(() => service.update(item.id, { ...item, net_kg: -1 }));
  const ruleId = require("node:crypto").randomUUID();
  const plannerProfile = {
    version: 1,
    compatibilityRules: [
      {
        id: ruleId,
        revision: 1,
        domain: "mechanical",
        usage: "stand",
        mode: "fixed",
        criteria: [],
      },
    ],
    compatibilityAssessments: [
      {
        id: require("node:crypto").randomUUID(),
        peer: a.articles[1].id,
        scope: "mechanical/stand/fixed",
        declarations: [],
        decision: {
          outcome: "conditional",
          reason: "Fictitious reviewed assessment",
        },
        ruleRevisions: { [ruleId]: 1 },
        leftRevision: item.revision + 1,
        rightRevision: a.articles[1].revision,
        reviewed: true,
        publish: false,
        outcome: "Sous conditions",
      },
    ],
    requirements: [
      {
        id: require("node:crypto").randomUUID(),
        name: "Mounting support",
        condition: "For stand use",
        quantity: 1,
        per: "item",
        mandatory: true,
        group: "default",
        candidates: [
          {
            article: a.articles[1].id,
            capacity: 1,
            share: false,
            mode: "stand",
          },
        ],
        publish: true,
      },
    ],
    composition: [
      {
        article: a.articles[1].id,
        quantity: 2,
        role: "included",
        compartment: "",
        publish: false,
      },
    ],
  };
  service.update(item.id, {
    ...item,
    name: "Test '42",
    net_kg: 0,
    impedance: null,
    description: "Demo",
    plannerProfile,
  });
  service.preferences("en", "light");
  const b = service.create("B");
  assert.throws(() => service.update(item.id, item));
  repo.close();
  const saved = service.open(a.id);
  assert.equal(saved.articles[0].name, "Test '42");
  assert.equal(saved.articles[0].net_kg, 0);
  assert.equal(saved.articles[0].impedance, null);
  assert.equal(saved.articles[0].description, "Demo");
  assert.deepEqual(saved.articles[0].plannerProfile, plannerProfile);
  const internal = require("../dist/desktop/internal-sheet").internalSheet(
    saved,
    item.id,
    { revision: saved.articles[0].revision, token: saved.token, lang: "en" },
  );
  assert(
    internal.plannerLines.some((line) => line.includes("Mounting support")),
  );
  assert.equal(saved.theme, "light");
  assert.equal(saved.locale, "en");
  assert.deepEqual(service.open(b.id), b);
  const db = new (require("node:sqlite").DatabaseSync)(
    join(root, a.id, "catalog.sqlite"),
  );
  db.exec("PRAGMA user_version=16");
  db.close();
  assert.throws(() => service.open(a.id), /Unsupported/);
});

test("association identity, cycles, revision scope and draft isolation", () => {
  const {
    makeLink,
    checkLink,
    delta,
    saveLinks,
    relations,
  } = require("../dist/ui/relations");
  const t = (fr, en) => en;
  const a = makeLink("one", "a", "b", 0);
  assert.match(checkLink(makeLink("two", "a", "b", 0), [a], t), /Already/);
  assert.equal(checkLink(makeLink("two", "b", "a", 0), [a], t), "");
  assert.match(
    checkLink(makeLink("two", "a", "b", 2), [a], t),
    /not available/,
  );
  const base = { links: [a], journal: [] };
  assert.equal(delta(base, [{ ...a, note: "internal" }]).affected.size, 0);
  assert.deepEqual([...delta(base, [{ ...a, inverse: true }]).affected], ["b"]);
  assert.equal(delta(base, [{ ...a, removed: "obsolete" }]).affected.size, 2);
  const catalog = {
    id: "test",
    token: "token",
    articles: [
      { id: "a", revision: 1 },
      { id: "b", revision: 3 },
    ],
    relationships: [a],
    relationshipEvents: [],
  };
  assert.equal(
    saveLinks(catalog, "a", base, [{ ...a, removed: "obsolete" }]).links.length,
    1,
  );
  assert.deepEqual(
    saveLinks(catalog, "a", base, [{ ...a, note: "internal" }])
      .articleRevisions,
    { a: 1, b: 3 },
  );
  assert.equal(relations(catalog).journal.length, 0);
  assert.equal(relations({ ...catalog, id: "another" }).links.length, 1);
});

test("logistics profile is versioned with the article and survives reopening", (t) => {
  const { mkdtempSync, rmSync } = require("node:fs");
  const { tmpdir } = require("node:os");
  const root = mkdtempSync(join(tmpdir(), "gear42-logistics-"));
  const repo = new SQLite(root),
    service = new Service(repo);
  t.after(() => {
    repo.close();
    rmSync(root, { recursive: true, force: true });
  });
  const catalog = service.create("Logistics profile"),
    article = catalog.articles[0];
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
    source: "Fiche constructeur",
    verified: false,
    amount: "",
    currency: "EUR",
    configurations: [
      {
        id: require("node:crypto").randomUUID(),
        revision: 1,
        name: "M",
        contents: [
          {
            article: catalog.articles[1].id,
            quantity: 2,
            role: "content",
            compartment: "left",
          },
        ],
        tareKg: 15,
        payloadLimitKg: 40,
        grossLimitKg: 55,
        partialAllowed: true,
        status: "confirmed",
        publish: false,
        weighings: [
          {
            id: require("node:crypto").randomUUID(),
            configRevision: 1,
            grossKg: 47.4,
            date: "2026-12-31T12:00:00.000Z",
            source: "Scale record",
            proof: "record-1",
          },
        ],
      },
    ],
  };
  const saved = service.update(article.id, {
    ...article,
    logisticsProfile,
  });
  assert.deepEqual(saved.articles[0].logisticsProfile, logisticsProfile);
  assert.ok(saved.articles[0].revision > article.revision);
  assert.ok(repo.history(article.id)[0].fields.includes("logisticsProfile"));
  assert.throws(
    () =>
      service.update(article.id, {
        ...saved.articles[0],
        logisticsProfile: { ...logisticsProfile, version: 2 },
      }),
    /Invalid logistics profile/,
  );
  repo.close();
  assert.deepEqual(
    service.open(catalog.id).articles[0].logisticsProfile,
    logisticsProfile,
  );
  const reopened = service.open(catalog.id);
  const sheet = require("../dist/desktop/internal-sheet").internalSheet(
    reopened,
    article.id,
    {
      revision: reopened.articles[0].revision,
      token: reopened.token,
      lang: "en",
    },
  );
  assert(sheet.plannerLines.some((line) => line.includes("Configuration")));
});
