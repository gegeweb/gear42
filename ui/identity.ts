import { freightDemo } from "./freight";
import type { Snapshot } from "../desktop/service";
type Article = Snapshot["articles"][number];
export type Translate = (fr: string, en: string) => string;
export const families = [
  ["ENC", "Sonorisation › Enceintes", "Sound › Speakers"],
  ["BACK", "Backline", "Backline"],
  ["MON", "Sonorisation › Retours de scène", "Sound › Stage monitors"],
  ["MIC", "Sonorisation › Microphones", "Sound › Microphones"],
];
export const keywords = [
  ["Générique", "Generic"],
  ["Fabrication interne", "In-house fabrication"],
  ["Compact", "Compact"],
  ["À vérifier · Interne", "Review · Internal"],
];
export const reviews = [
  ["Brouillon", "Draft"],
  ["À vérifier", "Pending review"],
  ["Validé", "Validated"],
];
export const lifecycle = [
  ["Non renseigné", "Unknown"],
  ["Annoncé", "Announced"],
  ["Commercialisé", "In production"],
  ["Fin de vie", "End of life"],
  ["Arrêté", "Discontinued"],
];
function example(a: Article) {
  const speaker = a.code === "DEMO-001";
  return {
    reference: speaker ? "000289" : "000290",
    code: a.code,
    history: speaker ? ["ART-000289"] : ([] as string[]),
    brand: speaker ? "L-Acoustics" : "",
    model: speaker && a.name === "L-Acoustics X8" ? "X8" : "",
    translation:
      speaker && a.name === "L-Acoustics X8"
        ? "Passive 8-inch coaxial loudspeaker"
        : "",
    sku: "",
    brandReason: "",
    skuReason: "",
    freight: freightDemo(speaker),
    alternatives: [] as string[],
    previous: [] as string[],
    family: speaker ? 0 : 1,
    secondary: speaker ? [2] : [],
    tags: speaker ? [2] : [],
    review: speaker ? 2 : 0,
    commercial: 0,
    archived: false,
    refs: speaker
      ? [
          {
            source: "Studio 42",
            value: "004587",
            url: "",
            note: "",
            obsolete: false,
          },
        ]
      : [],
    symbols: speaker
      ? [{ format: "Code 128", value: "004587", generated: false }]
      : [],
  };
}
export type Identity = ReturnType<typeof example>;
const session = new Map<string, Identity>();
export function identity(c: Snapshot, a: Article) {
  return session.get(c.id + "/" + a.id) ?? example(a);
}
export function designation(a: Article) {
  return a.code === "DEMO-001" && a.name === "L-Acoustics X8"
    ? "Enceinte coaxiale passive 8 pouces"
    : a.name;
}
export function displayTitle(d: Identity, name: string, en: boolean) {
  return d.model.trim()
    ? [d.brand.trim(), d.model.trim()].filter(Boolean).join(" ")
    : (en && d.translation.trim()) || name.trim();
}
export function commitIdentity(
  c: Snapshot,
  a: Article,
  old: Identity,
  d: Identity,
) {
  const code = d.code.trim(),
    sku = d.sku.trim();
  session.set(c.id + "/" + a.id, {
    ...d,
    code,
    sku,
    history:
      code !== old.code
        ? [old.code, ...old.history.filter((h) => h !== code)]
        : old.history,
    previous:
      sku !== old.sku
        ? [old.sku, ...old.previous].filter((v) => v && v !== sku)
        : old.previous,
  });
}
export function needsReview(
  old: Identity,
  d: Identity,
  contentChanged: boolean,
) {
  const significant = (i: Identity) => [
    i.code,
    i.brand,
    i.model,
    i.translation,
    i.sku,
    i.brandReason,
    i.skuReason,
    i.freight,
    i.alternatives,
    i.family,
    i.tags.filter((n) => n !== 3).sort(),
  ];
  return (
    old.review === 2 &&
    (contentChanged ||
      JSON.stringify(significant(old)) !== JSON.stringify(significant(d)))
  );
}
export function issue(c: Snapshot, id: string, d: Identity, t: Translate) {
  const code = d.code.trim();
  if (!code) return t("Code obligatoire", "Code required");
  if (
    c.articles.some((a) => {
      const other = identity(c, a);
      return a.id !== id && [other.code, ...other.history].includes(code);
    })
  )
    return t("Code déjà réservé", "Code already reserved");
  if (d.alternatives.some((s) => !s.trim()))
    return t(
      "Référence alternative incomplète",
      "Incomplete alternative reference",
    );
  if (d.refs.some((r) => !r.value.trim() || !r.source.trim()))
    return t("Référence externe incomplète", "Incomplete external reference");
  if (d.refs.some((r) => r.url && !/^https?:\/\//i.test(r.url)))
    return t("URL attendue en http ou https", "Enter an HTTP or HTTPS URL");
  if (d.symbols.some((s) => !s.value.trim()))
    return t("Code-barres ou QR incomplet", "Incomplete barcode or QR code");
  return "";
}

export { session as demoStore };
