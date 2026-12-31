import {
  add,
  compare,
  decimal,
  divide,
  project,
  formatNumber,
} from "./measures";
import {
  definition,
  numeric,
  scale,
  present,
  interval,
  renderRow,
  type Answer,
} from "./answers";
import type { Directory } from "./directory";
import type { Effective } from "./nomenclature";
import { reserved } from "./dictionary";
export type PublicValues = Record<
  string,
  { fr: string; en: string; label: string; english: string }
>;
export function publicValues(
  dir: Directory,
  rows: Effective[],
  answers: Answer[],
) {
  const fields: PublicValues = {};
  for (const r of rows) {
    const p = r.property;
    if (reserved(p.id) || r.state !== "active" || r.values.requirement === "na")
      continue;
    const items = answers.filter((a) => a.property === p.id);
    function entry(id: string, list: Answer[], suffix = "") {
      const render = (en: boolean) =>
        list
          .map((a) => {
            try {
              return renderRow(dir, a, en, r.values.unit);
            } catch {
              return "";
            }
          })
          .filter(Boolean)
          .join(" · ");
      fields[id] = {
        fr: render(false),
        en: render(true),
        label: p.name + suffix,
        english: (p.en || p.name) + suffix,
      };
    }
    if (p.multiple) {
      entry(p.id + "/all", items);
      fields[p.id + "/all"].label += " · Liste";
      fields[p.id + "/all"].english += " · List";
      const valid = items.filter((a) => a.cells.some(present));
      const count = valid.length ? String(valid.length) : "";
      fields[p.id + "/count"] = {
        label: p.name + " · Nombre",
        english: (p.en || p.name) + " · Count",
        fr: count,
        en: count,
      };
      for (const role of p.kind === "compound" ? p.policy.roles : [undefined]) {
        const d = role ? definition(dir, role.property) : p;
        if (!numeric(d) || d.form !== "single") continue;
        const unit = scale(
          dir,
          d,
          role ? undefined : r.values.unit || undefined,
        );
        const cells = valid.map((a) =>
          a.cells.find((c) => c.role === (role?.id ?? "")),
        );
        const name = p.name + (role ? " · " + role.name : ""),
          english =
            (p.en || p.name) + (role ? " · " + (role.en || role.name) : "");
        for (const [op, fr, en] of [
          ["sum", "Somme", "Sum"],
          ["mean", "Moyenne", "Mean"],
          ["min", "Min", "Min"],
          ["max", "Max", "Max"],
        ]) {
          if (unit.mode !== "linear" && (op === "sum" || op === "mean"))
            continue;
          const render = (locale: "fr" | "en") => {
            if (!cells.length || cells.some((c) => !c || !present(c)))
              return "";
            try {
              const values = cells.map((c) => interval(dir, d, c!).nominal!);
              const total = values.reduce(add);
              const n =
                op === "sum"
                  ? total
                  : op === "mean"
                    ? divide(total, decimal(String(values.length)))
                    : values.reduce((a, b) =>
                        compare(a, b) < 0n === (op === "min") ? a : b,
                      );
              return (
                formatNumber(project(n, unit, d.delta), locale, d.digits) +
                (unit.symbol ? " " + unit.symbol : "")
              );
            } catch {
              return "";
            }
          };
          fields[p.id + "/" + op + (role ? "." + role.id : "")] = {
            label: name + " · " + fr,
            english: english + " · " + en,
            fr: render("fr"),
            en: render("en"),
          };
        }
      }
      items.forEach((a, i) => entry(p.id + "/" + a.id, [a], " · " + (i + 1)));
    } else entry(p.id, items);
  }
  return fields;
}
