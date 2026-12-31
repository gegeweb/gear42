export type LogisticsProfile = {
  version: 1;
  same: boolean;
  use: [string, string, string];
  inside: [string, string, string];
  usable: [string, string, string];
  compartments: string[];
  principal: string;
  origin: string;
  variable: boolean;
  system: "SH" | "NC" | "TARIC";
  tariff: string;
  edition: string;
  source: string;
  verified: boolean;
  amount: string;
  currency: string;
  configurations?: LoadConfiguration[];
};

export type LoadLine = {
  article: string;
  quantity: number;
  role: "content" | "per-unit" | "fixed";
  compartment: string;
  basisArticle?: string;
};
export type LoadWeighing = {
  id: string;
  configRevision: number;
  grossKg: number;
  date: string;
  source: string;
  proof: string;
};
export type LoadConfiguration = {
  id: string;
  revision: number;
  name: string;
  contents: LoadLine[];
  tareKg: number | null;
  payloadLimitKg: number | null;
  grossLimitKg: number | null;
  partialAllowed: boolean;
  status: "draft" | "confirmed";
  publish: boolean;
  weighings: LoadWeighing[];
};

export function calculateLoad(
  config: LoadConfiguration,
  articles: Map<string, { netKg: number | null }>,
) {
  let netKg = 0;
  let accessoriesKg = 0;
  let knownMassKg = 0;
  let massComplete = true;
  const missing: string[] = [];
  const contentCounts = new Map<string, number>();
  for (const line of config.contents)
    if (line.role === "content")
      contentCounts.set(
        line.article,
        (contentCounts.get(line.article) ?? 0) + line.quantity,
      );
  for (const line of config.contents) {
    const item = articles.get(line.article);
    let quantity = line.quantity;
    if (line.role === "per-unit") {
      if (!line.basisArticle) {
        massComplete = false;
        missing.push(line.article);
        continue;
      }
      quantity *= contentCounts.get(line.basisArticle) ?? 0;
    }
    const kg = item?.netKg;
    if (kg === null || kg === undefined || !Number.isFinite(kg)) {
      massComplete = false;
      missing.push(line.article);
      continue;
    }
    const mass = kg * quantity;
    knownMassKg += mass;
    if (line.role === "content") netKg += mass;
    else accessoriesKg += mass;
  }
  const tare = config.tareKg;
  const calculatedGrossKg =
    tare !== null && massComplete ? tare + knownMassKg : null;
  const weighing = [...config.weighings]
    .reverse()
    .find((item) => item.configRevision === config.revision);
  const minimumKnownKg = tare === null ? null : tare + knownMassKg;
  const contradictory =
    !!weighing &&
    ((tare !== null && weighing.grossKg < tare) ||
      (minimumKnownKg !== null && weighing.grossKg + 1e-9 < minimumKnownKg));
  const measuredGrossKg = weighing && !contradictory ? weighing.grossKg : null;
  const retainedGrossKg = measuredGrossKg ?? calculatedGrossKg;
  const payloadKg =
    retainedGrossKg === null || tare === null ? null : retainedGrossKg - tare;
  const limitExceeded =
    (config.grossLimitKg !== null &&
      retainedGrossKg !== null &&
      retainedGrossKg > config.grossLimitKg) ||
    (config.payloadLimitKg !== null &&
      payloadKg !== null &&
      payloadKg > config.payloadLimitKg);
  return {
    netKg,
    accessoriesKg,
    knownMassKg,
    calculatedGrossKg,
    measuredGrossKg,
    retainedGrossKg,
    payloadKg,
    complete: massComplete && tare !== null,
    contradictory,
    limitExceeded,
    missing: [...new Set(missing)],
    weighing,
  };
}

export type FreightForm = LogisticsProfile & {
  kind: number;
  transport: [string, string, string];
  distributed: boolean;
  distributedReason: string;
  accessoryOf: string;
};

const text = (value: unknown, max = 1000) =>
  typeof value === "string" && value.length <= max;
const dimensions = (value: unknown): value is [string, string, string] =>
  Array.isArray(value) &&
  value.length === 3 &&
  value.every((item) => text(item, 64));

export function validateLogisticsProfile(value: unknown): LogisticsProfile {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid logistics profile");
  const profile = value as Record<string, unknown>;
  if (
    profile.version !== 1 ||
    typeof profile.same !== "boolean" ||
    !dimensions(profile.use) ||
    !dimensions(profile.inside) ||
    !dimensions(profile.usable) ||
    !Array.isArray(profile.compartments) ||
    profile.compartments.length > 100 ||
    !profile.compartments.every((item) => text(item, 120)) ||
    !text(profile.principal, 36) ||
    (profile.principal !== "" &&
      !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(
        String(profile.principal),
      )) ||
    typeof profile.origin !== "string" ||
    profile.origin.length > 120 ||
    typeof profile.variable !== "boolean" ||
    !["SH", "NC", "TARIC"].includes(String(profile.system)) ||
    !text(profile.tariff, 32) ||
    !text(profile.edition, 64) ||
    !text(profile.source, 500) ||
    typeof profile.verified !== "boolean" ||
    !text(profile.amount, 32) ||
    !/^[A-Z]{3}$/.test(String(profile.currency))
  )
    throw Error("Invalid logistics profile");
  const configurations = profile.configurations ?? [];
  if (
    !Array.isArray(configurations) ||
    configurations.length > 200 ||
    configurations.some((raw) => {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return true;
      const config = raw as LoadConfiguration;
      return (
        !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(config.id) ||
        !Number.isSafeInteger(config.revision) ||
        config.revision < 1 ||
        !text(config.name, 120) ||
        !Array.isArray(config.contents) ||
        config.contents.length > 200 ||
        config.contents.some(
          (line) =>
            !line ||
            !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(line.article) ||
            !Number.isSafeInteger(line.quantity) ||
            line.quantity < 1 ||
            line.quantity > 9999 ||
            !["content", "per-unit", "fixed"].includes(line.role) ||
            !text(line.compartment, 120) ||
            (line.basisArticle !== undefined &&
              !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(
                line.basisArticle,
              )),
        ) ||
        (config.tareKg !== null &&
          (!Number.isFinite(config.tareKg) || config.tareKg < 0)) ||
        (config.payloadLimitKg !== null &&
          (!Number.isFinite(config.payloadLimitKg) ||
            config.payloadLimitKg <= 0)) ||
        (config.grossLimitKg !== null &&
          (!Number.isFinite(config.grossLimitKg) ||
            config.grossLimitKg <= 0)) ||
        typeof config.partialAllowed !== "boolean" ||
        !["draft", "confirmed"].includes(config.status) ||
        typeof config.publish !== "boolean" ||
        !Array.isArray(config.weighings) ||
        config.weighings.length > 1000 ||
        config.weighings.some(
          (weighing) =>
            !weighing ||
            !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(weighing.id) ||
            weighing.configRevision < 1 ||
            !Number.isSafeInteger(weighing.configRevision) ||
            !Number.isFinite(weighing.grossKg) ||
            weighing.grossKg < 0 ||
            !text(weighing.date, 40) ||
            !text(weighing.source, 500) ||
            !text(weighing.proof, 500),
        )
      );
    })
  )
    throw Error("Invalid load configuration");
  if (
    new Set(configurations.map((config: LoadConfiguration) => config.id))
      .size !== configurations.length
  )
    throw Error("Duplicate load configuration");
  return {
    version: 1,
    same: profile.same,
    use: [...profile.use] as [string, string, string],
    inside: [...profile.inside] as [string, string, string],
    usable: [...profile.usable] as [string, string, string],
    compartments: [...profile.compartments] as string[],
    principal: profile.principal as string,
    origin: profile.origin,
    variable: profile.variable,
    system: profile.system as LogisticsProfile["system"],
    tariff: profile.tariff as string,
    edition: profile.edition as string,
    source: profile.source as string,
    verified: profile.verified,
    amount: profile.amount as string,
    currency: profile.currency as string,
    configurations: structuredClone(configurations) as LoadConfiguration[],
  };
}

export function logisticsProfile(form: FreightForm): LogisticsProfile {
  return validateLogisticsProfile({
    version: 1,
    same: form.same,
    use: form.use,
    inside: form.inside,
    usable: form.usable,
    compartments: form.compartments,
    principal: form.principal,
    origin: form.origin,
    variable: form.variable,
    system: form.system,
    tariff: form.tariff,
    edition: form.edition,
    source: form.source,
    verified: form.verified,
    amount: form.amount,
    currency: form.currency,
    configurations: form.configurations ?? [],
  });
}
