import type { Snapshot } from "../desktop/service";
import type {
  Relationship as Relation,
  RelationshipDraft,
} from "../desktop/relationships";
export type { Relationship as Relation } from "../desktop/relationships";
import {
  identity,
  designation,
  displayTitle,
  type Translate,
} from "./identity";

export const types = ["HAS_ACCESSORY", "PACKAGED_IN"] as const;
export type Target = {
  id: string;
  code: string;
  name: string;
  kind: number;
  archived: boolean;
  search: string;
  status: number;
};
export function targets(c: Snapshot): Target[] {
  return c.articles.map((article) => {
    const d = identity(c, article);
    return {
      id: article.id,
      code: d.code,
      name: displayTitle(d, designation(article), c.locale === "en"),
      kind: d.freight.kind,
      archived: d.archived,
      status: d.review,
      search: [
        d.brand,
        d.model,
        d.reference,
        designation(article),
        d.translation,
        d.sku,
        ...d.history,
        ...d.previous,
        ...d.alternatives,
      ].join(" "),
    };
  });
}
export const symmetric = (_type: number) => false;
export const touches = (r: Relation, id: string) =>
  r.from === id || r.to === id;
export const other = (r: Relation, id: string) =>
  r.from === id ? r.to : r.from;
export function makeLink(
  id: string,
  from: string,
  to: string,
  type: number,
  qty = 1,
  option = 0,
): Relation {
  return {
    id,
    from,
    to,
    type,
    qty,
    option,
    condition: "",
    note: "",
    proof: "",
    publish: false,
    inverse: false,
    removed: "",
    reason: "",
    revision: 0,
    preferred: false,
  };
}
type Event = { date: number; before?: Relation; after: Relation };
type Session = { links: Relation[]; journal: Event[] };
export function relations(c: Snapshot): Session {
  return {
    links: c.relationships,
    journal: c.relationshipEvents.map((event) => {
      const previous = c.relationshipEvents.find(
        (entry) =>
          entry.relation === event.relation &&
          entry.revision === event.revision - 1,
      );
      return {
        date: Date.parse(event.date),
        before: previous?.snapshot,
        after: event.snapshot,
      };
    }),
  };
}
export function checkLink(r: Relation, rows: Relation[], t: Translate) {
  if (![0, 4].includes(r.type))
    return t(
      "Type non disponible dans ce jalon",
      "Relationship type not available in this milestone",
    );
  if (!r.from || !r.to || r.from === r.to)
    return t("Choisissez un autre article", "Choose another item");
  const active = rows.filter(
    (l) => l.id !== r.id && !l.removed && l.type === r.type,
  );
  if (active.some((l) => l.from === r.from && l.to === r.to))
    return t("Association déjà présente", "Already linked");
  if (!Number.isSafeInteger(r.qty) || r.qty < 1)
    return t("Entier positif requis", "Positive integer required");
  return "";
}
export function delta(base: Session, links: Relation[]) {
  const changed = links
    .map((after) => ({
      after,
      before: base.links.find((link) => link.id === after.id),
    }))
    .filter(
      ({ before, after }) => JSON.stringify(before) !== JSON.stringify(after),
    );
  const affected = new Set<string>();
  for (const { before, after } of changed) {
    const shared = ({ note, publish, inverse, reason, ...data }: Relation) =>
      JSON.stringify(data);
    if (!before || shared(before) !== shared(after)) {
      affected.add(after.from);
      affected.add(after.to);
    } else {
      if (before.publish !== after.publish) affected.add(after.from);
      if (before.inverse !== after.inverse) affected.add(after.to);
    }
  }
  return { changed, affected };
}
export function saveLinks(
  c: Snapshot,
  id: string,
  base: Session,
  links: Relation[],
): RelationshipDraft | undefined {
  const { changed } = delta(base, links);
  if (!changed.length) return;
  const endpoints = new Set<string>([id]);
  for (const { before, after } of changed) {
    endpoints.add(after.from);
    endpoints.add(after.to);
    if (before) {
      endpoints.add(before.from);
      endpoints.add(before.to);
    }
  }
  return {
    catalogToken: c.token,
    articleRevisions: Object.fromEntries(
      c.articles
        .filter((article) => endpoints.has(article.id))
        .map((article) => [article.id, article.revision ?? 0]),
    ),
    links: changed.map(({ after }) => after),
  };
}
