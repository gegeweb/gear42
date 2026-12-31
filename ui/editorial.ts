import { html, structured, resolve } from "./document";
export { token, fields as properties } from "./document";
import type {
  InternalNote,
  Localized,
  PresentationData,
  StoredUsage,
} from "../desktop/presentation";
import type { Snapshot } from "../desktop/service";
import type { Translate } from "./identity";

export type Language = "fr" | "en";
export type Copy = {
  fr: string;
  en: string;
  source: string | null;
  revision: number;
  sourceRevision: number;
  bind?: boolean;
  confirmed: boolean;
};
export function copy(fr: string, en = ""): Copy {
  return {
    fr,
    en,
    source: fr,
    confirmed: !!en,
    revision: 0,
    sourceRevision: 0,
  };
}
export function change(c: Copy, lang: Language, value: string): Copy {
  if (c[lang] === value) return c;
  return lang === "fr"
    ? { ...c, fr: value }
    : { ...c, en: value, source: c.fr, confirmed: false, bind: true };
}
export function status(c: Copy) {
  if (!c.en.trim()) return "missing";
  if (c.source !== c.fr) return "stale";
  return c.confirmed ? "ready" : "progress";
}
export const states = {
  missing: ["Absente", "Missing"],
  stale: ["À actualiser", "Needs update"],
  ready: ["À jour", "Up to date"],
  progress: ["En cours", "In progress"],
};
export type Usage = { id: string; shared: boolean; label: Copy };
export type Editorial = {
  short: Copy;
  detail: Copy;
  note: string;
  uses: Usage[];
};
export type Measures = {
  technical?: import("../desktop/public-values").PublicValues;
  impedance: number | null;
  net_kg: number | null;
};
export function escapeText(text: string) {
  const box = document.createElement("div");
  box.textContent = text;
  return box.innerHTML;
}
export function parse(html: string) {
  const node = document.createElement("div");
  node.innerHTML = html;
  return node;
}
export function plain(html: string) {
  const node = parse(html);
  node.querySelectorAll("br").forEach((el) => el.replaceWith("\n"));
  node.querySelectorAll("div,p,li,h2,h3").forEach((el) => el.append("\n"));
  return node.textContent.trim();
}
function fromPair<T>(
  p: Localized<T>,
  render: (v: T, lang: Language) => string,
): Copy {
  const fr = render(p.fr, "fr");
  return {
    ...p,
    fr,
    en: render(p.en, "en"),
    source: p.sourceRevision === p.revision ? fr : null,
  };
}
export function usage(u: StoredUsage): Usage {
  return { ...u, label: fromPair(u.label, (v) => v) };
}
export function editorial(item: Snapshot["articles"][number]): Editorial {
  const p = item.presentation;
  return {
    short: fromPair(p.short, (v) => v),
    detail: fromPair(p.detail, html),
    note: html(p.note, "fr"),
    uses: p.uses.map(usage),
  };
}
export function serialize(
  d: Editorial,
  original: PresentationData,
): PresentationData {
  function pair<T>(
    c: Copy,
    convert: (s: string, lang: Language) => T,
  ): Localized<T> {
    return {
      fr: convert(c.fr, "fr"),
      en: convert(c.en, "en"),
      revision: c.revision,
      sourceRevision: c.sourceRevision,
      confirmed: c.confirmed,
      bind: !!c.bind && c.source === c.fr,
    };
  }
  const note = structured(d.note);
  return {
    short: pair(d.short, (v) => v),
    detail: pair(d.detail, (v, lang) =>
      v === html(original.detail[lang], lang)
        ? original.detail[lang]
        : structured(v),
    ),
    note:
      d.note === html(original.note, "fr")
        ? original.note
        : note
          ? ({ ...note, kind: "internalNote" } as InternalNote)
          : null,
    uses: d.uses.map((u) => ({ ...u, label: pair(u.label, (v) => v) })),
  };
}
export function publicCopy(d: Editorial) {
  return JSON.stringify([
    d.short.fr,
    d.short.en,
    d.detail.fr,
    d.detail.en,
    d.uses.map((u) => [
      u.id,
      u.label.fr,
      u.label.en,
      u.label.confirmed,
      u.label.source,
    ]),
  ]);
}
export function output(
  d: Editorial,
  lang: Language,
  values: Measures,
  t: Translate,
  publish = false,
) {
  const fallback: string[] = [];
  function pick(c: Copy, name: string) {
    if (lang === "fr") return c.fr;
    if (status(c) === "ready" || (!publish && c.en.trim())) return c.en;
    if (c.fr || c.en) fallback.push(name);
    return c.fr;
  }
  const short = pick(d.short, t("Description courte", "Short description"));
  const detail = pick(
    d.detail,
    t("Description détaillée", "Detailed description"),
  );
  const rich = resolve(detail, detail === d.detail.en ? lang : "fr", values);
  const uses = d.uses
    .map((u, i) => pick(u.label, t("Usage", "Use") + " " + (i + 1)))
    .filter(Boolean);
  return { short, detail: rich.html, uses, missing: rich.missing, fallback };
}
