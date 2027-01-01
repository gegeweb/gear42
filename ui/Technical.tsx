import { Excerpt } from "./Excerpt";
import { technicalMessages } from "./Nomenclature";
import { assess, completion, stats } from "../desktop/calculations";
import { Provenance } from "./Provenance";
import React, { useState } from "react";
import type { Effective, Settings } from "../desktop/nomenclature";
import {
  convert,
  formatNumber,
  referenceNumber,
  type Unit,
  type OriginalInput,
} from "../desktop/measures";
import { fieldIds } from "../desktop/presentation";
import { selectable, type Definition } from "../desktop/dictionary";
import {
  makeRow,
  copyRow,
  present,
  definition,
  numeric,
  scale,
  renderRow,
  type Answer,
  type Cell,
} from "../desktop/answers";
import type { Snapshot } from "../desktop/service";
import type { Translate } from "./identity";
import "./technical.css";

export type Entry = {
  meta?: import("../desktop/answers").Meta;
  value: string;
  input?: OriginalInput;
  verified?: boolean;
};
type Props = {
  assist: import("./Excerpt").Assist & { globalTrigger?: number };
  traces: ReturnType<typeof assess>["traces"];
  catalog: Snapshot;
  family: string;
  rows: Effective[];
  answers: Answer[];
  save: (a: Answer[]) => void;
  editing: boolean;
  t: Translate;
  display: string;
  impedance: Entry;
  change: (e: Entry) => void;
  fold: Record<string, boolean>;
  setFold: (v: Record<string, boolean>) => void;
  focus: string;
  setRule: (r: Effective, s: Partial<Settings>) => void;
  addProperty: (property: import("../desktop/dictionary").Definition) => void;
};

function Value({
  cell: c,
  p,
  title,
  patch,
  ctx,
}: {
  cell: Cell;
  p: Definition;
  title: string;
  patch: (v: Partial<Cell>) => void;
  ctx: Props;
}) {
  const { catalog: cat, t, family } = ctx,
    dir = cat.directory,
    en = cat.locale === "en";
  const units = dir.units.filter((u) => u.quantity === p.quantity);
  const u = scale(dir, p, c.unit);
  const field = title + (u.symbol ? " (" + u.symbol + ")" : "");
  const choices = (key: "unit" | "endUnit") =>
    units.length > 0 && (
      <select
        aria-label={
          t("Unité", "Unit") + " · " + title + (key === "endUnit" ? " 2" : "")
        }
        value={c[key] ?? c.unit ?? ""}
        onChange={(ev) => patch({ [key]: ev.target.value })}
      >
        {units.map((v) => (
          <option key={v.id} value={v.id}>
            {v.symbol}
          </option>
        ))}
      </select>
    );
  if (p.kind === "choice" || p.kind === "boolean")
    return (
      <select
        aria-label={title}
        value={c.text}
        onChange={(ev) => patch({ text: ev.target.value })}
      >
        <option value="">—</option>
        {p.kind === "boolean" ? (
          <>
            <option value="true">{t("Oui", "Yes")}</option>
            <option value="false">{t("Non", "No")}</option>
          </>
        ) : (
          dir.dictionary
            .filter(
              (o) =>
                o.category === "option" &&
                o.list === p.list &&
                (o.id === c.text || selectable(o, p.id, family, cat)),
            )
            .sort((a, b) => a.position - b.position)
            .map((o) => (
              <option
                key={o.id}
                value={o.id}
                disabled={!selectable(o, p.id, family, cat)}
              >
                {(en && o.en) || o.name}
              </option>
            ))
        )}
      </select>
    );
  const ops: Record<string, string[]> = {
    strict: ["<", ">"],
    inclusive: ["≤", "≥"],
    comparison: ["=", "≈", "<", ">", "≤", "≥"],
  };
  return (
    <>
      {ops[p.form] && (
        <select
          aria-label={t("Opérateur", "Operator")}
          value={c.op}
          onChange={(ev) => patch({ op: ev.target.value as Cell["op"] })}
        >
          {ops[p.form].map((op) => (
            <option key={op}>{op}</option>
          ))}
        </select>
      )}
      {p.form === "approx" && "≈"}
      <input
        aria-label={field}
        value={c.text}
        onChange={(ev) => patch({ text: ev.target.value })}
      />
      {numeric(p) && choices("unit")}
      {p.translatable && (
        <input
          aria-label={title + " EN"}
          placeholder="EN"
          value={c.en ?? ""}
          onChange={(ev) => patch({ en: ev.target.value })}
        />
      )}
      {p.form === "range" && (
        <>
          <label>
            <input
              type="checkbox"
              checked={!!c.openLow}
              onChange={(ev) => patch({ openLow: ev.target.checked })}
            />
            {t("Min. exclu", "Open min.")}
          </label>
          <input
            aria-label={title + " max"}
            value={c.end ?? ""}
            onChange={(ev) => patch({ end: ev.target.value })}
          />
          {choices("endUnit")}
          <label>
            <input
              type="checkbox"
              checked={!!c.openHigh}
              onChange={(ev) => patch({ openHigh: ev.target.checked })}
            />
            {t("Max. exclu", "Open max.")}
          </label>
        </>
      )}
      {p.form === "tolerance" && (
        <>
          <label>
            {c.plus === undefined ? "±" : "−"}
            <input
              value={c.minus ?? ""}
              onChange={(ev) => patch({ minus: ev.target.value })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={c.plus !== undefined}
              onChange={(ev) =>
                patch({ plus: ev.target.checked ? "" : undefined })
              }
            />
            {t("Asymétrique", "Asymmetric")}
          </label>
          {c.plus !== undefined && (
            <label>
              +
              <input
                value={c.plus}
                onChange={(ev) => patch({ plus: ev.target.value })}
              />
            </label>
          )}
          <label>
            <input
              type="checkbox"
              checked={!!c.relative}
              onChange={(ev) => patch({ relative: ev.target.checked })}
            />
            %
          </label>
        </>
      )}
    </>
  );
}

export function Technical(ctx: Props) {
  const {
      catalog: c,
      rows,
      editing,
      t,
      answers,
      save,
      fold,
      setFold,
      focus,
    } = ctx,
    dir = c.directory,
    en = c.locale === "en";
  const [query, search] = useState(""),
    [filter, select] = useState("");
  const label = (p: Definition) => (en && p.en) || p.name;
  const normalize = (s: string) =>
    s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const groups = new Map<string, Effective[]>();
  for (const r of rows) {
    if (r.property.id === fieldIds.net_kg || (!editing && !r.count && !filter))
      continue;
    const exception = r.state !== "active";
    if (
      (filter === "exceptions" && !exception) ||
      (filter === "missing" &&
        !r.issues.length &&
        !(
          r.values.requirement === "expected" &&
          !r.count &&
          r.state === "active"
        )) ||
      !normalize(
        [
          label(r.property),
          r.property.name,
          r.property.code,
          r.property.aliases,
          r.property.aliasesEn,
        ].join(" "),
      ).includes(normalize(query))
    )
      continue;
    const group = exception ? "exceptions" : r.values.group;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push(r);
  }
  function all(open: boolean) {
    setFold(Object.fromEntries([...groups.keys()].map((k) => [k, open])));
  }
  function property(r: Effective) {
    const p = r.property,
      name = label(p),
      id = p.id,
      imp = id === fieldIds.impedance;
    const items = answers.filter((a) => a.property === id);
    const full = r.values.maximum !== null && items.length >= r.values.maximum;
    const editable =
      editing && r.state === "active" && r.values.requirement !== "na";
    function replace(list: Answer[]) {
      save(
        [...answers.filter((a) => a.property !== id), ...list].sort((a, b) =>
          a.property.localeCompare(b.property),
        ),
      );
    }
    function move(i: number, j: number) {
      const copy = [...items];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      replace(copy);
    }
    const trace = ctx.traces[id];
    const blank = !trace && !items.length && !p.multiple && editable && !imp;
    const shown = blank ? [makeRow(p, dir)] : items;
    return (
      <div key={id} id={"tech-" + id} className="answer-property">
        <div className="tech-tools">
          <button
            className="star"
            disabled={!editable}
            aria-pressed={r.values.kpi}
            aria-label={"KPI · " + name}
            onClick={() => ctx.setRule(r, { kpi: !r.values.kpi })}
          >
            {r.values.kpi ? "★" : "☆"}
          </button>
          <b>{name}</b>
          <small>
            {
              {
                required: t("Obligatoire", "Required"),
                expected: t("Attendu", "Expected"),
                optional: t("Facultatif", "Optional"),
                na: t("Sans objet", "Not applicable"),
              }[r.values.requirement]
            }
          </small>
          {imp &&
            (editable && !ctx.impedance.meta?.locked ? (
              <Impedance
                units={dir.units}
                e={ctx.impedance}
                t={t}
                field={name}
                change={(part) => ctx.change({ ...ctx.impedance, ...part })}
              />
            ) : (
              <b>{ctx.display}</b>
            ))}
          {editable && p.multiple && (
            <button
              disabled={full}
              onClick={() => replace([...items, makeRow(p, dir)])}
            >
              + {name}
            </button>
          )}
        </div>
        {r.issues.length > 0 && (
          <small role="alert">
            {t("À contrôler", "Check")} ·{" "}
            {r.issues.map((i) => technicalMessages(t)[i] ?? i).join(", ")}
          </small>
        )}
        {trace && (
          <div>
            {t("Calcul", "Calculation")} v{trace.formula.version} ·{" "}
            {trace.automatic
              ? renderRow(dir, trace.automatic, en, r.values.unit)
              : t("Indisponible", "Unavailable") +
                " · " +
                (trace.error === "division"
                  ? t("division par zéro", "division by zero")
                  : trace.error === "inactive"
                    ? t("entrée hors nomenclature", "inactive input")
                    : trace.error === "missing"
                      ? t("valeur manquante", "missing value")
                      : trace.error === "incomplete"
                        ? t("ligne incomplète", "incomplete row")
                        : t("mesure invalide", "invalid measurement"))}
            {!editing && items[0]?.meta?.overrideReason && (
              <span>
                {" "}
                · {t("Dérogation", "Override")} · {items[0].meta.overrideReason}
              </span>
            )}
            {editing &&
              trace.formula.allowOverride &&
              (!items.length || trace.review) &&
              !items[0]?.meta?.locked &&
              !items[0]?.cells.some((c) => c.meta?.locked) && (
                <button
                  onClick={() => {
                    const row = items[0] ?? makeRow(p, dir);
                    replace([
                      {
                        ...row,
                        meta: {
                          ...row.meta,
                          overrideReason: "",
                          baseline: trace.baseline,
                        },
                      },
                    ]);
                  }}
                >
                  {items.length
                    ? t("Réexaminer", "Review")
                    : t("Surcharger", "Override")}
                </button>
              )}
            {editable && items.length > 0 && (
              <input
                disabled={
                  items[0].meta?.locked ||
                  items[0].cells.some((c) => c.meta?.locked)
                }
                aria-label={t("Motif de surcharge", "Override reason")}
                value={items[0].meta?.overrideReason ?? ""}
                onChange={(ev) =>
                  replace([
                    {
                      ...items[0],
                      meta: {
                        ...items[0].meta,
                        overrideReason: ev.target.value,
                      },
                    },
                  ])
                }
              />
            )}
          </div>
        )}
        {imp && (
          <Provenance
            catalog={c}
            editing={editable}
            name={name}
            meta={ctx.impedance.meta}
            set={(meta) => ctx.change({ ...ctx.impedance, meta })}
          />
        )}
        {shown.map((row, i) => {
          const change = (next: Answer) =>
            replace(shown.map((v, j) => (j === i ? next : v)));
          return (
            <div className="answer-row" key={p.multiple ? row.id : p.id}>
              {row.cells.map((cell) => {
                const child = definition(dir, cell.property),
                  role = p.policy.roles.find((v) => v.id === cell.role);
                const title = role ? (en && role.en) || role.name : name;
                const patch = (part: Partial<Cell>) =>
                  change({
                    ...row,
                    cells: row.cells.map((v) =>
                      v.id === cell.id ? { ...v, ...part } : v,
                    ),
                  });
                return (
                  <div key={cell.role} className="tech-tools">
                    {role && (
                      <small>
                        {title}
                        {role.required ? " *" : ""}
                      </small>
                    )}
                    {role?.expression ? (
                      <b>
                        ƒ{" "}
                        {ctx.traces[cell.id]?.automatic
                          ? renderRow(dir, ctx.traces[cell.id].automatic!, en)
                          : t("Indisponible", "Unavailable")}
                      </b>
                    ) : editable && !cell.meta?.locked && !row.meta?.locked ? (
                      <Value
                        cell={cell}
                        p={child}
                        title={title}
                        patch={(v) =>
                          patch({
                            ...v,
                            ...(cell.meta?.verification === "verified"
                              ? {
                                  meta: {
                                    ...cell.meta,
                                    verification: "review",
                                  },
                                }
                              : {}),
                          })
                        }
                        ctx={ctx}
                      />
                    ) : (
                      <b>
                        {renderRow(
                          dir,
                          { ...row, cells: [cell] },
                          en,
                          r.values.unit,
                        )}
                      </b>
                    )}
                    {!blank && (
                      <Provenance
                        catalog={c}
                        editing={editable && !row.meta?.locked}
                        name={title}
                        meta={cell.meta}
                        set={(meta) => patch({ meta })}
                      />
                    )}
                  </div>
                );
              })}
              {p.kind === "compound" && !blank && (
                <Provenance
                  catalog={c}
                  editing={editable}
                  name={name}
                  meta={row.meta}
                  set={(meta) => change({ ...row, meta })}
                />
              )}
              {editable && !blank && (
                <div className="tech-tools">
                  {p.multiple && (
                    <>
                      <button disabled={!i} onClick={() => move(i, i - 1)}>
                        ↑
                      </button>
                      <button
                        disabled={i === items.length - 1}
                        onClick={() => move(i, i + 1)}
                      >
                        ↓
                      </button>
                      <button
                        disabled={full}
                        onClick={() => replace([...items, copyRow(row)])}
                      >
                        {t("Dupliquer la ligne", "Duplicate row")}
                      </button>
                    </>
                  )}
                  <button
                    disabled={
                      row.meta?.locked || row.cells.some((c) => c.meta?.locked)
                    }
                    onClick={() => replace(items.filter((v) => v !== row))}
                  >
                    {trace
                      ? t("Revenir au calcul", "Use automatic result")
                      : t("Retirer", "Remove")}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }
  const totals = (list: Effective[]) => {
    const { complete, total } = stats(list);
    return (
      <small>
        {total
          ? Math.round((100 * complete) / total) + " %"
          : t("Non applicable", "Not applicable")}{" "}
        · {t("Obligatoires", "Required")} {completion(list, "required")} ·{" "}
        {t("Attendus", "Expected")} {completion(list, "expected")}
      </small>
    );
  };
  return (
    <div className="tech">
      {editing && (
        <Excerpt
          {...ctx.assist}
          catalog={c}
          impedance={ctx.impedance}
          change={ctx.change}
          addProperty={ctx.addProperty}
          rows={rows}
          answers={answers}
          save={save}
          en={en}
        />
      )}
      <button
        onClick={() => {
          search("");
          select(filter === "missing" ? "" : "missing");
        }}
      >
        {totals(rows)}
      </button>
      <div className="tech-tools">
        <input
          type="search"
          aria-label={t("Rechercher une propriété", "Search properties")}
          placeholder={t("Rechercher une propriété", "Search properties")}
          value={query}
          onChange={(ev) => search(ev.target.value)}
        />
        <select
          aria-label={t("Filtre technique", "Technical filter")}
          value={filter}
          onChange={(ev) => select(ev.target.value)}
        >
          <option value="">{t("Toutes", "All")}</option>
          <option value="exceptions">Exceptions</option>
          <option value="missing">{t("À compléter", "Incomplete")}</option>
        </select>
        <button onClick={() => all(true)}>
          {t("Tout déplier", "Expand all")}
        </button>
        <button onClick={() => all(false)}>
          {t("Tout replier", "Collapse all")}
        </button>
      </div>
      {[...groups].map(([id, list]) => {
        const g = dir.dictionary.find((v) => v.id === id);
        const open =
          !!query ||
          !!filter ||
          (fold[id] ??
            list.some(
              (r) => r.count || r.issues.length || r.property.id === focus,
            ));
        return (
          <div className="tech-group" key={id}>
            <button
              className="tech-title"
              aria-expanded={open}
              onClick={() => setFold({ ...fold, [id]: !open })}
            >
              {open ? "⌄" : "›"}{" "}
              {g
                ? label(g)
                : id === "exceptions"
                  ? "Exceptions"
                  : t("Caractéristiques", "Specifications")}{" "}
              {totals(rows.filter((r) => r.values.group === id))}
            </button>
            {open && list.map(property)}
          </div>
        );
      })}
    </div>
  );
}
function Impedance({
  units,
  e,
  t,
  field,
  change,
}: {
  units: Unit[];
  e: Entry;
  t: Translate;
  field: string;
  change: (part: Partial<Entry>) => void;
}) {
  const ref = units.find((u) => u.code === "ohm" && u.standard)!;
  const list = units.filter((u) => u.quantity === ref.quantity);
  const source = list.find((u) => u.id === e.input?.unitId) ?? ref;
  const [selected, select] = useState(source.id);
  const target = list.find((u) => u.id === selected) ?? ref;
  const text = e.input?.text ?? e.value;
  let displayed = text,
    invalid = false;
  if (text) {
    try {
      const converted = convert(text, source, target);
      if (target !== source)
        displayed = formatNumber(
          converted,
          t("fr", "en") === "fr" ? "fr" : "en",
          12,
        );
    } catch {
      invalid = true;
    }
  }
  function enter(raw: string) {
    let value = "";
    if (raw.trim()) {
      try {
        value = String(referenceNumber(raw, target));
      } catch {
        value = "NaN";
      }
    }
    change({
      value,
      input: value ? { text: raw, unitId: target.id } : undefined,
      ...(e.meta?.verification === "verified"
        ? { meta: { ...e.meta, verification: "review" } }
        : {}),
    });
  }
  return (
    <div className="impedance-input">
      <input
        aria-label={field + " (" + target.symbol + ")"}
        value={displayed}
        onChange={(ev) => enter(ev.target.value)}
      />
      <select
        disabled={invalid}
        aria-label={t("Unité d’impédance", "Impedance unit")}
        value={target.id}
        onChange={(ev) => select(ev.target.value)}
      >
        {list.map((u) => (
          <option key={u.id} value={u.id}>
            {u.symbol}
          </option>
        ))}
      </select>
      {target !== source && text && (
        <button type="button" onClick={() => enter(text)}>
          {t("Corriger l’unité", "Correct unit")} · {text} {target.symbol}
        </button>
      )}
    </div>
  );
}
