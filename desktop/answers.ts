import { equal } from "./history";
import type { Directory } from "./directory";
import type { Definition } from "./dictionary";
import { reserved, selectable } from "./dictionary";
import { uuid } from "./presentation";
import {
  count,
  evaluate,
  formatMeasure,
  type Measure,
  type Scale,
} from "./measures";
import type { Effective, Fact } from "./nomenclature";

export type Role = {
  expression?: import("./expression").Expr;
  version?: number;
  id: string;
  property: string;
  name: string;
  en: string;
  required: boolean;
  key: boolean;
};
export type Policy = {
  formula?: import("./calculations").Formula;
  roles: Role[];
  duplicates: "allow" | "warn" | "block";
  proof?: boolean;
  verify?: boolean;
};
export const defaultPolicy = (): Policy => ({ roles: [], duplicates: "warn" });
export type Meta = {
  overrideReason?: string;
  baseline?: string;
  locked?: boolean;
  reason?: string;
  source?: string;
  origin?: string;
  method?: string;
  confidence?: number;
  verification?: string;
  proofs?: { id: string; version: number; reference: string }[];
  conflict?: string;
};
export type Cell = {
  id: string;
  role: string;
  property: string;
  text: string;
  en?: string;
  unit?: string;
  end?: string;
  endUnit?: string;
  op?: Measure["op"];
  minus?: string;
  plus?: string;
  relative?: boolean;
  openLow?: boolean;
  openHigh?: boolean;
  meta?: Meta;
};
export type Answer = {
  id: string;
  property: string;
  cells: Cell[];
  meta?: Meta;
};
export function definition(dir: Directory, id: string) {
  const p = dir.dictionary.find(
    (r) => r.category === "property" && r.id === id,
  );
  if (!p) throw Error("Unknown property");
  return p;
}
export function checkPolicy(p: Definition, dir: Directory) {
  const spec = p.policy;
  if (
    !spec ||
    !Array.isArray(spec.roles) ||
    !["allow", "warn", "block"].includes(spec.duplicates)
  )
    throw Error("Invalid policy");
  const ids = new Set<string>();
  for (const role of spec.roles) {
    const child = definition(dir, role.property);
    if (
      p.kind !== "compound" ||
      child.kind === "compound" ||
      !role.name.trim() ||
      !uuid.test(role.id) ||
      ids.has(role.id) ||
      typeof role.key !== "boolean" ||
      typeof role.required !== "boolean"
    )
      throw Error("Invalid role");
    ids.add(role.id);
  }
}
export function makeRow(
  p: Definition,
  dir: Directory,
  create = () => crypto.randomUUID() as string,
): Answer {
  return {
    id: create(),
    property: p.id,
    cells: (p.kind === "compound"
      ? p.policy.roles
      : [{ id: "", property: p.id }]
    ).map((role) => {
      const child = definition(dir, role.property);
      const unit = dir.units.find(
        (u) => u.quantity === child.quantity && u.reference,
      )?.id;
      return {
        id: create(),
        role: role.id,
        property: child.id,
        text: "",
        ...(unit ? { unit } : {}),
      };
    }),
  };
}
export function copyRow(
  r: Answer,
  create = () => crypto.randomUUID() as string,
): Answer {
  return {
    ...structuredClone(r),
    id: create(),
    cells: r.cells.map((c) => ({ ...structuredClone(c), id: create() })),
  };
}
export const present = (c: Cell) => !!c.text.trim();
export const numeric = (p: Definition) =>
  p.kind === "integer" || p.kind === "decimal";
export function scale(dir: Directory, p: Definition, id?: string): Scale {
  if (!p.quantity && !id) return count;
  const u = dir.units.find(
    (u) => u.quantity === p.quantity && (id ? u.id === id : u.reference),
  );
  if (!u) throw Error("Incompatible unit");
  return u;
}
export function interval(dir: Directory, p: Definition, c: Cell) {
  const input = { text: c.text, unit: scale(dir, p, c.unit) };
  let m: Measure;
  switch (p.form) {
    case "range":
      m = {
        ...input,
        op: "range",
        end: { text: c.end ?? "", unit: scale(dir, p, c.endUnit ?? c.unit) },
        openLow: c.openLow,
        openHigh: c.openHigh,
      };
      break;
    case "tolerance":
      m = {
        ...input,
        op: "tolerance",
        relative: !!c.relative,
        minus: c.minus ?? "",
        plus: c.plus,
      };
      break;
    default: {
      const ops: Record<string, string[]> = {
        single: ["="],
        approx: ["≈"],
        strict: ["<", ">"],
        inclusive: ["≤", "≥"],
        comparison: ["<", ">", "≤", "≥", "≈", "="],
      };
      const op = c.op ?? ops[p.form]?.[0];
      if (!ops[p.form]?.includes(op)) throw Error("Incompatible operator");
      m = { ...input, op } as Measure;
    }
  }
  return evaluate(m, { ...p, integer: p.kind === "integer" });
}
export function renderCell(
  dir: Directory,
  c: Cell,
  en: boolean,
  target?: string,
) {
  if (!present(c)) return "";
  const p = definition(dir, c.property);
  if (numeric(p))
    return formatMeasure(
      interval(dir, p, c),
      scale(dir, p, target || c.unit),
      en ? "en" : "fr",
      p.digits,
    );
  if (p.kind === "boolean")
    return c.text === "true" ? (en ? "Yes" : "Oui") : en ? "No" : "Non";
  if (p.kind === "choice") {
    const o = dir.dictionary.find((r) => r.id === c.text);
    const label = o?.merged ? dir.dictionary.find((r) => r.id === o.merged) : o;
    return (en && label?.en) || label?.name || "—";
  }
  return (en && p.translatable && c.en) || c.text;
}
export function renderRow(
  dir: Directory,
  row: Answer,
  en: boolean,
  target?: string,
) {
  const p = definition(dir, row.property);
  return row.cells
    .filter(present)
    .map((c) => {
      const role = p.policy.roles.find((r) => r.id === c.role);
      return (
        (role ? ((en && role.en) || role.name) + " · " : "") +
        renderCell(dir, c, en, role ? undefined : target)
      );
    })
    .join(" / ");
}
export function answerFacts(
  dir: Directory,
  article: string,
  rows: Answer[],
): Fact[] {
  return rows
    .filter(
      (r) => r.cells.some(present) || definition(dir, r.property).multiple,
    )
    .map((r) => {
      const p = definition(dir, r.property);
      const missing =
        !r.cells.some(present) ||
        p.policy.roles.some(
          (role) =>
            role.required &&
            !r.cells.some((c) => c.role === role.id && present(c)),
        );
      return { article, property: p.id, option: "", incomplete: missing };
    });
}
export function withAnswers(dir: Directory, article: string, rows: Answer[]) {
  return {
    ...dir,
    facts: [
      ...dir.facts.filter((f) => f.article !== article || !f.managed),
      ...answerFacts(dir, article, rows),
    ],
  };
}
export function answerIssues(
  dir: Directory,
  family: string,
  rules: Effective[],
  answers: Answer[],
) {
  const errors: string[] = [],
    warnings: string[] = [];
  const seen = new Set<string>();
  for (const row of answers) {
    const p = definition(dir, row.property),
      rule = rules.find((r) => r.property.id === p.id);
    if (!rule || rule.state !== "active" || rule.values.requirement === "na")
      continue;
    const keys: string[] = [];
    for (const cell of row.cells) {
      if (!present(cell)) continue;
      const child = definition(dir, cell.property);
      const choice = dir.dictionary.find(
        (o) => o.id === cell.text && o.category === "option",
      );
      const option = choice?.merged
        ? dir.dictionary.find((o) => o.id === choice.merged)
        : choice;
      if (
        child.kind === "choice" &&
        (!option || !selectable(option, child.id, family, { directory: dir }))
      )
        errors.push("option");
      if (child.archived) errors.push("archived");
      if (
        p.kind === "compound" &&
        !p.policy.roles.some((r) => r.id === cell.role && r.key)
      )
        continue;
      if (numeric(child)) {
        const { low, high, openLow, openHigh, source } = interval(
          dir,
          child,
          cell,
        );
        keys.push(
          [
            cell.role,
            source.op,
            low?.n,
            low?.d,
            high?.n,
            high?.d,
            openLow,
            openHigh,
          ].join(":"),
        );
      } else
        keys.push(
          JSON.stringify([
            cell.role,
            option?.id ?? cell.text.trim().normalize("NFC"),
          ]),
        );
    }
    if (keys.length && p.policy.duplicates !== "allow") {
      const key = JSON.stringify([p.id, ...keys.sort()]);
      if (seen.has(key))
        (p.policy.duplicates === "block" ? errors : warnings).push("duplicate");
      seen.add(key);
    }
  }
  return { errors, warnings };
}
export function checkAnswers(
  dir: Directory,
  family: string,
  rules: Effective[],
  rows: Answer[],
  old: Answer[],
  retained: Answer[] = rows,
) {
  for (const rule of rules) {
    const id = rule.property.id,
      limit = rule.values.maximum;
    const count = rows.filter((r) => r.property === id).length;
    if (
      limit !== null &&
      count > limit &&
      count > old.filter((r) => r.property === id).length
    )
      throw Error("Too many occurrences");
  }
  const ids = new Set<string>();
  const check = (id: string) => {
    if (!uuid.test(id) || ids.has(id))
      throw Error("Invalid technical identity");
    ids.add(id);
  };
  for (const row of rows) {
    check(row.id);
    const p = definition(dir, row.property),
      rule = rules.find((r) => r.property.id === p.id);
    const original = old.find((r) => r.id === row.id);
    if (reserved(p.id) || !rule || !Array.isArray(row.cells))
      throw Error("Invalid answer");
    if (
      p.policy.formula &&
      (!p.policy.formula.allowOverride ||
        !row.meta?.overrideReason?.trim() ||
        !row.meta.baseline ||
        !row.cells.some(present))
    )
      throw Error("Invalid override");
    if (JSON.stringify(row) === JSON.stringify(original)) {
      for (const c of row.cells) check(c.id);
      continue;
    }
    if (rule.state !== "active" || rule.values.requirement === "na")
      throw Error("Inactive property");
    const roles =
      p.kind === "compound" ? p.policy.roles : [{ id: "", property: p.id }];
    if (!roles.length || roles.length !== row.cells.length)
      throw Error("Invalid composition");
    row.cells.forEach((c, i) => {
      check(c.id);
      const child = definition(dir, c.property);
      if (
        c.role !== roles[i].id ||
        c.property !== roles[i].property ||
        typeof c.text !== "string" ||
        (c.en !== undefined &&
          (!child.translatable || typeof c.en !== "string"))
      )
        throw Error("Invalid cell");
      if (p.policy.roles[i]?.expression && present(c))
        throw Error("Calculated role is read-only");
      if (!present(c)) {
        if (c.end?.trim() || c.minus?.trim() || c.plus?.trim() || c.en?.trim())
          throw Error("Missing primary value");
        return;
      }
      if (child.kind === "boolean" && !["true", "false"].includes(c.text))
        throw Error("Invalid boolean");
      if (
        child.kind === "choice" &&
        !dir.dictionary.some(
          (o) =>
            o.category === "option" && o.list === child.list && o.id === c.text,
        )
      )
        throw Error("Invalid choice");
      if (numeric(child)) interval(dir, child, c);
    });
  }
  return answerIssues(dir, family, rules, retained);
}
export function checkRestoredAnswers(
  old: Answer[] | undefined,
  answers: Answer[],
  next: Effective[],
  errors: string[],
) {
  const changedIds = new Set(
    [...answers, ...(old ?? [])]
      .filter(
        (a) =>
          !answers.some((b) => equal(a, b)) || !old?.some((b) => equal(a, b)),
      )
      .map((a) => a.property),
  );
  if (
    errors.length ||
    next.some(
      (r) =>
        changedIds.has(r.property.id) &&
        (r.state !== "active" ||
          r.values.requirement === "na" ||
          r.issues.some((i) => i !== "review")),
    )
  )
    throw Error("Incompatible restoration");
}
