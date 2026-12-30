// Portable document format. Rendering property references is planned for 0.3.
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
