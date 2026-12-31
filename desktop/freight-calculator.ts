export type FreightDemand = {
  article: string;
  quantity: number;
  netKg: number | null;
};

export type FreightConfiguration = {
  id: string;
  name: string;
  contents: Record<string, number>;
  tareKg: number | null;
  accessoriesKg: number | null;
  measuredGrossKg: number | null;
  volumeM3: number | null;
  payloadLimitKg: number | null;
  grossLimitKg: number | null;
  availabilityGroup?: string;
  available?: number | null;
};

export type FreightConstraints = {
  excluded?: string[];
  imposed?: Record<string, number>;
  maxPackages?: number;
  maxVolumeM3?: number | null;
  maxGrossKg?: number | null;
  nodeLimit?: number;
};

export type FreightScenario = {
  counts: Record<string, number>;
  packages: number;
  netKg: number | null;
  knownGrossKg: number;
  grossComplete: boolean;
  volumeM3: number | null;
};

export type FreightComparison = {
  status: "complete" | "incomplete";
  nodes: number;
  scenarios: FreightScenario[];
  rejected: { configuration: string; reason: string }[];
  pareto: number[];
  minima: { packages: number[]; grossKg: number[]; volumeM3: number[] };
  maxima: { grossKg: number[]; volumeM3: number[] };
};

type NormalizedConfiguration = FreightConfiguration & {
  contents: Record<string, number>;
  availabilityGroup: string;
};

function safePositive(value: number | null | undefined) {
  return (
    value === null ||
    value === undefined ||
    (Number.isFinite(value) && value > 0)
  );
}

function safeMass(value: number | null | undefined) {
  return (
    value === null ||
    value === undefined ||
    (Number.isFinite(value) && value >= 0)
  );
}

function validate(
  demand: FreightDemand[],
  configurations: FreightConfiguration[],
  constraints: FreightConstraints,
) {
  if (!Array.isArray(demand) || !demand.length || demand.length > 100)
    throw Error("Invalid freight demand");
  const articles = new Map<string, FreightDemand>();
  for (const row of demand) {
    if (
      !row ||
      typeof row.article !== "string" ||
      !row.article ||
      articles.has(row.article) ||
      !Number.isSafeInteger(row.quantity) ||
      row.quantity < 1 ||
      row.quantity > 9999 ||
      !safeMass(row.netKg)
    )
      throw Error("Invalid freight demand");
    articles.set(row.article, row);
  }
  if (
    !Array.isArray(configurations) ||
    configurations.length > 200 ||
    !configurations.length
  )
    throw Error("Invalid freight configurations");
  const ids = new Set<string>();
  const excluded = new Set(constraints.excluded ?? []);
  const normalized = configurations.map((configuration) => {
    if (
      !configuration ||
      typeof configuration.id !== "string" ||
      !configuration.id ||
      ids.has(configuration.id) ||
      typeof configuration.name !== "string" ||
      configuration.name.length > 120 ||
      !configuration.contents ||
      typeof configuration.contents !== "object" ||
      !safeMass(configuration.tareKg) ||
      !safeMass(configuration.accessoriesKg) ||
      !safeMass(configuration.measuredGrossKg) ||
      !safePositive(configuration.volumeM3) ||
      !safePositive(configuration.payloadLimitKg) ||
      !safePositive(configuration.grossLimitKg) ||
      (configuration.available !== null &&
        configuration.available !== undefined &&
        (!Number.isSafeInteger(configuration.available) ||
          configuration.available < 0))
    )
      throw Error("Invalid freight configuration");
    ids.add(configuration.id);
    const contents: Record<string, number> = {};
    for (const [article, quantity] of Object.entries(configuration.contents)) {
      if (
        !articles.has(article) ||
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > 9999
      )
        throw Error("Invalid freight configuration contents");
      contents[article] = quantity;
    }
    if (!Object.keys(contents).length)
      throw Error("Empty freight configuration");
    return {
      ...configuration,
      contents,
      availabilityGroup: configuration.availabilityGroup || configuration.id,
    };
  });
  for (const id of excluded)
    if (!ids.has(id)) throw Error("Unknown excluded configuration");
  for (const [id, count] of Object.entries(constraints.imposed ?? {}))
    if (
      !ids.has(id) ||
      !Number.isSafeInteger(count) ||
      count < 0 ||
      count > 9999
    )
      throw Error("Invalid imposed package count");
  for (const limit of [constraints.maxVolumeM3, constraints.maxGrossKg])
    if (limit !== null && limit !== undefined && !safePositive(limit))
      throw Error("Invalid freight limit");
  if (
    constraints.maxPackages !== undefined &&
    (!Number.isSafeInteger(constraints.maxPackages) ||
      constraints.maxPackages < 1)
  )
    throw Error("Invalid maximum package count");
  const nodeLimit = constraints.nodeLimit ?? 100_000;
  if (
    !Number.isSafeInteger(nodeLimit) ||
    nodeLimit < 1 ||
    nodeLimit > 2_000_000
  )
    throw Error("Invalid freight search limit");
  return { articles, configurations: normalized, excluded, nodeLimit };
}

export function compareFreight(
  demand: FreightDemand[],
  configurations: FreightConfiguration[],
  constraints: FreightConstraints = {},
): FreightComparison {
  const {
    articles,
    configurations: models,
    excluded,
    nodeLimit,
  } = validate(demand, configurations, constraints);
  const imposed = constraints.imposed ?? {};
  const remaining = Object.fromEntries(
    demand.map(({ article, quantity }) => [article, quantity]),
  );
  const groupLimits = new Map<string, number>();
  for (const model of models) {
    const limit = model.available;
    if (limit !== null && limit !== undefined)
      groupLimits.set(
        model.availabilityGroup,
        Math.min(groupLimits.get(model.availabilityGroup) ?? Infinity, limit),
      );
  }
  const usedGroups = new Map<string, number>();
  const counts: Record<string, number> = {};
  const scenarios: FreightScenario[] = [];
  const rejected: FreightComparison["rejected"] = [];
  const rejectedIds = new Set<string>();
  let searchModels = models;
  let nodes = 0;
  let interrupted = false;
  let usedPackages = 0;
  const maxPackages = constraints.maxPackages ?? 9999;

  const quantities = (model: NormalizedConfiguration) => {
    let maximum = maxPackages - usedPackages;
    for (const [article, perPackage] of Object.entries(model.contents))
      maximum = Math.min(maximum, Math.floor(remaining[article] / perPackage));
    const groupLimit = groupLimits.get(model.availabilityGroup);
    if (groupLimit !== undefined)
      maximum = Math.min(
        maximum,
        groupLimit - (usedGroups.get(model.availabilityGroup) ?? 0),
      );
    return Math.max(0, maximum);
  };

  const totals = (): FreightScenario => {
    let netKg = 0;
    let netComplete = true;
    let knownGrossKg = 0;
    let grossComplete = true;
    let volumeM3 = 0;
    let volumeComplete = true;
    let packageCount = 0;
    const used = searchModels.filter((model) => (counts[model.id] ?? 0) > 0);
    for (const model of used) {
      const count = counts[model.id];
      packageCount += count;
      if (model.volumeM3 === null) volumeComplete = false;
      else volumeM3 += model.volumeM3 * count;
      let contentKg = 0;
      let contentComplete = true;
      for (const [article, quantity] of Object.entries(model.contents)) {
        const kg = articles.get(article)!.netKg;
        if (kg === null) contentComplete = false;
        else contentKg += kg * quantity;
      }
      if (model.accessoriesKg === null) contentComplete = false;
      else contentKg += model.accessoriesKg;
      if (model.measuredGrossKg !== null) {
        knownGrossKg += model.measuredGrossKg * count;
      } else if (model.tareKg !== null && contentComplete) {
        knownGrossKg += model.tareKg * count + contentKg * count;
      } else grossComplete = false;
    }
    for (const row of demand) {
      if (row.netKg === null) netComplete = false;
      else netKg += row.netKg * row.quantity;
    }
    return {
      counts: Object.fromEntries(
        Object.entries(counts).filter(([, count]) => count > 0),
      ),
      packages: packageCount,
      netKg: netComplete ? netKg : null,
      knownGrossKg,
      grossComplete,
      volumeM3: volumeComplete ? volumeM3 : null,
    };
  };

  const acceptable = (scenario: FreightScenario) => {
    if (
      constraints.maxVolumeM3 !== null &&
      constraints.maxVolumeM3 !== undefined &&
      (scenario.volumeM3 === null ||
        scenario.volumeM3 > constraints.maxVolumeM3 + 1e-9)
    )
      return false;
    if (
      constraints.maxGrossKg !== null &&
      constraints.maxGrossKg !== undefined &&
      (!scenario.grossComplete ||
        scenario.knownGrossKg > constraints.maxGrossKg + 1e-9)
    )
      return false;
    return true;
  };

  const visit = (index: number) => {
    if (++nodes > nodeLimit) {
      interrupted = true;
      return;
    }
    if (index === searchModels.length) {
      if (Object.values(remaining).some((quantity) => quantity !== 0)) return;
      if (
        Object.entries(imposed).some(
          ([id, quantity]) => (counts[id] ?? 0) !== quantity,
        )
      )
        return;
      const scenario = totals();
      if (acceptable(scenario)) scenarios.push(scenario);
      return;
    }
    const model = searchModels[index];
    const required = imposed[model.id];
    if (excluded.has(model.id)) {
      if (required) {
        rejected.push({ configuration: model.id, reason: "excluded" });
        return;
      }
      return visit(index + 1);
    }
    const max = quantities(model);
    if (required !== undefined && required > max) {
      rejected.push({
        configuration: model.id,
        reason: "availability or demand",
      });
      return;
    }
    const from = required ?? max;
    const to = required ?? 0;
    for (let count = from; count >= to; count--) {
      if (count > 0) {
        let possible = true;
        for (const [article, perPackage] of Object.entries(model.contents)) {
          const next = remaining[article] - perPackage * count;
          if (next < 0) possible = false;
          remaining[article] = next;
        }
        if (!possible) {
          for (const [article, perPackage] of Object.entries(model.contents))
            remaining[article] += perPackage * count;
          continue;
        }
        counts[model.id] = count;
        usedPackages += count;
        usedGroups.set(
          model.availabilityGroup,
          (usedGroups.get(model.availabilityGroup) ?? 0) + count,
        );
      }
      visit(index + 1);
      if (count > 0) {
        for (const [article, perPackage] of Object.entries(model.contents))
          remaining[article] += perPackage * count;
        usedGroups.set(
          model.availabilityGroup,
          usedGroups.get(model.availabilityGroup)! - count,
        );
        delete counts[model.id];
        usedPackages -= count;
      }
      if (interrupted) return;
    }
  };
  for (const model of models) {
    let reason = "";
    const knownPayload =
      Object.entries(model.contents).every(
        ([article]) => articles.get(article)!.netKg !== null,
      ) && model.accessoriesKg !== null;
    const payloadKg = Object.entries(model.contents).reduce(
      (sum, [article, quantity]) =>
        sum + (articles.get(article)!.netKg ?? 0) * quantity,
      model.accessoriesKg ?? 0,
    );
    if (model.payloadLimitKg !== null) {
      if (!knownPayload) reason = "payload cannot be verified";
      else if (payloadKg > model.payloadLimitKg + 1e-9)
        reason = "payload limit exceeded";
    }
    const grossKg =
      model.measuredGrossKg ??
      (model.tareKg !== null && knownPayload ? model.tareKg + payloadKg : null);
    if (!reason && model.grossLimitKg !== null) {
      if (grossKg === null) reason = "gross weight cannot be verified";
      else if (grossKg > model.grossLimitKg + 1e-9)
        reason = "gross limit exceeded";
    }
    if (!reason && model.available === 0) reason = "unavailable";
    if (reason) {
      rejected.push({ configuration: model.id, reason });
      rejectedIds.add(model.id);
    }
  }
  searchModels = models.filter((model) => !rejectedIds.has(model.id));
  visit(0);
  scenarios.sort(
    (a, b) =>
      a.packages - b.packages ||
      (a.volumeM3 ?? Infinity) - (b.volumeM3 ?? Infinity) ||
      a.knownGrossKg - b.knownGrossKg,
  );
  const metric = (get: (scenario: FreightScenario) => number | null) =>
    scenarios
      .map((scenario, index) => ({ index, value: get(scenario) }))
      .filter(
        (entry): entry is { index: number; value: number } =>
          entry.value !== null,
      );
  const extrema = (
    entries: { index: number; value: number }[],
    mode: "min" | "max",
  ) => {
    if (!entries.length) return [];
    const extreme = entries.reduce(
      (value, entry) =>
        mode === "min"
          ? Math.min(value, entry.value)
          : Math.max(value, entry.value),
      mode === "min" ? Infinity : -Infinity,
    );
    return entries
      .filter((entry) => Math.abs(entry.value - extreme) < 1e-9)
      .map(({ index }) => index);
  };
  const packageEntries = metric((scenario) => scenario.packages),
    grossEntries = metric((scenario) =>
      scenario.grossComplete ? scenario.knownGrossKg : null,
    ),
    volumeEntries = metric((scenario) => scenario.volumeM3);
  const pareto = scenarios.flatMap((candidate, index) => {
    if (!candidate.grossComplete || candidate.volumeM3 === null) return [];
    const candidateVolume = candidate.volumeM3;
    const dominated = scenarios.some(
      (other, otherIndex) =>
        otherIndex !== index &&
        other.grossComplete &&
        other.volumeM3 !== null &&
        other.knownGrossKg <= candidate.knownGrossKg + 1e-9 &&
        other.volumeM3 <= candidateVolume + 1e-9 &&
        (other.knownGrossKg < candidate.knownGrossKg - 1e-9 ||
          other.volumeM3 < candidateVolume - 1e-9),
    );
    return dominated ? [] : [index];
  });
  return {
    status: interrupted ? "incomplete" : "complete",
    nodes,
    scenarios,
    rejected,
    pareto,
    minima: {
      packages: extrema(packageEntries, "min"),
      grossKg: extrema(grossEntries, "min"),
      volumeM3: extrema(volumeEntries, "min"),
    },
    maxima: {
      grossKg: extrema(grossEntries, "max"),
      volumeM3: extrema(volumeEntries, "max"),
    },
  };
}
