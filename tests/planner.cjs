const test = require("node:test");
const assert = require("node:assert/strict");
const {
  expandComposition,
  resolveRequirements,
  withProvidedAccessories,
  validatePlannerProfile,
} = require("../dist/desktop/planner.js");
const { calculateLoad } = require("../dist/desktop/logistics.js");
const a = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const b = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const c = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

test("composition expands nested sets, aggregates duplicates and reports indirect cycles", () => {
  const expanded = expandComposition(
    a,
    2,
    new Map([
      [
        a,
        [
          {
            article: b,
            quantity: 1,
            role: "included",
            compartment: "",
            publish: false,
          },
          {
            article: c,
            quantity: 1,
            role: "included",
            compartment: "",
            publish: false,
          },
        ],
      ],
      [
        b,
        [
          {
            article: c,
            quantity: 2,
            role: "included",
            compartment: "",
            publish: false,
          },
        ],
      ],
    ]),
  );
  assert.deepEqual(expanded.demand, { [c]: 6 });
  assert.deepEqual(expanded.cycles, []);
  const cycle = expandComposition(
    a,
    1,
    new Map([
      [
        a,
        [
          {
            article: b,
            quantity: 1,
            role: "included",
            compartment: "",
            publish: false,
          },
        ],
      ],
      [
        b,
        [
          {
            article: c,
            quantity: 1,
            role: "included",
            compartment: "",
            publish: false,
          },
        ],
      ],
      [
        c,
        [
          {
            article: a,
            quantity: 1,
            role: "included",
            compartment: "",
            publish: false,
          },
        ],
      ],
    ]),
  );
  assert.deepEqual(cycle.cycles, [[a, b, c, a]]);
  assert.deepEqual(cycle.demand, {});
});

test("requirements choose an admitted alternative and keep shared capacity bounded", () => {
  const need = (id, article, share) => ({
    id,
    name: id,
    condition: "",
    quantity: 3,
    per: "item",
    mandatory: true,
    group: "outputs",
    candidates: [{ article, capacity: 4, share, mode: "A" }],
    publish: false,
  });
  const shared = resolveRequirements(
    [need(a, b, true), need(c, b, true)],
    { [b]: 1 },
    { items: 1, batches: 1, scopes: 1 },
  );
  assert.deepEqual(
    shared.map((row) => row.status),
    ["covered", "partial"],
  );
  assert.deepEqual(
    shared.map((row) => row.supplied),
    [3, 1],
  );
  const dedicated = resolveRequirements(
    [need(a, b, false), need(c, b, false)],
    { [b]: 1 },
    { items: 1, batches: 1, scopes: 1 },
  );
  assert.deepEqual(
    dedicated.map((row) => row.status),
    ["covered", "missing"],
  );
});

test("provided accessories cover needs once and ignore removed relationships", () => {
  const available = withProvidedAccessories(
    { [b]: 2 },
    [{ article: a, quantity: 2 }],
    [
      { from: a, to: b, type: 0, qty: 1, removed: "" },
      { from: a, to: c, type: 0, qty: 4, removed: "removed" },
    ],
  );
  assert.deepEqual(available, { [b]: 2 });
  assert.deepEqual(
    withProvidedAccessories(
      {},
      [{ article: a, quantity: 2 }],
      [{ from: a, to: b, type: 0, qty: 1, removed: "" }],
    ),
    { [b]: 2 },
  );
});

test("requirement solver backtracks to preserve scarce candidates for later needs", () => {
  const need = (id, candidates) => ({
    id,
    name: id,
    condition: "",
    quantity: 1,
    per: "item",
    mandatory: true,
    group: "default",
    candidates,
    publish: false,
  });
  const candidate = (article) => ({
    article,
    capacity: 1,
    share: false,
    mode: "exclusive",
  });
  const result = resolveRequirements(
    [need(a, [candidate(b), candidate(c)]), need(c, [candidate(b)])],
    { [b]: 1, [c]: 1 },
    { items: 1, batches: 1, scopes: 1 },
  );
  assert.deepEqual(
    result.map((row) => row.status),
    ["covered", "covered"],
  );
  assert.deepEqual(
    result.map((row) => row.selected),
    [c, b],
  );
});

test("requirement search is bounded and marks partial allocations", () => {
  const resources = Array.from({ length: 10 }, (_, index) => `${index}`);
  const requirements = Array.from({ length: 12 }, (_, index) => ({
    id: `${index}`,
    name: `Need ${index}`,
    condition: "",
    quantity: 1,
    per: "item",
    mandatory: true,
    group: "default",
    candidates: resources.map((article) => ({
      article,
      capacity: 1,
      share: false,
      mode: "exclusive",
    })),
    publish: false,
  }));
  const result = resolveRequirements(
    requirements,
    Object.fromEntries(resources.map((id) => [id, 1])),
    { items: 1, batches: 1, scopes: 1 },
  );
  assert.equal(
    result.every((row) => row.searchComplete === false),
    true,
  );
});

test("resource modes are mutually exclusive on the same assigned item", () => {
  const make = (id, mode) => ({
    id,
    name: id,
    condition: "",
    quantity: 1,
    per: "item",
    mandatory: true,
    group: "default",
    candidates: [{ article: a, capacity: 1, share: true, mode }],
    publish: false,
  });
  const result = resolveRequirements(
    [make(b, "parallel"), make(c, "series")],
    { [a]: 1 },
    { items: 1, batches: 1, scopes: 1 },
  );
  assert.equal(result.filter((row) => row.status === "covered").length, 1);
  assert.equal(result.filter((row) => row.status === "conflict").length, 1);
});

test("empty profile and invalid requirement identities are validated", () => {
  const empty = {
    version: 1,
    compatibilityRules: [],
    compatibilityAssessments: [],
    requirements: [],
    composition: [],
  };
  assert.deepEqual(validatePlannerProfile(empty), empty);
  assert.throws(
    () =>
      validatePlannerProfile({
        ...empty,
        requirements: [
          {
            id: "bad",
            name: "Power",
            condition: "",
            quantity: 1,
            per: "item",
            mandatory: true,
            group: "",
            candidates: [],
          },
        ],
      }),
    /Invalid requirement/,
  );
});

test("version-bound load weighing keeps measured values, blocks limits and marks unknown mass", () => {
  const protection = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const kit = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
  const config = {
    id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    revision: 1,
    name: "M",
    contents: [
      {
        article: a,
        quantity: 2,
        role: "content",
        compartment: "",
        publish: false,
      },
      {
        article: b,
        quantity: 1,
        role: "content",
        compartment: "",
        publish: false,
      },
      {
        article: protection,
        quantity: 1,
        role: "per-unit",
        basisArticle: a,
        compartment: "",
        publish: false,
      },
      {
        article: kit,
        quantity: 2,
        role: "fixed",
        compartment: "",
        publish: false,
      },
    ],
    tareKg: 15,
    payloadLimitKg: 40,
    grossLimitKg: 47.2,
    partialAllowed: true,
    status: "confirmed",
    publish: true,
    weighings: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        configRevision: 1,
        grossKg: 47.4,
        date: "2026-12-31T12:00:00.000Z",
        source: "scale",
        proof: "record",
      },
    ],
  };
  const mass = new Map([
    [a, { netKg: 12 }],
    [b, { netKg: 4 }],
    [protection, { netKg: 1 }],
    [kit, { netKg: 1 }],
  ]);
  const full = calculateLoad(config, mass);
  assert.equal(full.netKg, 28);
  assert.equal(full.accessoriesKg, 4);
  assert.equal(full.calculatedGrossKg, 47);
  assert.equal(full.measuredGrossKg, 47.4);
  assert.equal(full.retainedGrossKg, 47.4);
  assert.equal(full.limitExceeded, true);
  const unknown = calculateLoad(
    config,
    new Map([...mass, [protection, { netKg: null }]]),
  );
  assert.equal(unknown.calculatedGrossKg, null);
  assert.equal(unknown.measuredGrossKg, 47.4);
});
