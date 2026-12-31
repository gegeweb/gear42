import React, { useState } from "react";
import { arity, type Expr } from "../desktop/expression";
import type { Role } from "../desktop/answers";
import { checkGraph, assess, type Formula } from "../desktop/calculations";
import type { Definition } from "../desktop/dictionary";
import type { Snapshot } from "../desktop/service";

export const input = (): Expr => ({ op: "input", id: "" });
const labels: Record<Expr["op"], string> = {
  input: "Entrée",
  constant: "Constante",
  add: "+",
  subtract: "−",
  multiply: "×",
  divide: "÷",
  greater: ">",
  less: "<",
  equal: "=",
  and: "Et",
  or: "Ou",
  not: "Non",
  when: "Si",
  present: "Présence",
  round: "Arrondi",
  min: "Min",
  max: "Max",
};
type Props = {
  catalog: Snapshot;
  roles?: Role[];
  value: Expr;
  set: (v: Expr) => void;
  depth?: number;
};
export function Expression({
  catalog,
  roles,
  value: x,
  set,
  depth = 0,
}: Props) {
  const dir = catalog.directory,
    en = catalog.locale === "en",
    t = (fr: string, english: string) => (en ? english : fr);
  const options =
    roles ??
    dir.dictionary.filter(
      (p) =>
        p.category === "property" &&
        !p.archived &&
        ["decimal", "integer", "boolean"].includes(p.kind),
    );
  const selected = dir.dictionary.find(
    (p) => p.id === (roles ? roles.find((r) => r.id === x.id)?.property : x.id),
  );
  return (
    <fieldset className="expression">
      <select
        aria-label={t("Opération", "Operation")}
        value={x.op}
        onChange={(ev) => {
          const op = ev.target.value as Expr["op"];
          set({
            op,
            args: Array.from({ length: arity[op] }, input),
            ...(op === "round" ? { digits: 0 } : {}),
          });
        }}
      >
        {Object.entries(labels).map(([op, label]) => (
          <option
            key={op}
            value={op}
            disabled={depth >= 12 && !!arity[op as Expr["op"]]}
          >
            {en && label.length > 1 ? op : label}
          </option>
        ))}
      </select>
      {x.op === "input" && (
        <>
          <select
            aria-label={t("Entrée", "Input")}
            value={x.id ?? ""}
            onChange={(ev) => set({ op: "input", id: ev.target.value })}
          >
            <option value="">—</option>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {(en && p.en) || p.name}
              </option>
            ))}
          </select>
          {selected?.multiple && !roles && (
            <select
              value={x.aggregate ?? ""}
              onChange={(ev) =>
                set({ ...x, aggregate: ev.target.value as Expr["aggregate"] })
              }
            >
              <option value="">—</option>
              {["sum", "mean", "min", "max", "count"].map((v, i) => (
                <option key={v} value={v}>
                  {t(["Somme", "Moyenne", "Min", "Max", "Nombre"][i], v)}
                </option>
              ))}
            </select>
          )}
          {selected &&
            selected.form !== "single" &&
            x.aggregate !== "count" && (
              <select
                value={x.part ?? ""}
                onChange={(ev) =>
                  set({ ...x, part: ev.target.value as Expr["part"] })
                }
              >
                <option value="">—</option>
                <option value="low">Min</option>
                <option value="high">Max</option>
                <option value="nominal">{t("Nominale", "Nominal")}</option>
              </select>
            )}
        </>
      )}
      {x.op === "constant" && (
        <>
          <input
            aria-label={t("Constante", "Constant")}
            value={x.text ?? ""}
            onChange={(ev) => set({ ...x, text: ev.target.value })}
          />
          <select
            value={x.unit ?? ""}
            onChange={(ev) => set({ ...x, unit: ev.target.value })}
          >
            <option value="">—</option>
            {dir.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.symbol}
              </option>
            ))}
          </select>
        </>
      )}
      {x.op === "round" && (
        <input
          type="number"
          min={0}
          max={34}
          value={x.digits}
          onChange={(ev) => set({ ...x, digits: +ev.target.value })}
        />
      )}
      {x.args?.map((arg, i) => (
        <div key={i}>
          {x.op === "when" &&
            [
              t("Condition", "Condition"),
              t("Alors", "Then"),
              t("Sinon", "Else"),
            ][i]}
          <Expression
            catalog={catalog}
            depth={depth + 1}
            roles={roles}
            value={arg}
            set={(v) =>
              set({ ...x, args: x.args!.map((a, j) => (j === i ? v : a)) })
            }
          />
        </div>
      ))}
    </fieldset>
  );
}
export function Variants({
  catalog: c,
  entry,
  edit,
}: {
  catalog: Snapshot;
  entry: Definition;
  edit: (part: Partial<Formula>) => void;
}) {
  const [article, choose] = useState(""),
    f = entry.policy.formula!,
    en = c.locale === "en",
    variants = f.variants ?? {};
  const t = (fr: string, english: string) => (en ? english : fr);
  const preview = () => {
    const a = c.articles.find((v) => v.id === article);
    if (!a) return "";
    try {
      const id = entry.id || "preview",
        dir = {
          ...c.directory,
          dictionary: [
            ...c.directory.dictionary.filter((p) => p.id !== id),
            { ...entry, id },
          ],
        };
      checkGraph(dir);
      const result = assess(dir, a, a.identification!.family, a.answers ?? [], {
        [id]: { property: id, mode: "add", settings: {} },
      }).traces[id];
      return (
        result?.automatic?.cells[0].text ?? t("Indisponible", "Unavailable")
      );
    } catch {
      return t("Expression incompatible", "Incompatible expression");
    }
  };
  return (
    <div>
      <Expression
        catalog={c}
        value={f.expression ?? input()}
        set={(expression) => edit({ expression })}
      />
      {Object.entries(variants).map(([id, x]) => (
        <fieldset key={id}>
          <legend>{c.directory.family.find((p) => p.id === id)?.name}</legend>
          <Expression
            catalog={c}
            value={x}
            set={(v) => edit({ variants: { ...variants, [id]: v } })}
          />
          <button
            onClick={() => {
              const copy = { ...variants };
              delete copy[id];
              edit({ variants: copy });
            }}
          >
            {t("Hériter", "Inherit")}
          </button>
        </fieldset>
      ))}
      <select
        value=""
        onChange={(ev) =>
          edit({
            variants: {
              ...variants,
              [ev.target.value]: f.expression ?? input(),
            },
          })
        }
      >
        <option value="" disabled>
          {t("+ Variante par famille", "+ Family variant")}
        </option>
        {c.directory.family
          .filter((p) => !variants[p.id])
          .map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
      </select>
      <select value={article} onChange={(ev) => choose(ev.target.value)}>
        <option value="">
          {t("Essayer sur une fiche", "Preview on item")}
        </option>
        {c.articles.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
      <output>{preview()}</output>
    </div>
  );
}
