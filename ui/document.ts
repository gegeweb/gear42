import {
  fieldIds,
  validLink,
  type DetailedDescription,
  type InternalNote,
  type PublicBlock,
  type PublicRun,
} from "../desktop/presentation";
type Key = keyof typeof fieldIds;
type Format = { marks?: ("bold" | "italic" | "underline")[]; href?: string };
function escape(value: string) {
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
export function token(key: Key, optional: boolean, lang: string) {
  return (
    '<span contenteditable="false" data-field="' +
    key +
    '" data-optional="' +
    optional +
    '">' +
    (optional ? "◇ " : "") +
    fields[key][lang === "fr" ? 0 : 1] +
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
type Preview = { values: Record<Key, number | null>; missing: string[] };
function runsHTML(runs: PublicRun[], lang: string, preview?: Preview): string {
  return runs
    .map((r) => {
      if (r.type === "text")
        return formatted(escape(r.text).replaceAll("\n", "<br>"), r);
      const key = keyFor(r.propertyId);
      const label = key ? fields[key][lang === "fr" ? 0 : 1] : r.propertyId;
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
      if (n === null || !Number.isFinite(n)) {
        if (optional) return "";
        preview.missing.push(label);
        return "[" + escape(label) + " ?]";
      }
      if (optional) {
        const content = runsHTML(r.content, lang, preview);
        return r.content.length === 1 &&
          r.content[0].type === "property" &&
          r.content[0].propertyId === r.propertyId
          ? " (" + label + " · " + content + ")"
          : content;
      }
      return formatted(
        n.toLocaleString(lang, { maximumSignificantDigits: 15 }) +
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
              .map((item) => "<li>" + runsHTML(item, lang) + "</li>")
              .join("") +
            "</" +
            tag +
            ">"
          );
        }
        const tag = b.type === "heading" ? "h" + b.level : "p";
        return "<" + tag + ">" + runsHTML(b.content, lang) + "</" + tag + ">";
      })
      .join("") ?? ""
  );
}
function property(el: HTMLElement): PublicRun {
  if (el.dataset.node) return JSON.parse(el.dataset.node);
  const propertyId = fieldIds[el.dataset.field as Key];
  const p: PublicRun = { type: "property", propertyId };
  return el.dataset.optional === "true"
    ? { type: "ifPresent", propertyId, content: [p] }
    : p;
}
export function resolve(
  value: string,
  lang: string,
  values: Preview["values"],
) {
  const node = document.createElement("div"),
    missing: string[] = [];
  node.innerHTML = value;
  node.querySelectorAll<HTMLElement>("[data-field]").forEach((el) => {
    el.outerHTML = runsHTML([property(el)], lang, { values, missing });
  });
  return { html: node.innerHTML, missing };
}
function inline(nodes: Node[], format: Format = {}): PublicRun[] {
  const result: PublicRun[] = [];
  for (const node of nodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      result.push({ type: "text", text: node.textContent ?? "", ...format });
      continue;
    }
    if (!(node instanceof HTMLElement)) continue;
    const tag = node.tagName;
    if (tag === "BR") {
      result.push({ type: "text", text: "\n", ...format });
      continue;
    }
    if (node.dataset.field) {
      const p = property(node);
      if (p.type === "property" && format.marks) p.marks = format.marks;
      result.push(p);
      continue;
    }
    if (["UL", "OL", "H2", "H3"].includes(tag))
      throw Error("Unsupported nesting");
    const marks = new Set(format.marks);
    if (
      ["B", "STRONG"].includes(tag) ||
      Number(node.style.fontWeight) >= 600 ||
      node.style.fontWeight === "bold"
    )
      marks.add("bold");
    if (["I", "EM"].includes(tag) || node.style.fontStyle === "italic")
      marks.add("italic");
    if (tag === "U" || node.style.textDecoration.includes("underline"))
      marks.add("underline");
    const href = node.getAttribute("href") ?? format.href;
    result.push(
      ...inline(Array.from(node.childNodes), {
        ...(marks.size ? { marks: [...marks] } : {}),
        ...(href ? { href } : {}),
      }),
    );
  }
  return result;
}
export function structured(value: string): DetailedDescription | null {
  if (!value) return null;
  const root = document.createElement("div");
  root.innerHTML = value;
  const blocks: PublicBlock[] = [];
  let pending: Node[] = [];
  function flush() {
    if (pending.length)
      blocks.push({ type: "paragraph", content: inline(pending) });
    pending = [];
  }
  for (const node of Array.from(root.childNodes)) {
    if (
      !(node instanceof HTMLElement) ||
      !["P", "DIV", "H2", "H3", "UL", "OL"].includes(node.tagName)
    ) {
      pending.push(node);
      continue;
    }
    flush();
    const tag = node.tagName;
    if (tag === "UL" || tag === "OL")
      blocks.push({
        type: "list",
        ordered: tag === "OL",
        items: Array.from(node.children, (li) =>
          inline(Array.from(li.childNodes)),
        ),
      });
    else {
      const content = inline(Array.from(node.childNodes));
      if (tag === "H2" || tag === "H3")
        blocks.push({ type: "heading", level: tag === "H2" ? 2 : 3, content });
      else blocks.push({ type: "paragraph", content });
    }
  }
  flush();
  return { version: 1, kind: "description", blocks };
}
