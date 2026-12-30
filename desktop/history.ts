import type { Snapshot, Identification } from "./service";
export type Item = Snapshot["articles"][number];
export type Physical = {
  dimensions: (number | null)[];
  distributedReason: string;
};
export type Saved = Item & { identification: Identification; revision: number };
export const labels = {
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
  impedance: ["Impédance", "Impedance"],
  net_kg: ["Poids net", "Net weight"],
  physical: ["Dimensions et répartition", "Dimensions and distribution"],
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
  revision: number;
  source: number;
  fields: Field[];
  reason: string;
};
export type Revision = {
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
    case "physical":
    case "impedance":
    case "net_kg":
      return a[key];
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
      case "physical":
        out.physical = source.physical;
        break;
      case "impedance":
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
