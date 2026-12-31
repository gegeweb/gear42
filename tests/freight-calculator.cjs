const test = require("node:test");
const assert = require("node:assert/strict");
const { compareFreight } = require("../dist/desktop/freight-calculator.js");

const demand = [
  { article: "A", quantity: 3, netKg: 12 },
  { article: "B", quantity: 2, netKg: 4 },
];
const configurations = [
  {
    id: "A1",
    name: "A solo",
    contents: { A: 1 },
    tareKg: 4,
    accessoriesKg: 0,
    measuredGrossKg: null,
    volumeM3: 0.16,
    payloadLimitKg: null,
    grossLimitKg: null,
  },
  {
    id: "B1",
    name: "B solo",
    contents: { B: 1 },
    tareKg: 3,
    accessoriesKg: 0,
    measuredGrossKg: null,
    volumeM3: 0.1,
    payloadLimitKg: null,
    grossLimitKg: null,
  },
  {
    id: "M",
    name: "Mix M",
    contents: { A: 2, B: 1 },
    tareKg: 15,
    accessoriesKg: 4,
    measuredGrossKg: 47.4,
    volumeM3: 0.32,
    payloadLimitKg: null,
    grossLimitKg: null,
  },
  {
    id: "P",
    name: "Mix P",
    contents: { A: 1, B: 1 },
    tareKg: 15,
    accessoriesKg: 3,
    measuredGrossKg: null,
    volumeM3: 0.32,
    payloadLimitKg: null,
    grossLimitKg: null,
  },
];

test("enumerates exact mixed loads and independent minima and Pareto tradeoffs", () => {
  const result = compareFreight(demand, configurations);
  assert.equal(result.status, "complete");
  assert.equal(result.scenarios.length, 5);
  const byCount = (id, count) =>
    result.scenarios.find((scenario) => scenario.counts[id] === count);
  assert.equal(result.scenarios[result.minima.packages[0]].packages, 2);
  assert.equal(result.scenarios[result.minima.grossKg[0]].knownGrossKg, 62);
  assert.ok(
    Math.abs(result.scenarios[result.minima.volumeM3[0]].volumeM3 - 0.58) <
      1e-9,
  );
  assert.deepEqual(result.pareto, [1, 4]);
  assert.ok(byCount("M", 1));
  assert.equal(byCount("M", 1).counts.P, 1);
  assert.equal(byCount("M", 1).knownGrossKg, 81.4);
});

test("shares availability across mixed configurations and obeys global ceilings", () => {
  const capped = compareFreight(
    demand,
    configurations.map((item) =>
      ["M", "P"].includes(item.id)
        ? { ...item, availabilityGroup: "mixed", available: 1 }
        : item,
    ),
  );
  assert.equal(capped.status, "complete");
  assert.ok(
    capped.scenarios.every(
      (scenario) => (scenario.counts.M ?? 0) + (scenario.counts.P ?? 0) <= 1,
    ),
  );
  const impossible = compareFreight(demand, configurations, {
    maxGrossKg: 65,
    maxVolumeM3: 0.6,
  });
  assert.equal(impossible.status, "complete");
  assert.equal(impossible.scenarios.length, 0);
});

test("blocks unsafe unverified loads and uses an exact configuration weighing", () => {
  const unknown = configurations.map((item) =>
    item.id === "M"
      ? { ...item, measuredGrossKg: null, payloadLimitKg: 30 }
      : item,
  );
  const result = compareFreight(
    demand.map((item) =>
      item.article === "A" ? { ...item, netKg: null } : item,
    ),
    unknown,
  );
  assert.ok(
    result.rejected.some(
      (item) =>
        item.configuration === "M" &&
        item.reason === "payload cannot be verified",
    ),
  );
  assert.ok(result.scenarios.every((scenario) => !scenario.counts.M));
  const measured = compareFreight(
    demand,
    configurations.map((item) =>
      item.id === "M" ? { ...item, grossLimitKg: 47.2 } : item,
    ),
  );
  assert.ok(
    measured.rejected.some(
      (item) =>
        item.configuration === "M" && item.reason === "gross limit exceeded",
    ),
  );
});

test("unknown weights preserve volume ranking and a bounded search reports incomplete", () => {
  const unknown = configurations.map((item) =>
    item.id === "P" ? { ...item, tareKg: null } : item,
  );
  const result = compareFreight(demand, unknown);
  assert.equal(result.status, "complete");
  assert.ok(result.scenarios.some((scenario) => !scenario.grossComplete));
  assert.ok(result.minima.volumeM3.length > 0);
  const interrupted = compareFreight(demand, configurations, { nodeLimit: 1 });
  assert.equal(interrupted.status, "incomplete");
});

test("rejects duplicate identities and non-integral demand", () => {
  assert.throws(() => compareFreight([...demand, demand[0]], configurations));
  assert.throws(() =>
    compareFreight([{ ...demand[0], quantity: 1.5 }], configurations),
  );
});
