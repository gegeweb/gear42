import {
  fieldIds,
  validLink,
  type DetailedDescription,
  type InternalNote,
  type PublicBlock,
  type PublicRun,
} from "./presentation";
type Key = keyof typeof fieldIds;
type Format = { marks?: ("bold" | "italic" | "underline")[]; href?: string };
export function escape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
const tags = { bold: "b", italic: "i", underline: "u" };
export const fields = {
  impedance: ["Impédance", "Impedance", "Ω"],
  net_kg: ["Poids net", "Net weight", "kg"],
};
export function token(
  key: string,
  optional: boolean,
  lang: string,
  technical?: import("./public-values").PublicValues,
) {
  if (technical?.[key]) {
    const [propertyId, selection] = key.split("/");
    const run = { type: "property" as const, propertyId, selection };
    const node = optional
      ? { ...run, type: "ifPresent" as const, content: [run] }
      : run;
    const field = technical[key];
    return (
      '<span contenteditable="false" data-field="technical" data-node="' +
      escape(JSON.stringify(node)) +
      '">' +
      (optional ? "◇ " : "") +
      escape(lang === "fr" ? field.label : field.english) +
      "</span>"
    );
  }
  return (
    '<span contenteditable="false" data-field="' +
    key +
    '" data-optional="' +
    optional +
    '">' +
    (optional ? "◇ " : "") +
    fields[key as Key][lang === "fr" ? 0 : 1] +
    "</span>"
  );
}
function keyFor(id: string) {
  return (Object.keys(fieldIds) as Key[]).find((k) => fieldIds[k] === id);
}
function formatted(s: string, run: Format) {
  if (run.href && validLink(run.href))
    s = '<a href="' + escape(run.href) + '">' + s + "</a>";
  for (const m of run.marks ?? [])
    s = "<" + tags[m] + ">" + s + "</" + tags[m] + ">";
  return s;
}
export type Preview = {
  values: {
    impedance: number | null;
    net_kg: number | null;
    technical?: import("./public-values").PublicValues;
  };
  missing: string[];
};
export function runsHTML(
  runs: PublicRun[],
  lang: string,
  preview?: Preview,
): string {
  return runs
    .map((r) => {
      if (r.type === "text")
        return formatted(escape(r.text).replaceAll("\n", "<br>"), r);
      const key = !r.selection ? keyFor(r.propertyId) : undefined;
      const item =
        preview?.values.technical?.[
          r.propertyId + (r.selection ? "/" + r.selection : "")
        ];
      const text = lang === "en" ? item?.en : item?.fr;
      const label = key
        ? fields[key as Key][lang === "fr" ? 0 : 1]
        : item
          ? lang === "en"
            ? item.english
            : item.label
          : r.propertyId + (r.selection ? "/" + r.selection : "");
      const optional = r.type === "ifPresent";
      if (!preview) {
        if (key && !optional) return formatted(token(key, false, lang), r);
        return (
          '<span contenteditable="false" data-field="' +
          (key ?? "unknown") +
          '" data-node="' +
          escape(JSON.stringify(r)) +
          '">' +
          (optional ? "◇ " : "") +
          escape(label) +
          "</span>"
        );
      }
      const n = key ? preview.values[key] : null;
      if (!text && (n === null || !Number.isFinite(n))) {
        if (optional && (item || key || !preview.values.technical)) return "";
        preview.missing.push(label);
        return "[" + escape(label) + " ?]";
      }
      if (optional) {
        const content = runsHTML(r.content, lang, preview);
        return r.content.length === 1 &&
          r.content[0].type === "property" &&
          r.content[0].propertyId === r.propertyId
          ? " (" + escape(label) + " · " + content + ")"
          : content;
      }
      return formatted(
        text
          ? escape(text)
          : n!.toLocaleString(lang, { maximumSignificantDigits: 15 }) +
              " " +
              fields[key!][2],
        r,
      );
    })
    .join("");
}
export function html(
  doc: DetailedDescription | InternalNote | null,
  lang: string,
  preview?: Preview,
) {
  return (
    doc?.blocks
      .map((b) => {
        if (b.type === "list") {
          const tag = b.ordered ? "ol" : "ul";
          return (
            "<" +
            tag +
            ">" +
            b.items
              .map((item) => "<li>" + runsHTML(item, lang, preview) + "</li>")
              .join("") +
            "</" +
            tag +
            ">"
          );
        }
        const tag = b.type === "heading" ? "h" + b.level : "p";
        return (
          "<" +
          tag +
          ">" +
          runsHTML(b.content, lang, preview) +
          "</" +
          tag +
          ">"
        );
      })
      .join("") ?? ""
  );
}
