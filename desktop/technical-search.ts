import { assess } from "./calculations";
import type { Directory } from "./directory";
import type { Item } from "./history";
import {
  definition,
  interval,
  numeric,
  present,
  scale,
  type Cell,
} from "./answers";
import {
  add,
  compare,
  evaluate,
  matches,
  normalize,
  decimal,
} from "./measures";
import { fieldIds } from "./presentation";
export type Criterion = {
  role: string;
  text: string;
  unit?: string;
  end?: string;
  margin?: string;
  mode?: "nominal" | "covers" | "inside" | "overlap";
};
export type Query = { property: string; sum: boolean; criteria: Criterion[] };
export function technicalMatch(
  dir: Directory,
  a: Item,
  queries: Query | Query[],
) {
  const criteria = Array.isArray(queries) ? queries : [queries];
  if (!criteria.length) return true;
  const { rows, retained } = assess(
    dir,
    a,
    a.identification!.family,
    a.answers ?? [],
  );
  return criteria.every((q) => {
    if (!q.property) return true;
    if (
      !rows.some(
        (r) =>
          r.property.id === q.property &&
          r.state === "active" &&
          r.values.requirement !== "na",
      )
    )
      return false;
    const n =
      q.property === fieldIds.impedance
        ? a.impedance
        : q.property === fieldIds.net_kg
          ? a.net_kg
          : null;
    const groups: Cell[][] =
      n !== null
        ? [
            [
              {
                property: q.property,
                text: String(n),
                id: q.property,
                role: "",
              },
            ],
          ]
        : retained.filter((r) => r.property === q.property).map((r) => r.cells);
    const tests = q.criteria.filter((c) => c.text.trim());
    function test(cells: Cell[], c: Criterion) {
      const selected = cells.filter((x) => x.role === c.role && present(x));
      if (!selected.length) return false;
      const p = definition(dir, selected[0].property);
      if (!numeric(p))
        return (
          !q.sum &&
          selected[0].text.trim().toLowerCase() === c.text.trim().toLowerCase()
        );
      const u = scale(dir, p, c.unit),
        values = selected.map((x) => interval(dir, p, x));
      if (!q.sum && !c.margin)
        return (
          matches(
            values[0],
            evaluate(
              c.end
                ? {
                    op: "range",
                    text: c.text,
                    unit: u,
                    end: { text: c.end, unit: u },
                  }
                : { op: "=", text: c.text, unit: u },
              { delta: p.delta },
            ),
            c.mode ?? (c.end ? "overlap" : "nominal"),
          ) === true
        );
      if (
        (q.sum && u.mode !== "linear") ||
        values.some((v) => !v.nominal) ||
        c.end
      )
        return false;
      const total = values.map((v) => v.nominal!).reduce(add),
        goal = normalize(c.text, u, p.delta),
        margin = c.margin ? normalize(c.margin, u, true) : decimal("0");
      return (
        margin.n >= 0n &&
        compare(total, add(goal, margin)) <= 0n &&
        compare(goal, add(total, margin)) <= 0n
      );
    }
    try {
      return q.sum
        ? tests.length === 1 && test(groups.flat(), tests[0])
        : groups.some((g) => g.some(present) && tests.every((c) => test(g, c)));
    } catch {
      return false;
    }
  });
}
