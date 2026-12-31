import {
  fieldIds,
  type PublicRun,
  type PublicBlock,
  type DetailedDescription,
} from "../desktop/presentation";
import { runsHTML, type Preview } from "../desktop/document-render";
export { html, token, fields, runsHTML } from "../desktop/document-render";
type Key = keyof typeof fieldIds;
type Format = { marks?: ("bold" | "italic" | "underline")[]; href?: string };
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
