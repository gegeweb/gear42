import { calculate, type Expr } from "./expression";
import {
  answerIssues,
  definition,
  interval,
  numeric,
  present,
  withAnswers,
  type Cell,
  type Answer,
  type Meta,
} from "./answers";
import {
  ancestors,
  resolveRules,
  type Subject,
  type DraftRules,
  type Effective,
} from "./nomenclature";
import { add, compare, decimal, divide, formatNumber } from "./measures";
import type { Directory } from "./directory";
import { fieldIds, uuid } from "./presentation";
import { stale } from "./provenance";

function inputSnapshot(c: Cell) {
  const { meta, ...input } = c;
  return input;
}
export const operations = [
  "sum",
  "mean",
  "count",
  "add",
  "subtract",
  "greater",
  "min",
  "max",
  "select",
  "present",
  "expression",
] as const;
export type Formula = {
  expression?: Expr;
  variants?: Record<string, Expr>;
  op: (typeof operations)[number];
  left: string;
  right?: string;
  role?: string;
  occurrence?: string;
  allowOverride: boolean;
  version: number;
};
type Trace = {
  references?: { id: string; revision: number }[];
  family?: string;
  formula: Formula;
  baseline: string;
  automatic?: Answer;
  error?: string;
  review: boolean;
};
export const binary = (op: Formula["op"]) =>
  ["add", "subtract", "greater"].includes(op);
export function checkGraph(dir: Directory) {
  const done = new Set<string>(),
    path = new Set<string>();
  function visit(id: string) {
    if (path.has(id))
      throw Error(
        "Circular formula · " +
          [...path, id].map((k) => definition(dir, k).name).join(" → "),
      );
    const p = definition(dir, id),
      f = p.policy.formula;
    if (!f || done.has(id)) return;
    path.add(id);
    if (f.op === "expression") {
      if (
        !f.expression ||
        typeof f.allowOverride !== "boolean" ||
        p.multiple ||
        dir.dictionary.some((d) =>
          d.policy.roles.some((r) => r.property === id),
        )
      )
        throw Error("Invalid expression");
      calculate(dir, p, f.expression, undefined, visit);
      for (const [family, expr] of Object.entries(f.variants ?? {})) {
        if (!dir.family.some((v) => v.id === family))
          throw Error("Unknown variant family");
        calculate(dir, p, expr, undefined, visit);
      }
      path.delete(id);
      done.add(id);
      return;
    }
    const a = definition(dir, f.left);
    const b = binary(f.op) ? definition(dir, f.right ?? "") : undefined;
    const role = a.policy.roles.find((r) => r.id === f.role);
    const input = role ? definition(dir, role.property) : a;
    const mode = dir.units.find((u) => u.quantity === input.quantity)?.mode;
    if (
      (f.op === "select" && (!a.multiple || !uuid.test(f.occurrence ?? ""))) ||
      (["log", "temperature"].includes(mode ?? "") &&
        ["add", "subtract", "sum", "mean"].includes(f.op)) ||
      (!["greater", "count", "present"].includes(f.op) &&
        p.delta !== input.delta) ||
      (b && b.delta !== input.delta) ||
      !operations.includes(f.op) ||
      typeof f.allowOverride !== "boolean" ||
      p.multiple ||
      (p.form !== "single" && numeric(p)) ||
      (["greater", "present"].includes(f.op)
        ? p.kind !== "boolean"
        : !numeric(p)) ||
      (["count", "present"].includes(f.op)
        ? !!p.quantity
        : !numeric(input) ||
          input.form !== "single" ||
          (f.op !== "greater" && input.quantity !== p.quantity)) ||
      (f.role && !role) ||
      (b &&
        (a.multiple ||
          b.multiple ||
          !numeric(b) ||
          b.form !== "single" ||
          b.quantity !== input.quantity)) ||
      dir.dictionary.some((d) => d.policy.roles.some((r) => r.property === id))
    )
      throw Error("Incompatible formula");
    visit(a.id);
    if (b) visit(b.id);
    path.delete(id);
    done.add(id);
  }
  for (const p of dir.dictionary)
    if (p.category === "property") {
      visit(p.id);
      p.policy.roles.forEach((role, i) => {
        if (role.expression)
          calculate(
            dir,
            definition(dir, role.property),
            role.expression,
            p.policy.roles.slice(0, i),
            visit,
          );
      });
    }
}
export function assess(
  dir: Directory,
  subject: Subject,
  family: string,
  answers: Answer[],
  changes: DraftRules["changes"] = {},
  meta?: Meta,
) {
  const traces: Record<string, Trace> = {};
  const lineage = ancestors(dir, family).reverse();
  const retained = answers.map((a) => {
    const roles = definition(dir, a.property).policy.roles;
    if (!roles.some((r) => r.expression)) return a;
    const row = structuredClone(a);
    row.cells.forEach((cell, i) => {
      const role = roles[i];
      if (!role?.expression) return;
      const inputs: unknown[] = [];
      const trace: Trace = (traces[cell.id] = {
        formula: {
          op: "expression",
          expression: role.expression,
          left: a.property,
          role: role.id,
          version: role.version ?? 1,
          allowOverride: false,
        },
        baseline: "",
        review: false,
      });
      const child = definition(dir, cell.property);
      try {
        cell.text = calculate(
          dir,
          child,
          role.expression,
          roles.slice(0, i),
          () => {},
          (id) => {
            const cells = row.cells.filter((c) => c.role === id);
            inputs.push(cells.map(inputSnapshot));
            return cells;
          },
        );
        if (numeric(child)) interval(dir, child, cell);
        trace.automatic = { id: a.id, property: a.property, cells: [cell] };
      } catch (e) {
        cell.text = "";
        trace.error = e instanceof Error ? e.message : "invalid";
      }
      trace.baseline = JSON.stringify([trace.formula, inputs, trace.error]);
    });
    return row;
  });
  const rules = () =>
    resolveRules(
      withAnswers(dir, subject.id, retained),
      subject,
      family,
      changes,
    );
  const active = rules().filter(
    (r) => r.state === "active" && r.values.requirement !== "na",
  );
  function run(id: string) {
    const p = active.find((r) => r.property.id === id)?.property;
    if (!p) throw Error("inactive");
    const f = p.policy.formula;
    if (!f || traces[id]) return;
    const trace: Trace = (traces[id] = {
      formula: f,
      baseline: "",
      review: false,
    });
    const manual = answers.find((a) => a.property === id);
    const inputs: unknown[] = [];
    function source(key: string, role = "") {
      run(key);
      const v =
        key === fieldIds.impedance
          ? subject.impedance
          : key === fieldIds.net_kg
            ? subject.net_kg
            : undefined;
      const cells =
        v === undefined
          ? retained
              .filter(
                (r) =>
                  r.property === key &&
                  (f!.op !== "select" || f!.occurrence === r.id),
              )
              .flatMap((r) =>
                r.cells
                  .filter((c) => (!role || role === c.role) && present(c))
                  .slice(0, 1),
              )
          : v === null
            ? []
            : [{ role: "", property: key, id: key, text: String(v) }];
      inputs.push(cells.map(inputSnapshot));
      return cells;
    }
    function read(key: string, role = "", count = false) {
      const cells = source(key, role);
      if (f!.op === "present") return [decimal(cells.length ? "1" : "0")];
      if (
        role &&
        f!.op !== "select" &&
        definition(dir, key).policy.roles.find((r) => r.id === role)
          ?.required &&
        cells.length !== retained.filter((r) => r.property === key).length
      )
        throw Error("incomplete");
      if (!cells.length || (!count && binary(f!.op) && cells.length !== 1))
        throw Error("missing");
      if (count) return [decimal(String(cells.length))];
      return cells.map(
        (c) => interval(dir, definition(dir, c.property), c).nominal!,
      );
    }
    try {
      function simple() {
        const values = read(f!.left, f!.role, f!.op === "count"),
          a = values.reduce(add),
          b = binary(f!.op) ? read(f!.right!)[0] : decimal("0");
        const n =
          f!.op === "min" || f!.op === "max"
            ? values.reduce((x, y) =>
                compare(x, y) < 0n === (f!.op === "min") ? x : y,
              )
            : f!.op === "mean"
              ? divide(a, decimal(String(values.length)))
              : f!.op === "subtract"
                ? add(a, { ...b, n: -b.n })
                : add(a, b);
        return f!.op === "present"
          ? String(a.n !== 0n)
          : f!.op === "greater"
            ? String(compare(a, b) > 0n)
            : formatNumber(n, "en", 34).replaceAll(",", "");
      }
      const variant = lineage.find((key) => f.variants?.[key]);
      trace.family = variant;
      const expr = variant ? f.variants![variant] : f.expression;
      const text =
        f.op === "expression"
          ? calculate(
              dir,
              p,
              expr!,
              undefined,
              () => {},
              (key) => source(key),
            )
          : simple();
      const cell = { id, role: "", text, property: id };
      if (numeric(p)) interval(dir, p, cell);
      trace.automatic = { id, property: id, cells: [cell] };
      if (!manual) retained.push(trace.automatic);
    } catch (e) {
      trace.error = e instanceof Error ? e.message : "invalid";
    }
    trace.baseline = JSON.stringify([
      f,
      inputs,
      trace.error,
      ...(trace.family ? [trace.family] : []),
    ]);
    trace.review = !!manual && manual.meta?.baseline !== trace.baseline;
  }
  for (const r of active) run(r.property.id);
  const rows = rules();
  const evidence = [
    ...dir.evidence,
    ...answers
      .flatMap((a) => [a.meta, ...a.cells.map((c) => c.meta)])
      .concat(meta)
      .flatMap((m) => m?.proofs ?? []),
  ];
  for (const r of rows) {
    if (r.state !== "active" || r.values.requirement === "na") continue;
    const p = r.property;
    const flag = (s: string) => {
      if (!r.issues.includes(s)) r.issues.push(s);
    };
    if (traces[p.id]?.review) flag("override");
    const local = retained.filter((a) => a.property === p.id);
    try {
      for (const error of answerIssues(dir, family, [r], local).errors)
        flag(error);
    } catch {
      flag("invalid");
    }
    function control(d: typeof p, m?: Meta) {
      if (d.policy.proof && !m?.proofs?.length) flag("proof");
      if (
        (d.policy.verify && m?.verification !== "verified") ||
        stale(m, evidence) ||
        m?.verification === "review"
      )
        flag("review");
      if (m?.conflict?.trim()) flag("conflict");
    }
    if (p.id === fieldIds.impedance && r.count) control(p, meta);
    for (const a of local) {
      if (p.kind === "compound") control(p, a.meta);
      for (const c of a.cells)
        if (present(c)) control(definition(dir, c.property), c.meta);
    }
  }
  return { rows, retained, traces };
}
export function stats(rows: Effective[], level?: "expected" | "required") {
  const relevant = rows.filter(
    (r) =>
      r.state === "active" &&
      (level
        ? r.values.requirement === level
        : ["required", "expected"].includes(r.values.requirement)),
  );
  const complete = relevant.filter(
    (r) => r.count && r.issues.every((i) => i === "override"),
  ).length;
  return { complete, total: relevant.length };
}
export function completion(rows: Effective[], level: "expected" | "required") {
  const { complete, total } = stats(rows, level);
  return complete + "/" + total;
}
export function guardDerivedLocks(
  old: Answer[],
  next: Answer[],
  before: Record<string, Trace>,
  after: Record<string, Trace>,
) {
  for (const row of old) {
    const live = next.find((r) => r.id === row.id);
    for (const c of row.cells) {
      if (!before[c.id]) continue;
      if (
        ((row.meta?.locked && live?.meta?.locked) ||
          (c.meta?.locked &&
            live?.cells.find((n) => n.id === c.id)?.meta?.locked)) &&
        before[c.id].baseline !== after[c.id]?.baseline
      )
        throw Error("Locked calculation");
    }
  }
}
