import { validSymbol } from "../desktop/validation";
import { freightDemo } from "./freight";
import { logisticsProfile } from "../desktop/logistics";
import type { Snapshot, Identification } from "../desktop/service";
type Article = Snapshot["articles"][number];
export type Translate = (fr: string, en: string) => string;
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
export type Identity = Omit<Identification, "kind"> & {
  freight: ReturnType<typeof freightDemo>;
};
const session = new Map<string, Identity>();
export function speakerDemo(a: Article) {
  return (
    a.code === "DEMO-001" || !!a.identification?.history.includes("DEMO-001")
  );
}
export function identity(c: Snapshot, a: Article): Identity {
  const { kind, ...data } = a.identification!;
  const cached = session.get(c.id + "/" + a.id);
  const freight = {
    ...freightDemo(speakerDemo(a)),
    ...(a.logisticsProfile ?? (cached ? logisticsProfile(cached.freight) : {})),
  };
  return {
    ...data,
    freight: {
      ...freight,
      kind,
      transport:
        (a.physical?.dimensions.map((n) => n?.toString() ?? "") as
          [string, string, string] | undefined) ?? freight.transport,
      distributed: !!a.physical?.distributedReason,
      distributedReason: a.physical?.distributedReason ?? "",
    },
  };
}
export function designation(a: Article) {
  return a.name;
}
export function displayTitle(d: Identity, name: string, en: boolean) {
  return d.model.trim()
    ? [d.brand.trim(), d.model.trim()].filter(Boolean).join(" ")
    : (en && d.translation.trim()) || name.trim();
}
export function commitIdentity(c: Snapshot, a: Article, d: Identity) {
  session.set(c.id + "/" + a.id, d);
}
export function needsReview(
  old: Identity,
  d: Identity,
  contentChanged: boolean,
  keywords: Snapshot["directory"]["keyword"],
) {
  const significant = (i: Identity) => [
    i.code,
    i.brandId,
    i.model,
    i.translation,
    i.sku,
    i.brandReason,
    i.skuReason,
    i.freight,
    i.alternatives,
    i.family,
    i.tags
      .filter((id) =>
        keywords.some((k) => k.id === id && k.visibility === "public"),
      )
      .sort(),
  ];
  return (
    old.review === 2 &&
    (contentChanged ||
      JSON.stringify(significant(old)) !== JSON.stringify(significant(d)))
  );
}
export function issue(c: Snapshot, id: string, d: Identity, t: Translate) {
  const code = d.code.trim().normalize("NFC");
  if (!code) return t("Code obligatoire", "Code required");
  if (
    c.articles.some((a) => {
      const other = identity(c, a);
      return (
        a.id !== id &&
        [other.code, ...other.history].some(
          (value) => value.trim().normalize("NFC") === code,
        )
      );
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
  if (d.symbols.some((s) => !validSymbol(s, d.reference)))
    return t("Code-barres ou QR invalide", "Invalid barcode or QR code");
  return "";
}

export { session as demoStore };
