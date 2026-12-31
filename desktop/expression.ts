import {
  definition,
  interval,
  numeric,
  present,
  type Cell,
  type Role,
} from "./answers";
import type { Directory } from "./directory";
import type { Definition } from "./dictionary";
import {
  add,
  compare,
  decimal,
  divide,
  formatNumber,
  mul,
  normalize,
  type Ratio,
} from "./measures";

export const arity = {
  input: 0,
  constant: 0,
  add: 2,
  subtract: 2,
  multiply: 2,
  divide: 2,
  greater: 2,
  less: 2,
  equal: 2,
  and: 2,
  or: 2,
  not: 1,
  when: 3,
  present: 1,
  round: 1,
  min: 2,
  max: 2,
};
export type Expr = {
  op: keyof typeof arity;
  args?: Expr[];
  id?: string;
  unit?: string;
  text?: string;
  digits?: number;
  part?: "low" | "high" | "nominal";
  aggregate?: "sum" | "mean" | "min" | "max" | "count";
};
type Value = Ratio | boolean;
type Node = { kind: string; get: () => Value };
export function calculate(
  dir: Directory,
  output: Definition,
  expr: Expr,
  roles: Role[] | undefined,
  visit: (id: string) => void,
  read?: (id: string) => Cell[],
) {
  let remaining = 128;
  const invalid = (): never => {
    throw Error("Incompatible expression");
  };
  const mode = (q: string) => dir.units.find((u) => u.quantity === q)?.mode;
  const kind = (p: Definition) =>
    p.kind === "boolean"
      ? "bool"
      : numeric(p)
        ? (p.delta ? "delta:" : "") + p.quantity
        : invalid();
  function compile(x: Expr, depth: number): Node {
    if (
      !x ||
      (x.args !== undefined && !Array.isArray(x.args)) ||
      depth > 12 ||
      --remaining < 0 ||
      !Object.hasOwn(arity, x.op) ||
      arity[x.op] !== (x.args?.length ?? 0)
    )
      return invalid();
    const op = x.op;
    if (op === "constant") {
      const u = dir.units.find((v) => v.id === x.unit);
      if (x.unit && !u) return invalid();
      const value = u ? normalize(x.text ?? "", u) : decimal(x.text ?? "");
      return { kind: u?.quantity ?? "", get: () => value };
    }
    if (op === "input") {
      const id = x.id ?? "";
      const p = definition(
        dir,
        roles ? (roles.find((r) => r.id === id)?.property ?? "") : id,
      );
      if (!roles) visit(id);
      const agg = x.aggregate;
      if (
        p.archived ||
        (!roles && p.multiple) !== !!agg ||
        (agg && !["sum", "mean", "min", "max", "count"].includes(agg))
      )
        return invalid();
      if (
        agg !== "count" &&
        (p.kind === "compound" ||
          (p.form !== "single" &&
            (!x.part || !["low", "high", "nominal"].includes(x.part))) ||
          (p.kind === "boolean" && agg) ||
          ((agg === "sum" || agg === "mean") &&
            p.quantity &&
            mode(p.quantity) !== "linear"))
      )
        return invalid();
      return {
        kind: agg === "count" ? "" : kind(p),
        get: () => {
          const cells = read!(id).filter(present);
          if (!cells.length) throw Error("missing");
          if (agg === "count") return decimal(String(cells.length));
          if (p.kind === "boolean") return cells[0].text === "true";
          const values = cells.map((c) => {
            const v = interval(dir, p, c)[
              p.form === "single" ? "nominal" : x.part!
            ];
            if (!v) throw Error("missing");
            return v;
          });
          if (agg === "min" || agg === "max")
            return values.reduce((a, b) =>
              compare(a, b) < 0n === (agg === "min") ? a : b,
            );
          const sum = values.reduce(add);
          return agg === "mean"
            ? divide(sum, decimal(String(values.length)))
            : sum;
        },
      };
    }
    const [a, b, c] = x.args!.map((v) => compile(v, depth + 1));
    const bool = "bool";
    if (op === "present")
      return {
        kind: bool,
        get: () => {
          try {
            a.get();
            return true;
          } catch (e) {
            if (e instanceof Error && e.message === "missing") return false;
            throw e;
          }
        },
      };
    if (op === "when") {
      if (a.kind !== bool || b.kind !== c.kind) return invalid();
      return { kind: b.kind, get: () => (a.get() ? b.get() : c.get()) };
    }
    if (op === "not" || op === "and" || op === "or") {
      if (a.kind !== bool || (b && b.kind !== bool)) return invalid();
      return {
        kind: bool,
        get: () =>
          op === "not"
            ? !a.get()
            : op === "and"
              ? a.get() && b.get()
              : a.get() || b.get(),
      };
    }
    if (a.kind === bool || b?.kind === bool) return invalid();
    const comparison = ["greater", "less", "equal"].includes(op);
    const product = op === "multiply" || op === "divide";
    if (
      product ? b.kind && (op === "divide" || a.kind) : b && a.kind !== b.kind
    )
      return invalid();
    if (
      !comparison &&
      !["round", "min", "max"].includes(op) &&
      [a.kind, b?.kind].some(
        (q) => q && ["temperature", "log"].includes(mode(q) ?? ""),
      )
    )
      return invalid();
    if (
      op === "round" &&
      (!Number.isInteger(x.digits) || x.digits! < 0 || x.digits! > 34)
    )
      return invalid();
    return {
      kind: comparison ? bool : a.kind || b?.kind || "",
      get: () => {
        const l = a.get() as Ratio,
          r = b?.get() as Ratio;
        switch (op) {
          case "add":
            return add(l, r);
          case "subtract":
            return add(l, { ...r, n: -r.n });
          case "multiply":
            return mul(l, r);
          case "divide":
            if (!r.n) throw Error("division");
            return divide(
              r.n < 0n ? { ...l, n: -l.n } : l,
              r.n < 0n ? { ...r, n: -r.n } : r,
            );
          case "greater":
            return compare(l, r) > 0n;
          case "less":
            return compare(l, r) < 0n;
          case "equal":
            return compare(l, r) === 0n;
          case "min":
            return compare(l, r) < 0n ? l : r;
          case "max":
            return compare(l, r) > 0n ? l : r;
          case "round": {
            const k = 10n ** BigInt(x.digits!);
            return {
              n:
                (l.n < 0n ? -1n : 1n) *
                ((2n * (l.n < 0n ? -l.n : l.n) * k + l.d) / (2n * l.d)),
              d: k,
            };
          }
          default:
            return invalid();
        }
      },
    };
  }
  const root = compile(expr, 0);
  if (root.kind !== kind(output) || output.form !== "single") return invalid();
  if (!read) return "";
  const result = root.get();
  if (typeof result === "boolean") return String(result);
  if (output.kind === "integer" && result.n % result.d) throw Error("integer");
  return formatNumber(result, "en", 34).replaceAll(",", "");
}
