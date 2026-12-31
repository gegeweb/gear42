import type { Snapshot, Identification } from "./service";
export type Item = Snapshot["articles"][number];
export type Physical = {
  dimensions: (number | null)[];
  distributedReason: string;
};
export type Saved = Item & { identification: Identification; revision: number };
export const labels = {
  image: ["Image principale", "Main image"],
  name: ["Désignation et traduction", "Name and translation"],
  code: ["Code article", "Item code"],
  brand: ["Marque et SKU", "Brand and SKU"],
  model: ["Modèle", "Model"],
  classification: ["Familles", "Families"],
  tags: ["Mots-clés", "Keywords"],
  kind: ["Nature", "Type"],
  refs: ["Références externes", "External references"],
  symbols: ["Codes-barres et QR", "Barcodes and QR"],
  commercial: ["Statut fabricant", "Manufacturer status"],
  impedanceMeta: ["Provenance de l’impédance", "Impedance provenance"],
  answers: ["Valeurs techniques", "Technical values"],
  impedance: ["Impédance", "Impedance"],
  net_kg: ["Poids net", "Net weight"],
  physical: ["Dimensions et répartition", "Dimensions and distribution"],
  logisticsProfile: ["Profil logistique", "Logistics profile"],
  plannerProfile: [
    "Compatibilités et composition",
    "Compatibility and composition",
  ],
  short: ["Description courte", "Short description"],
  detail: ["Description détaillée", "Detailed description"],
  uses: ["Applications et usages", "Applications and uses"],
  note: ["Commentaire interne", "Internal note"],
  review: ["Validation", "Review"],
  archived: ["Archivage", "Archiving"],
  shared: ["Référentiel partagé", "Shared directory"],
};
export type Field = keyof typeof labels;
export const fields = Object.keys(labels) as Field[];
export const restorable = (key: Field) =>
  !["review", "archived", "shared"].includes(key);
export type Restore = {
  targets?: string[];
  token?: string;
  revision: number;
  source: number;
  fields: Field[];
  reason: string;
};
export type Revision = {
  enrichment?: import("./excerpt").Decision[];
  traces?: ReturnType<typeof import("./calculations").assess>["traces"];
  revision: number;
  date: string;
  actor: string;
  origin: string;
  batch: string;
  significant: boolean;
  reason: string;
  sources: number[];
  fields: Field[];
  after: Saved;
  shared?: unknown;
};
export function value(a: Item, key: Field): unknown {
  const d = a.identification!,
    p = a.presentation;
  switch (key) {
    case "image":
      return a.image ?? null;
    case "name":
      return { name: a.name, translation: d.translation };
    case "brand":
      return {
        brandId: d.brandId,
        brand: d.brand,
        brandReason: d.brandReason,
        sku: d.sku,
        skuReason: d.skuReason,
        alternatives: d.alternatives,
      };
    case "classification":
      return { family: d.family, secondary: d.secondary };
    case "impedanceMeta":
      return a.impedanceMeta ?? null;
    case "answers":
      return a.answers ?? [];
    case "physical":
    case "impedance":
    case "net_kg":
      return a[key];
    case "logisticsProfile":
      return a.logisticsProfile ?? null;
    case "plannerProfile":
      return a.plannerProfile ?? null;
    case "short":
    case "detail":
    case "note":
    case "uses":
      return p?.[key];
    case "shared":
      return undefined;
    default:
      return d[key];
  }
}
export const equal = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
export function differences(before: Item, after: Item) {
  return fields.filter((key) => !equal(value(before, key), value(after, key)));
}
export function combine(current: Saved, source: Saved, keys: Field[]) {
  const out = structuredClone(current);
  const d = out.identification,
    s = source.identification;
  for (const key of keys) {
    switch (key) {
      case "image":
        out.image = source.image ?? null;
        break;
      case "name":
        out.name = source.name;
        d.translation = s.translation;
        break;
      case "brand":
      case "classification":
        Object.assign(d, value(source, key));
        break;
      case "code":
        out.code = d.code = s.code;
        break;
      case "impedanceMeta":
        out.impedanceMeta = source.impedanceMeta;
        break;
      case "answers":
        out.answers = structuredClone(source.answers ?? []);
        break;
      case "physical":
        out.physical = source.physical;
        break;
      case "logisticsProfile":
        out.logisticsProfile = source.logisticsProfile;
        break;
      case "plannerProfile":
        out.plannerProfile = source.plannerProfile;
        break;
      case "impedance":
        out.impedanceInput = source.impedanceInput;
        out.impedance = source.impedance;
        break;
      case "net_kg":
        out[key] = source[key];
        break;
      case "short":
      case "detail":
      case "note":
      case "uses":
        Object.assign(out.presentation, { [key]: source.presentation[key] });
        break;
      case "shared":
        break;
      default:
        Object.assign(d, { [key]: s[key] });
    }
  }
  return out;
}

// A session notification may still be in transit when another sheet saves.
// Merge only entries actually touched by that sheet.
export function mergeSession(
  base: import("./service").DemoState,
  local: import("./service").DemoState,
  latest: import("./service").DemoState,
) {
  const result: import("./service").DemoState = {};
  for (const store of new Set([
    ...Object.keys(base),
    ...Object.keys(local),
    ...Object.keys(latest),
  ])) {
    const before = new Map(base[store]),
      draft = new Map(local[store]),
      current = new Map(latest[store]);
    for (const key of new Set([...before.keys(), ...draft.keys()])) {
      if (equal(before.get(key), draft.get(key))) continue;
      if (
        !equal(current.get(key), before.get(key)) &&
        !equal(current.get(key), draft.get(key))
      )
        throw Error("Stale session entry");
      if (draft.has(key)) current.set(key, draft.get(key));
      else current.delete(key);
    }
    result[store] = Array.from(current);
  }
  return result;
}

// An empty selection means the whole field. A cell follows its row across moves.
export function selectedAnswers(current: Item, source: Item, ids: string[]) {
  const prior = source.answers ?? [],
    next = structuredClone(current.answers ?? []);
  if (!ids.length) return structuredClone(prior);
  const pending = new Set(ids);
  for (const row of prior) {
    const index = next.findIndex((a) => a.id === row.id);
    if (pending.delete(row.id)) {
      if (index < 0) next.push(structuredClone(row));
      else next[index] = structuredClone(row);
      continue;
    }
    for (const cell of row.cells)
      if (pending.delete(cell.id)) {
        const target = next[index],
          i = target?.cells.findIndex(
            (c) =>
              c.id === cell.id &&
              c.role === cell.role &&
              c.property === cell.property,
          );
        if (!target || i < 0) throw Error("Missing historical cell");
        target.cells[i] = structuredClone(cell);
      }
  }
  if (pending.size) throw Error("Unknown historical selection");
  return next;
}
export function checkRestoreLocks(current: Saved, next: Saved, keys: Field[]) {
  if (keys.includes("answers")) {
    for (const a of current.answers ?? []) {
      const row = next.answers?.find((b) => b.id === a.id);
      if (
        (a.meta?.locked && !equal(a, row)) ||
        a.cells.some(
          (c) =>
            c.meta?.locked &&
            !equal(
              c,
              row?.cells.find((x) => x.id === c.id),
            ),
        )
      )
        throw Error("Locked restoration");
    }
  }
  if (
    current.impedanceMeta?.locked &&
    (!equal(current.impedanceMeta, next.impedanceMeta) ||
      !equal(current.impedanceInput, next.impedanceInput))
  )
    throw Error("Locked restoration");
}
