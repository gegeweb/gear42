import type { Snapshot } from "../desktop/service";
import { packages } from "./freight";
import {
  identity,
  designation,
  displayTitle,
  commitIdentity,
  type Translate,
} from "./identity";

export const types = [
  "HAS_ACCESSORY",
  "REQUIRES",
  "COMPATIBLE_WITH",
  "COMPOSED_OF",
  "PACKAGED_IN",
  "VARIANT_OF",
  "ALTERNATIVE_TO",
  "REPLACES",
] as const;
export type Relation = {
  id: string;
  from: string;
  to: string;
  type: number;
  qty: number;
  option: number;
  condition: string;
  note: string;
  proof: string;
  publish: boolean;
  inverse: boolean;
  removed: string;
  reason: string;
};
export type Target = {
  id: string;
  code: string;
  name: string;
  kind: number;
  archived: boolean;
  search: string;
  status: number;
};
export function targets(c: Snapshot, t: Translate): Target[] {
  const demo: [string, string, string, number][] = [
    ["ACC-01", "Lyre de fixation", "Mounting bracket", 1],
    ["ACC-02", "Housse de protection", "Protective cover", 1],
    ["AMP-04", "Amplificateur 4 canaux", "Four-channel amplifier", 0],
    ["AMP-08", "Amplificateur 8 canaux", "Eight-channel amplifier", 0],
    ["SYS-02", "Kit de diffusion", "Speaker kit", 3],
    ["VAR-01", "Déclinaison blanche", "White finish", 0],
    ["ALT-01", "Enceinte compacte", "Compact speaker", 0],
    ["OLD-01", "Modèle précédent", "Previous model", 0],
    ["LIC-01", "Licence de contrôle", "Control licence", 4],
    ["CAB-01", "Câble de liaison", "Signal cable", 1],
    ...packages.map((p, i): [string, string, string, number] => [
      "BOX-" + i,
      p.label,
      p.label.replace("Démo", "Demo"),
      2,
    ]),
  ];
  return [
    ...c.articles.map((a) => {
      const d = identity(c, a);
      return {
        id: a.id,
        code: d.code,
        name: displayTitle(d, designation(a), c.locale === "en"),
        kind: d.freight.kind,
        archived: d.archived,
        status: d.review,
        search: [
          d.brand,
          d.model,
          d.reference,
          designation(a),
          d.translation,
          d.sku,
          ...d.history,
          ...d.previous,
          ...d.alternatives,
        ].join(" "),
      };
    }),
    ...demo.map(([id, fr, en, kind]) => ({
      id,
      code: id,
      name: t(fr, en),
      kind,
      archived: false,
      status: 2,
      search: fr + " " + en,
    })),
  ];
}
export const symmetric = (type: number) => type === 2 || type === 6;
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
  };
}
type Event = { date: number; before?: Relation; after: Relation };
type Session = { links: Relation[]; journal: Event[] };
const sessions = new Map<string, Session>();
export function relations(c: Snapshot): Session {
  const cached = sessions.get(c.id);
  if (cached) return cached;
  const x = c.articles.find((a) => a.code === "DEMO-001")?.id;
  const links: Relation[] = x
    ? [
        { ...makeLink("bracket", x, "ACC-01", 0, 1, 1), publish: true },
        makeLink("cover", x, "ACC-02", 0),
        makeLink("amp", x, "AMP-04", 1),
        makeLink("compatible", x, "AMP-04", 2, 1, 2),
        makeLink("kit", "SYS-02", x, 3, 2),
        ...packages.map((p, i) =>
          makeLink("pkg" + i, x, "BOX-" + i, 4, p.capacity),
        ),
        makeLink("variant", "VAR-01", x, 5),
        makeLink("alternative", x, "ALT-01", 6),
        makeLink("predecessor", x, "OLD-01", 7),
      ]
    : [];
  return { links, journal: [] };
}
export function checkLink(r: Relation, rows: Relation[], t: Translate) {
  if (!r.from || !r.to || r.from === r.to)
    return t("Choisissez un autre article", "Choose another item");
  const active = rows.filter(
    (l) => l.id !== r.id && !l.removed && l.type === r.type,
  );
  if (
    active.some(
      (l) =>
        (l.from === r.from && l.to === r.to) ||
        (symmetric(r.type) && l.to === r.from && l.from === r.to),
    )
  )
    return t("Association déjà présente", "Already linked");
  if (r.type === 5 && active.some((l) => l.from === r.from))
    return t(
      "Cette variante a déjà un parent",
      "This variant already has a parent",
    );
  if ([3, 5, 7].includes(r.type)) {
    const queue = [[r.to]],
      seen = new Set<string>();
    while (queue.length) {
      const path = queue.shift()!,
        last = path.at(-1)!;
      if (last === r.from)
        return (
          t("Cycle interdit", "Cycle rejected") +
          " · " +
          [r.from, ...path].join(" → ")
        );
      if (seen.has(last)) continue;
      seen.add(last);
      active
        .filter((l) => l.from === last)
        .forEach((l) => queue.push([...path, l.to]));
    }
  }
  if (!Number.isSafeInteger(r.qty) || r.qty < 1)
    return t("Entier positif requis", "Positive integer required");
  return "";
}
export function delta(base: Session, links: Relation[]) {
  const changed = links
    .map((after) => ({
      after,
      before: base.links.find((l) => l.id === after.id),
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
) {
  const { changed, affected } = delta(base, links);
  if (!changed.length) return;
  sessions.set(c.id, {
    links,
    journal: [
      ...changed.map((e) => ({ ...e, date: Date.now() })),
      ...base.journal,
    ],
  });
  for (const a of c.articles) {
    if (a.id === id || !affected.has(a.id)) continue;
    const old = identity(c, a);
    if (old.review === 2) commitIdentity(c, a, old, { ...old, review: 1 });
  }
}

export { sessions as demoStore };
