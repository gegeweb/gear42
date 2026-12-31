import { defaultPolicy, type Policy } from "./answers";
import type { Snapshot } from "./service";
import { fieldIds } from "./presentation";

export const categories = ["property", "group", "list", "option"] as const;
export type Category = (typeof categories)[number];
export const kinds = [
  "text",
  "integer",
  "decimal",
  "boolean",
  "choice",
  "compound",
] as const;
export type Definition = {
  category: Category;
  id: string;
  name: string;
  en: string;
  state: "current" | "outdated" | "draft";
  code: string;
  aliases: string;
  aliasesEn: string;
  position: number;
  archived: boolean;
  group: string;
  kind: (typeof kinds)[number];
  multiple: boolean;
  translatable: boolean;
  policy: Policy;
  form: string;
  quantity: string;
  delta: boolean;
  min: string;
  max: string;
  digits: number;
  list: string;
  extensible: boolean;
  merged: string;
  excludedFamilies: string[];
  excludedProperties: string[];
  articles: string[];
};
export type DictionaryEdit = {
  section: "dictionary";
  entry: Definition;
  catalog: string;
  token: string;
  confirmed?: boolean;
  fromSheet?: boolean;
  fromEnrichment?: boolean;
};
export function emptyDefinition(category: Category): Definition {
  return {
    category,
    id: "",
    name: "",
    en: "",
    state: "current",
    code: "",
    aliases: "",
    aliasesEn: "",
    position: 0,
    archived: false,
    group: "",
    kind: "text",
    multiple: false,
    translatable: false,
    policy: defaultPolicy(),
    form: "single",
    quantity: "",
    delta: false,
    min: "",
    max: "",
    digits: 6,
    list: "",
    extensible: false,
    merged: "",
    excludedFamilies: [],
    excludedProperties: [],
    articles: [],
  };
}
export function reserved(id: string) {
  return id === fieldIds.impedance || id === fieldIds.net_kg;
}
export function impact(
  entry: Definition,
  c: Pick<Snapshot, "directory" | "articles">,
) {
  const rows = c.directory.dictionary;
  const properties = rows.filter(
    (p) =>
      p.category === "property" &&
      (entry.category === "group"
        ? p.group === entry.id
        : entry.category === "property"
          ? p.id === entry.id
          : p.list === (entry.category === "list" ? entry.id : entry.list)),
  );
  const ids = new Set(properties.flatMap((p) => p.articles));
  const articles = c.articles.filter(
    (a) =>
      ids.has(a.id) ||
      properties.some(
        (p) => reserved(p.id) || JSON.stringify(a.presentation).includes(p.id),
      ),
  );
  return { properties, articles };
}
export function selectable(
  option: Definition,
  property: string,
  family: string,
  c: Pick<Snapshot, "directory">,
) {
  const rows = c.directory.dictionary;
  if (
    option.category !== "option" ||
    option.archived ||
    option.excludedProperties.includes(property) ||
    !rows.some(
      (r) => r.id === option.list && r.category === "list" && !r.archived,
    ) ||
    !rows.some(
      (r) =>
        r.id === property &&
        r.category === "property" &&
        r.list === option.list &&
        !r.archived,
    )
  )
    return false;
  const seen = new Set<string>();
  while (family && !seen.has(family)) {
    if (option.excludedFamilies.includes(family)) return false;
    seen.add(family);
    family = c.directory.family.find((f) => f.id === family)?.parent ?? "";
  }
  return true;
}
