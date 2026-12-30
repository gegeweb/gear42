import type { Snapshot } from "../desktop/service";
import type { Translate } from "./identity";

export type Language = "fr" | "en";
export type Copy = {
  fr: string;
  en: string;
  source: string;
  confirmed: boolean;
};
export function copy(fr: string, en = ""): Copy {
  return { fr, en, source: fr, confirmed: !!en };
}
export function change(c: Copy, lang: Language, value: string): Copy {
  if (c[lang] === value) return c;
  return lang === "fr"
    ? { ...c, fr: value }
    : { ...c, en: value, source: c.fr, confirmed: false };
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
export const library: Usage[] = [
  ["Retour de scène", "Stage monitoring"],
  ["Diffusion de proximité", "Near-field sound reinforcement"],
  ["Front-fill", "Front fill"],
  ["Installation fixe", "Fixed installation"],
  ["Chant", "Vocals"],
  ["Prise de parole", "Speech"],
].map(([fr, en], i) => ({ id: String(i), shared: true, label: copy(fr, en) }));
export type Editorial = {
  short: Copy;
  detail: Copy;
  note: string;
  uses: Usage[];
};
export type Measures = { impedance: number | null; net_kg: number | null };
export const properties = {
  impedance: ["Impédance", "Impedance", "Ω"],
  net_kg: ["Poids net", "Net weight", "kg"],
};
export function token(key: keyof Measures, optional: boolean, lang: Language) {
  const label = properties[key][lang === "fr" ? 0 : 1];
  return (
    '<span contenteditable="false" data-field="' +
    key +
    '" data-optional="' +
    optional +
    '">' +
    (optional ? "◇ " : "") +
    label +
    "</span>"
  );
}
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
export function resolve(html: string, lang: Language, values: Measures) {
  const node = parse(html),
    missing: string[] = [];
  node.querySelectorAll<HTMLElement>("[data-field]").forEach((el) => {
    const key = el.dataset.field as keyof Measures;
    const [fr, en, unit] = properties[key],
      n = values[key],
      label = lang === "fr" ? fr : en;
    const absent = n === null || !Number.isFinite(n);
    if (absent && el.dataset.optional === "true") {
      el.remove();
      return;
    }
    if (absent) missing.push(label);
    const value = absent
      ? "[" + label + " ?]"
      : n.toLocaleString(lang, { maximumSignificantDigits: 15 }) + " " + unit;
    el.replaceWith(
      el.dataset.optional === "true"
        ? " (" + label + " · " + value + ")"
        : value,
    );
  });
  return { html: node.innerHTML, missing };
}
const memory = new Map<string, Editorial>();
export function editorial(
  key: string,
  item: Snapshot["articles"][number],
): Editorial {
  const existing = memory.get(key);
  if (existing) return existing;
  const speaker = item.code === "DEMO-001";
  const sample = speaker && !item.description;
  const detail = sample
    ? copy(
        "La <b>X8</b> peut compléter la couverture d’une zone du public ou servir de retour de scène.<br>Impédance nominale de " +
          token("impedance", false, "fr") +
          token("net_kg", true, "fr") +
          ".",
        "The <b>X8</b> can cover part of the audience or serve as a stage monitor.<br>Nominal impedance of " +
          token("impedance", false, "en") +
          token("net_kg", true, "en") +
          ".",
      )
    : copy(escapeText(item.description));
  return {
    detail,
    short: speaker
      ? copy(
          "Enceinte coaxiale compacte pour la diffusion de proximité et les retours de scène.",
          "Compact coaxial loudspeaker for near-field coverage and stage monitoring.",
        )
      : copy(""),
    uses: speaker ? library.slice(0, 3) : [],
    note: "",
  };
}
export function storeEditorial(key: string, value: Editorial) {
  memory.set(key, value);
}
export function publicCopy(d: Editorial) {
  return JSON.stringify([
    d.short.fr,
    d.short.en,
    d.detail.fr,
    d.detail.en,
    d.uses.map((u) => [u.id, u.label.fr, u.label.en]),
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

export { memory as demoStore };
