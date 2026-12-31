import { assess } from "./calculations";
import { technicalMatch, type Query } from "./technical-search";
import type { Snapshot } from "./service";

export type SearchQuery = {
  catalog: string;
  text: string;
  archived: boolean;
  scan: boolean;
  format: string;
};
export type SearchHit = {
  id: string;
  fields: string[];
  periods?: { value: string; from: string; until: string }[];
};
export function normalizeSearch(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC");
}
export function tokens(value: string) {
  const whole = normalizeSearch(value);
  return [whole, ...whole.split(/[^\p{L}\p{N}]+/u)].filter(Boolean);
}
export function prefixEnd(prefix: string) {
  const chars = Array.from(prefix);
  while (chars.length) {
    const last = chars.pop()!.codePointAt(0)!;
    if (last !== 0x10ffff)
      return (
        chars.join("") +
        String.fromCodePoint(last === 0xd7ff ? 0xe000 : last + 1)
      );
  }
  return null;
}
export function incomplete(c: Snapshot, a: Snapshot["articles"][number]) {
  const d = a.identification;
  if (!d || d.kind === 4) return [];
  return assess(c.directory, a, d.family, a.answers ?? [], {}, a.impedanceMeta)
    .rows.filter(
      (r) =>
        r.state === "active" &&
        ["required", "expected"].includes(r.values.requirement) &&
        (!r.count || r.issues.some((i) => i !== "override")),
    )
    .sort((a, b) => Number(!!a.count) - Number(!!b.count));
}
export const emptyFilters = {
  quality: "",
  technical: [] as Query[],
  text: "",
  scan: false,
  format: "",
  brand: "",
  kind: "",
  review: "",
  commercial: "",
  keyword: "",
  source: "",
  primary: false,
  sort: "rank",
};
export type Filters = typeof emptyFilters;
type Item = Snapshot["articles"][number];
export function filterItems(
  catalog: Snapshot,
  filters: Filters,
  branch: Set<string>,
  archived: boolean,
  matches?: SearchHit[],
) {
  const source = catalog.directory.source.find(
    (s) => s.id === filters.source,
  )?.name;
  const rank = new Map(matches?.map((row, i) => [row.id, i]));
  const rows = catalog.articles.filter((a) => {
    const d = a.identification!;
    return (
      d.archived === archived &&
      (!matches || rank.has(a.id)) &&
      (branch.has("") ||
        branch.has(d.family) ||
        (!filters.primary && d.secondary.some((id) => branch.has(id)))) &&
      (!filters.brand ||
        (filters.brand === "none"
          ? !d.brandId
          : d.brandId === filters.brand)) &&
      (!filters.kind || String(d.kind) === filters.kind) &&
      (filters.quality !== "photo" ||
        !a.image ||
        !catalog.thumbnails?.[a.image.id]) &&
      (filters.quality !== "review" || d.review === 1) &&
      (filters.quality !== "enrich" || incomplete(catalog, a).length > 0) &&
      (!filters.review || String(d.review) === filters.review) &&
      (!filters.commercial || String(d.commercial) === filters.commercial) &&
      (!filters.keyword || d.tags.includes(filters.keyword)) &&
      (!filters.source || d.refs.some((r) => r.source === source)) &&
      (!filters.technical ||
        technicalMatch(catalog.directory, a, filters.technical))
    );
  });
  const ref = (a: Item) => Number(a.identification!.reference);
  const name = (a: Item) =>
    (catalog.locale === "en" && a.identification!.translation) || a.name;
  const collator = new Intl.Collator(catalog.locale, { numeric: true });
  if (matches || filters.sort !== "rank")
    rows.sort((a, b) => {
      const by =
        filters.sort === "name"
          ? collator.compare(name(a), name(b))
          : filters.sort === "code"
            ? collator.compare(a.code, b.code)
            : filters.sort === "reference"
              ? 0
              : rank.get(a.id)! - rank.get(b.id)!;
      return by || ref(a) - ref(b);
    });
  return rows;
}
