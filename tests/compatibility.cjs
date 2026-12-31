const test = require("node:test");
const assert = require("node:assert/strict");
const { assessCompatibility } = require("../dist/desktop/compatibility.js");

const property = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const quantity = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const criterion = (operation, value = {}) => ({
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  property,
  occurrence: "port-1",
  operation,
  ...value,
});
const point = (value, occurrence = "port-1", unit) => ({
  property,
  occurrence,
  value,
  ...(unit ? { unit } : {}),
  source: "fictitious manufacturer sheet",
});

test("compares converted units and the same exact occurrence", () => {
  const left = [
    point(0, "port-1", {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      quantity,
      factor: 1,
      offset: 0,
    }),
    point(100, "port-2"),
  ];
  const right = [
    point(32, "port-1", {
      id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      quantity,
      factor: 5 / 9,
      offset: (-32 * 5) / 9,
    }),
    point(200, "port-2"),
  ];
  const result = assessCompatibility({
    left,
    right,
    criteria: [criterion("equal")],
  });
  assert.equal(result.outcome, "Compatible");
  assert.equal(result.criteria[0].state, "pass");
});

test("range overlap respects open and closed bounds", () => {
  const input = (maxInclusive) => ({
    left: [point({ min: 10, max: 20, minInclusive: true, maxInclusive })],
    right: [
      point({ min: 20, max: 30, minInclusive: true, maxInclusive: true }),
    ],
    criteria: [criterion("overlap")],
  });
  assert.equal(assessCompatibility(input(true)).outcome, "Compatible");
  assert.equal(assessCompatibility(input(false)).outcome, "Incompatible");
});

test("criteria enforce AND, OR and recommended severity without merging occurrences", () => {
  const secondProperty = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const left = [point("A"), { ...point(false), property: secondProperty }];
  const right = [point("B"), { ...point(false), property: secondProperty }];
  const or = assessCompatibility({
    left,
    right,
    criteria: [
      { ...criterion("sameOption"), group: "ports", logic: "or" },
      {
        ...criterion("sameBoolean", {
          id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          property: secondProperty,
        }),
        group: "ports",
        logic: "or",
      },
    ],
  });
  assert.equal(or.outcome, "Compatible");
  const and = assessCompatibility({
    left,
    right,
    criteria: [
      { ...criterion("sameOption"), group: "ports", logic: "and" },
      {
        ...criterion("sameBoolean", {
          id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          property: secondProperty,
        }),
        group: "ports",
        logic: "and",
      },
    ],
  });
  assert.equal(and.outcome, "Incompatible");
  const advisory = assessCompatibility({
    left,
    right,
    criteria: [
      {
        ...criterion("sameBoolean", { property: secondProperty }),
        required: false,
      },
    ],
  });
  assert.equal(advisory.outcome, "Indéterminé");
  assert.equal(advisory.recommendationBlocked, true);
});

test("false remains a real boolean and missing same-occurrence data stays unknown", () => {
  const result = assessCompatibility({
    left: [point(false, "port-1"), point(true, "port-2")],
    right: [point(false, "port-1"), point(false, "port-2")],
    criteria: [criterion("sameBoolean")],
  });
  assert.equal(result.criteria[0].state, "pass");
  const missing = assessCompatibility({
    left: [point(false, "port-2")],
    right: [point(false, "port-2")],
    criteria: [criterion("sameBoolean")],
  });
  assert.equal(missing.outcome, "Indéterminé");
  assert.equal(missing.recommendationBlocked, true);
});

test("options, contradiction, reasoned decision and safety exclusion", () => {
  const base = {
    left: [point(["XLR", "Jack"])],
    right: [point("XLR")],
    criteria: [criterion("sharedOption")],
  };
  assert.equal(assessCompatibility(base).outcome, "Compatible");
  const declarations = [
    { scope: "live input", outcome: "allow", source: "spec A", safety: false },
    {
      scope: "live input",
      outcome: "exclude",
      source: "spec B",
      safety: false,
    },
  ];
  assert.equal(
    assessCompatibility({ ...base, declarations }).outcome,
    "En conflit",
  );
  const arbitrated = assessCompatibility({
    ...base,
    declarations,
    decision: { outcome: "conditional", reason: "Test at reduced level" },
  });
  assert.equal(arbitrated.outcome, "Sous conditions");
  assert.equal(arbitrated.recommendationBlocked, false);
  const failedCriterion = {
    ...base,
    left: [point("TRS")],
    right: [point("XLR")],
    criteria: [criterion("sameOption")],
  };
  const conditionalFailure = assessCompatibility({
    ...failedCriterion,
    decision: { outcome: "conditional", reason: "Requires an adapter" },
  });
  assert.equal(conditionalFailure.outcome, "Incompatible");
  assert.equal(conditionalFailure.recommendationBlocked, true);
  const humanExclusion = assessCompatibility({
    ...base,
    decision: { outcome: "incompatible", reason: "Not approved for this use" },
  });
  assert.equal(humanExclusion.outcome, "Incompatible");
  assert.equal(humanExclusion.recommendationBlocked, true);
  const conflictWithFailedCriterion = assessCompatibility({
    ...failedCriterion,
    declarations,
    decision: { outcome: "conditional", reason: "Requires an adapter" },
  });
  assert.equal(conflictWithFailedCriterion.outcome, "Incompatible");
  assert.equal(conflictWithFailedCriterion.recommendationBlocked, true);
  const unsafe = assessCompatibility({
    ...base,
    declarations: [
      {
        scope: "electrical safety",
        outcome: "exclude",
        source: "manual",
        safety: true,
      },
    ],
    decision: { outcome: "compatible", reason: "Human override" },
  });
  assert.equal(unsafe.outcome, "Incompatible");
  assert.equal(unsafe.recommendationBlocked, true);
});
