import type { ScopedRule, RuleEdit, Fact } from "./nomenclature";
import type { Unit, UnitEdit } from "./measures";
import type { Definition, DictionaryEdit } from "./dictionary";
import type { Snapshot, Identification } from "./service";
export type Entry = {
  id: string;
  name: string;
  en: string;
  short: string;
  parent: string;
  position: number;
  visibility: "internal" | "public";
  system: string;
  kind: string;
  officialDomain: string;
};
export const sections = [
  "family",
  "brand",
  "keyword",
  "source",
  "mask",
] as const;
export type Section = (typeof sections)[number];
export type Directory = Record<Section, Entry[]> & {
  rules: ScopedRule[];
  facts: Fact[];
  evidence: import("./provenance").Evidence[];
  units: Unit[];
  dictionary: Definition[];
};
export type Edit =
  | RuleEdit
  | UnitEdit
  | DictionaryEdit
  | {
      section: Section;
      entry: Entry;
      remove?: boolean;
      token: string;
      catalog: string;
    };
export function blank(): Entry {
  return {
    id: "",
    name: "",
    en: "",
    short: "",
    parent: "",
    position: 0,
    visibility: "internal",
    system: "",
    kind: "other",
    officialDomain: "",
  };
}
export function generate(
  mask: string,
  values: Record<"ref" | "brand" | "family" | "model", string>,
) {
  if (
    !mask.trim() ||
    /[{}]/.test(mask.replace(/\{(ref|brand|family|model)\}/g, ""))
  )
    throw Error("Invalid mask");
  return mask
    .replace(/\{(ref|brand|family|model)\}/g, (_, key: keyof typeof values) => {
      const value = values[key]?.trim();
      if (!value) throw Error(key);
      return value;
    })
    .trim()
    .normalize("NFC");
}
export function articleCode(dir: Directory, d: Identification) {
  return generate(dir.mask[0].name, {
    ref: d.reference,
    model: d.model,
    brand: dir.brand.find((b) => b.id === d.brandId)?.short ?? "",
    family: dir.family.find((f) => f.id === d.family)?.short ?? "",
  });
}
export function branch(rows: Entry[], id: string) {
  const ids = new Set([id]);
  for (const parent of ids)
    for (const row of rows) if (row.parent === parent) ids.add(row.id);
  return ids;
}
export function pathLabel(rows: Entry[], id: string, en: boolean) {
  const names: string[] = [];
  const seen = new Set<string>();
  while (id && !seen.has(id)) {
    seen.add(id);
    const item = rows.find((f) => f.id === id);
    if (!item) break;
    names.unshift((en && item.en) || item.name);
    id = item.parent;
  }
  return names.join(" › ");
}
export function affected(
  section: Section,
  entry: Entry,
  c: Pick<Snapshot, "directory" | "articles">,
) {
  if (!entry.id || section === "mask") return [];
  const ids =
    section === "family"
      ? branch(c.directory.family, entry.id)
      : new Set([entry.id]);
  const name = c.directory.source.find((s) => s.id === entry.id)?.name;
  return c.articles.filter((a) => {
    const d = a.identification!;
    switch (section) {
      case "brand":
        return d.brandId === entry.id;
      case "family":
        return [d.family, ...d.secondary].some((id) => ids.has(id));
      case "keyword":
        return d.tags.includes(entry.id);
      case "source":
        return (
          d.refs.some((r) => r.source === name) ||
          a.impedanceMeta?.source === entry.id ||
          a.answers?.some(
            (r) =>
              r.meta?.source === entry.id ||
              r.cells.some((c) => c.meta?.source === entry.id),
          )
        );
    }
  });
}
export function ordered(rows: Entry[], english: boolean) {
  const result: Entry[] = [];
  const queue = rows.filter((r) => !r.parent);
  const compare = (a: Entry, b: Entry) =>
    a.position - b.position ||
    ((english && a.en) || a.name).localeCompare(
      (english && b.en) || b.name,
      english ? "en" : "fr",
    ) ||
    a.id.localeCompare(b.id);
  queue.sort(compare);
  while (queue.length) {
    const row = queue.shift()!;
    result.push(row);
    queue.unshift(...rows.filter((r) => r.parent === row.id).sort(compare));
  }
  return result;
}
