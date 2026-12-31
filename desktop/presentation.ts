// Portable document format.
type TextRun<Mark extends string> = {
  type: "text";
  text: string;
  marks?: Mark[];
  href?: string;
};

type BasicMark = "bold" | "italic";
type PublicMark = BasicMark | "underline";
type PropertyRun = {
  type: "property";
  propertyId: string;
  selection?: string;
  marks?: PublicMark[];
};

type BodyBlock<Run> =
  | { type: "paragraph"; content: Run[] }
  | { type: "list"; ordered: boolean; items: Run[][] };

// Every emitted property is required. Skip the entire fragment when
// the controlling property is absent, including its text and punctuation.
type ConditionalRun = {
  type: "ifPresent";
  propertyId: string;
  selection?: string;
  content: PublicRun[];
};

type PublicRun = TextRun<PublicMark> | PropertyRun | ConditionalRun;
type PublicBlock =
  | BodyBlock<PublicRun>
  | { type: "heading"; level: 2 | 3; content: PublicRun[] };

export type DetailedDescription = {
  version: 1;
  kind: "description";
  blocks: PublicBlock[];
};

export type InternalNote = {
  version: 1;
  kind: "internalNote";
  blocks: BodyBlock<TextRun<BasicMark>>[];
};

export type LocalizedDescriptions = {
  short?: string;
  detailed?: DetailedDescription;
};

export type { PublicRun, PublicBlock };
export const fieldIds = {
  impedance: "270947b8-8798-45d2-8d55-12507d8fe2fa",
  net_kg: "9a524d1a-c419-4a60-b9c3-565b5957fec3",
};
export type Localized<T> = {
  fr: T;
  en: T;
  revision: number;
  sourceRevision: number;
  confirmed: boolean;
  // Only an explicit edit or confirmation binds a translation to the current source.
  bind?: boolean;
};
export type StoredUsage = {
  id: string;
  shared: boolean;
  label: Localized<string>;
};
export type PresentationData = {
  short: Localized<string>;
  detail: Localized<DetailedDescription | null>;
  note: InternalNote | null;
  uses: StoredUsage[];
  unsupported?: boolean;
};
export type PresentationEdit = {
  value: PresentationData;
  removeTranslated?: boolean;
  sharedToken?: string;
  sharedBase?: Record<
    string,
    { label: StoredUsage["label"]; revisions: Record<string, number> }
  >;
};
export const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function validSelection(value: unknown) {
  if (typeof value !== "string") return false;
  if (uuid.test(value) || value === "all" || value === "count") return true;
  const [op, role, ...extra] = value.split(".");
  return (
    !extra.length &&
    ["sum", "mean", "min", "max"].includes(op) &&
    (role === undefined || uuid.test(role))
  );
}
export function validLink(s: string) {
  try {
    return /^https?:\/\/[^\s]+$/i.test(s) && !!new URL(s).hostname;
  } catch {
    return false;
  }
}
export function documentJSON(
  input: unknown,
  kind: "description" | "internalNote",
) {
  const fail = (): never => {
    throw Error("Invalid presentation document");
  };
  const keys = (obj: object, allowed: string[]) => {
    if (
      !obj ||
      typeof obj !== "object" ||
      Object.keys(obj).some((k) => !allowed.includes(k))
    )
      fail();
  };
  const doc = input as DetailedDescription | InternalNote;
  keys(doc, ["version", "kind", "blocks"]);
  if (doc.version !== 1 || doc.kind !== kind || !Array.isArray(doc.blocks))
    fail();
  const internal = kind === "internalNote";
  let count = 0;
  function runs(values: PublicRun[], depth = 0): PublicRun[] {
    if (!Array.isArray(values) || depth > 12) fail();
    return values.map((v): PublicRun => {
      if (!v || ++count > 50000) fail();
      if (v.type === "ifPresent") {
        keys(v, ["type", "propertyId", "selection", "content"]);
        if (
          internal ||
          typeof v.propertyId !== "string" ||
          !uuid.test(v.propertyId) ||
          (v.selection !== undefined && !validSelection(v.selection))
        )
          fail();
        return {
          type: v.type,
          propertyId: v.propertyId,
          ...(v.selection ? { selection: v.selection } : {}),
          content: runs(v.content, depth + 1),
        };
      }
      const known: PublicMark[] = internal
        ? ["bold", "italic"]
        : ["bold", "italic", "underline"];
      if (
        v.marks !== undefined &&
        (!Array.isArray(v.marks) || v.marks.some((m) => !known.includes(m)))
      )
        fail();
      const marks = known.filter((m) => v.marks?.includes(m));
      const format = marks.length ? { marks } : {};
      if (v.type === "property") {
        keys(v, ["type", "propertyId", "selection", "marks"]);
        if (
          internal ||
          typeof v.propertyId !== "string" ||
          !uuid.test(v.propertyId) ||
          (v.selection !== undefined && !validSelection(v.selection))
        )
          fail();
        return {
          type: v.type,
          propertyId: v.propertyId,
          ...(v.selection ? { selection: v.selection } : {}),
          ...format,
        };
      }
      keys(v, ["type", "text", "marks", "href"]);
      if (
        v.type !== "text" ||
        typeof v.text !== "string" ||
        (v.href !== undefined &&
          (typeof v.href !== "string" || !validLink(v.href)))
      )
        fail();
      return {
        type: "text",
        text: v.text,
        ...format,
        ...(v.href ? { href: v.href } : {}),
      };
    });
  }
  const blocks = doc.blocks.map((b) => {
    if (!b || ++count > 50000) fail();
    if (b.type === "list") {
      keys(b, ["type", "ordered", "items"]);
      if (typeof b.ordered !== "boolean" || !Array.isArray(b.items)) fail();
      return {
        type: b.type,
        ordered: b.ordered,
        items: b.items.map((item) => runs(item)),
      };
    }
    if (b.type === "heading") {
      keys(b, ["type", "level", "content"]);
      if (internal || ![2, 3].includes(b.level)) fail();
      return { type: b.type, level: b.level, content: runs(b.content) };
    }
    keys(b, ["type", "content"]);
    if (b.type !== "paragraph") fail();
    return { type: b.type, content: runs(b.content) };
  });
  const json = JSON.stringify({ version: 1, kind, blocks });
  if (json.length > 2000000) fail();
  return json;
}
