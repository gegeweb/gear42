import React, { useState } from "react";
import type { Snapshot } from "../desktop/service";
import { branch, ordered, pathLabel } from "../desktop/directory";
import {
  resolveRules,
  settings,
  type Rule,
  type Effective,
  type Setting,
  type Settings,
} from "../desktop/nomenclature";
import type { Definition } from "../desktop/dictionary";
import "./nomenclature.css";

function labels(c: Snapshot) {
  const en = c.locale === "en",
    t = (fr: string, english: string) => (en ? english : fr);
  const label = (d: Definition) => (en && d.en) || d.name;
  const family = (id: string) => pathLabel(c.directory.family, id, en);
  const requirement = {
    required: t("Obligatoire", "Required"),
    expected: t("Attendu", "Expected"),
    optional: t("Facultatif", "Optional"),
    na: t("Sans objet", "Not applicable"),
  };
  const title = {
    group: t("Groupe", "Group"),
    position: t("Ordre", "Position"),
    requirement: t("Exigence", "Requirement"),
    unit: t("Unité d’affichage", "Display unit"),
    minimum: "Minimum",
    maximum: "Maximum",
    kpi: "KPI",
  };
  const status = {
    active: t("Applicable", "Applicable"),
    excluded: t("Exclue", "Excluded"),
    outside: t("Hors nomenclature", "Unlisted"),
    archived: t("Archivée", "Archived"),
  };
  const warnings = technicalMessages(t);
  function summary(r?: Effective) {
    if (!r) return status.outside;
    const req = r.values.requirement;
    return [
      status[r.state],
      r.state === "active" &&
        (r.familyRequirement !== req
          ? requirement[r.familyRequirement] + " → "
          : "") + requirement[req],
      r.count > 0 && t("Valeurs", "Values") + " · " + r.count,
      r.suspended && t("Réglages locaux suspendus", "Local settings suspended"),
      r.suspendedLimit &&
        title[r.suspendedLimit] +
          t(
            " suspendu · limites incompatibles",
            " suspended · incompatible limits",
          ),
      r.weakened && t("Obligation réduite", "Relaxed requirement"),
      ...r.issues.map((i) => warnings[i]),
    ]
      .filter(Boolean)
      .join(" · ");
  }
  function value(r: Effective, k: Setting) {
    const v = r.values[k];
    if (k === "group") {
      const g = c.directory.dictionary.find((g) => g.id === v);
      return g ? label(g) : "—";
    }
    if (k === "unit")
      return c.directory.units.find((u) => u.id === v)?.symbol ?? "—";
    if (k === "requirement") return requirement[r.values.requirement];
    if (typeof v === "boolean") return v ? t("Oui", "Yes") : t("Non", "No");
    return v === null ? t("Sans limite", "Unlimited") : String(v);
  }
  return { en, t, label, family, requirement, title, summary, value };
}

function Origins({ c, row }: { c: Snapshot; row: Effective }) {
  const { t, title, value, family } = labels(c);
  return (
    <div className="rule-origins">
      {settings
        .filter(
          (k) =>
            !(["minimum", "maximum"].includes(k) && !row.property.multiple) &&
            !(k === "unit" && !row.property.quantity),
        )
        .map((k) => {
          const scope = row.origins[k];
          return (
            <div key={k}>
              {title[k]} · <b>{value(row, k)}</b>{" "}
              <small>
                {!scope
                  ? t("Catalogue", "Catalog")
                  : family(scope) || t("Article", "Item")}
              </small>
            </div>
          );
        })}
    </div>
  );
}

type Change = (r: Rule | null) => void;
function Editor({
  c,
  p,
  rule,
  change,
  article,
}: {
  c: Snapshot;
  p: Definition;
  rule?: Rule;
  change: Change;
  article?: string;
}) {
  const { t, label, title, requirement } = labels(c),
    inherit = t("Hériter", "Inherit");
  const s = rule?.settings ?? {};
  function patch(key: Setting, v: Settings[Setting] | undefined) {
    if (!rule) return;
    const settings = { ...s };
    if (v === undefined) delete settings[key];
    else Object.assign(settings, { [key]: v });
    change({ ...rule, settings });
  }
  function number(k: "minimum" | "maximum" | "position") {
    return (
      <label>
        {title[k]}
        <input
          type="number"
          min="0"
          placeholder={s[k] === null ? t("Sans limite", "Unlimited") : inherit}
          value={s[k] ?? ""}
          onChange={(ev) =>
            patch(k, ev.target.value === "" ? undefined : +ev.target.value)
          }
        />
      </label>
    );
  }
  return (
    <div className="rule-editor">
      <label>
        {t("Affectation", "Assignment")}
        <select
          value={rule?.mode ?? ""}
          onChange={(ev) => {
            const mode = ev.target.value as Rule["mode"];
            change(
              mode
                ? {
                    property: p.id,
                    mode,
                    settings: mode === "exclude" ? {} : s,
                    ...(mode === "add" && article
                      ? { reinstate: article }
                      : {}),
                  }
                : null,
            );
          }}
        >
          <option value="">{inherit}</option>
          <option value="add">
            {t("Ajouter ou réintégrer", "Add or reinstate")}
          </option>
          <option value="override">{t("Surcharger", "Override")}</option>
          <option value="exclude">{t("Exclure", "Exclude")}</option>
        </select>
      </label>
      {rule && rule.mode !== "exclude" && (
        <>
          <label>
            {title.requirement}
            <select
              value={s.requirement ?? ""}
              onChange={(ev) =>
                patch("requirement", ev.target.value || undefined)
              }
            >
              <option value="">{inherit}</option>
              {Object.entries(requirement).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            {title.group}
            <select
              value={s.group ?? ""}
              onChange={(ev) => patch("group", ev.target.value || undefined)}
            >
              <option value="">{inherit}</option>
              {c.directory.dictionary
                .filter((d) => d.category === "group")
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {label(d)}
                  </option>
                ))}
            </select>
          </label>
          {number("position")}
          {p.quantity && (
            <label>
              {title.unit}
              <select
                value={s.unit ?? ""}
                onChange={(ev) => patch("unit", ev.target.value || undefined)}
              >
                <option value="">{inherit}</option>
                {c.directory.units
                  .filter((u) => u.quantity === p.quantity)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.symbol}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <label>
            KPI
            <select
              value={s.kpi === undefined ? "" : String(s.kpi)}
              onChange={(ev) =>
                patch(
                  "kpi",
                  ev.target.value === ""
                    ? undefined
                    : ev.target.value === "true",
                )
              }
            >
              <option value="">{inherit}</option>
              <option value="true">{t("Oui", "Yes")}</option>
              <option value="false">{t("Non", "No")}</option>
            </select>
          </label>
          {p.multiple && (
            <>
              {number("minimum")}
              {number("maximum")}
              <button
                onClick={() =>
                  patch("maximum", s.maximum === null ? undefined : null)
                }
              >
                {s.maximum === null
                  ? inherit
                  : t("Retirer la limite", "Remove limit")}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}

export function FamilyRules({
  c,
  saved,
}: {
  c: Snapshot;
  saved: (c: Snapshot) => void;
}) {
  const { en, t, label, family, summary } = labels(c);
  const families = ordered(c.directory.family, en),
    props = c.directory.dictionary.filter(
      (r) => r.category === "property" && !r.archived,
    );
  const [scope, setScope] = useState(families[0]?.id ?? ""),
    [id, select] = useState(props[0]?.id ?? "");
  const [change, set] = useState<Rule | null | undefined>(),
    [message, notify] = useState(""),
    [busy, wait] = useState(false);
  const property = props.find((p) => p.id === id);
  const old = c.directory.rules.find(
    (r) => r.property === id && r.family === scope && !r.article,
  );
  const rule = change === undefined ? old : (change ?? undefined);
  if (!scope || !property)
    return (
      <p>
        {t(
          "Choisir une famille et une propriété.",
          "Choose a family and a property.",
        )}
      </p>
    );
  const rules = c.directory.rules.filter(
    (r) => !(r.family === scope && r.property === id),
  );
  if (rule) rules.push({ ...rule, family: scope, article: "" });
  const row = resolveRules(
    { ...c.directory, rules },
    { id: "preview", impedance: null, net_kg: null },
    scope,
  ).find((r) => r.property.id === id);
  const ids = branch(c.directory.family, scope);
  const items = c.articles
    .filter((a) => ids.has(a.family_id))
    .map((a) => a.code)
    .join(", ");
  function reset() {
    set(undefined);
    notify("");
  }
  async function submit() {
    if (
      !confirm(
        [
          t("Appliquer à cette branche ?", "Apply to this branch?"),
          family(scope),
          label(property!),
          items,
        ].join("\n"),
      )
    )
      return;
    wait(true);
    try {
      saved(
        await window.gear.manage({
          catalog: c.id,
          section: "rule",
          token: c.token,
          family: scope,
          property: id,
          rule: rule ?? null,
          confirmed: true,
        }),
      );
      set(undefined);
      notify(t("Enregistré", "Saved"));
    } catch {
      notify(
        t(
          "Règle refusée. Vérifiez les limites et les modifications récentes.",
          "Rule rejected. Check limits and recent changes.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="registry-body nomenclature">
      <div className="registry-list">
        <label>
          {t("Famille cible", "Target family")}
          <select
            value={scope}
            disabled={busy}
            onChange={(ev) => {
              setScope(ev.target.value);
              reset();
            }}
          >
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {family(f.id)}
              </option>
            ))}
          </select>
        </label>
        {props.map((p) => (
          <button
            key={p.id}
            disabled={busy}
            aria-pressed={id === p.id}
            onClick={() => {
              select(p.id);
              reset();
            }}
          >
            {label(p)}
          </button>
        ))}
      </div>
      <fieldset disabled={busy}>
        <b>{label(property)}</b>
        <Editor
          c={c}
          p={property}
          rule={rule}
          change={(r) => {
            set(r);
            notify("");
          }}
        />
        {row && <Origins c={c} row={row} />}
        <small>
          {row?.state !== "active" && summary(row)}{" "}
          {t("Branche principale", "Primary branch")} · {items || "—"}
        </small>
        <button disabled={change === undefined} onClick={submit}>
          {t("Appliquer la règle", "Apply rule")}
        </button>
        <small role="status">{message}</small>
      </fieldset>
    </div>
  );
}

export function Preview({
  c,
  before,
  after,
  open,
  apply,
  oldFamily,
  secondary,
  keep,
}: {
  c: Snapshot;
  before: Effective[];
  after: Effective[];
  open: (id: string) => void;
  apply: (id: string, r: Rule | null) => void;
  oldFamily: string;
  secondary: string[];
  keep: (on: boolean) => void;
}) {
  const { t, label, family, summary, title, value } = labels(c);
  const ids = new Set([...before, ...after].map((r) => r.property.id));
  return (
    <div className="nomenclature rule-preview">
      <b>{t("Aperçu du reclassement", "Reclassification preview")}</b>
      <label className="keep-family">
        <input
          type="checkbox"
          checked={secondary.includes(oldFamily)}
          onChange={(ev) => keep(ev.target.checked)}
        />
        {t("Conserver comme secondaire", "Keep as secondary")} ·{" "}
        {family(oldFamily)}
      </label>
      {[...ids].map((id) => {
        const a = before.find((r) => r.property.id === id),
          b = after.find((r) => r.property.id === id);
        const p = (a ?? b)!.property;
        return (
          <div key={id}>
            <button onClick={() => open(id)}>{label(p)} ↗</button> {summary(a)}{" "}
            → {summary(b)}
            {a &&
              b &&
              settings
                .filter((k) => a.values[k] !== b.values[k])
                .map((k) => (
                  <small key={k}>
                    {" "}
                    · {title[k]} {value(a, k)} → {value(b, k)}
                  </small>
                ))}
            {b?.suspended && !b.needsDecision && (
              <small>
                {" "}
                ·{" "}
                {t(
                  "Aucune règle familiale applicable",
                  "No applicable family rule",
                )}
              </small>
            )}
            {b?.needsDecision && (
              <button onClick={() => open(id)}>
                {t("Examiner l’exclusion", "Review exclusion")}
              </button>
            )}
            {b?.weakened && b.local && (
              <button
                onClick={() => {
                  const settings = { ...b.local!.settings };
                  delete settings.requirement;
                  apply(id, { ...b.local!, settings });
                }}
              >
                {t("Reprendre l’exigence familiale", "Use family requirement")}
              </button>
            )}
            {a?.state !== "active" &&
              b?.state === "active" &&
              !!b.count &&
              !b.issues.length && (
                <small>
                  {" "}
                  ·{" "}
                  {t("Réactivation à l’enregistrement", "Reactivation on save")}
                </small>
              )}
          </div>
        );
      })}
    </div>
  );
}

export function ArticleRules({
  c,
  rows,
  editing,
  focus,
  family,
  apply,
}: {
  c: Snapshot;
  rows: Effective[];
  editing: boolean;
  focus: string;
  family: string;
  apply: (id: string, r: Rule | null) => void;
}) {
  const { t, label, summary } = labels(c);
  const [exceptions, filter] = useState(false);
  const [id, select] = useState(focus);
  const props = c.directory.dictionary.filter(
    (p) =>
      p.category === "property" &&
      (!p.archived || rows.some((r) => r.property.id === p.id)),
  );
  const visible = rows.filter(
    (r) =>
      !exceptions ||
      r.state !== "active" ||
      r.issues.length ||
      r.suspended ||
      r.suspendedLimit,
  );
  const p = props.find((v) => v.id === id),
    r = rows.find((v) => v.property.id === id);
  return (
    <details
      className="nomenclature rule-preview"
      open={!!focus || exceptions || undefined}
    >
      <summary>
        {t("Nomenclature", "Property rules")} · {rows.length}
      </summary>
      <button aria-pressed={exceptions} onClick={() => filter(!exceptions)}>
        {t("Exceptions uniquement", "Exceptions only")}
      </button>
      {visible.map((row) => (
        <div key={row.property.id}>
          <button
            aria-pressed={id === row.property.id}
            onClick={() => select(row.property.id)}
          >
            {label(row.property)}
          </button>{" "}
          {summary(row)}
        </div>
      ))}
      <label>
        {t("Propriété technique", "Technical property")}
        <select value={id} onChange={(ev) => select(ev.target.value)}>
          <option value="">—</option>
          {props.map((p) => (
            <option key={p.id} value={p.id}>
              {label(p)}
            </option>
          ))}
        </select>
      </label>
      {r && <Origins c={c} row={r} />}
      {editing && r?.state === "outside" && (
        <button
          onClick={() =>
            apply(id, {
              property: id,
              mode: "add",
              settings: r.local?.settings ?? {},
            })
          }
        >
          {t("Ajouter à cet article", "Add to this item")}
        </button>
      )}
      {editing && p && !p.archived && (
        <>
          {r?.needsDecision && (
            <button
              onClick={() => apply(id, { ...r.local!, reinstate: family })}
            >
              {t("Réintégrer dans cette famille", "Reinstate in this family")}
            </button>
          )}
          <Editor
            c={c}
            p={p}
            article={r?.state === "excluded" ? family : undefined}
            rule={r?.local}
            change={(rule) => apply(id, rule)}
          />
        </>
      )}
    </details>
  );
}

export function technicalMessages(
  t: (fr: string, en: string) => string,
): Record<string, string> {
  return {
    invalid: t("Saisie invalide", "Invalid input"),
    duplicate: t("Doublon interdit", "Duplicate"),
    archived: t("Définition archivée", "Archived definition"),
    override: t("Surcharge à confirmer", "Confirm override"),
    review: t("À vérifier", "Review required"),
    conflict: t("Conflit", "Conflict"),
    proof: t("Justificatif absent", "Evidence missing"),
    missing: t("Valeur obligatoire absente", "Missing required value"),
    minimum: t("Minimum non atteint", "Below minimum"),
    maximum: t("Occurrences excédentaires", "Too many occurrences"),
    limits: t("Limites incompatibles", "Conflicting limits"),
    option: t("Option interdite", "Unavailable option"),
    incomplete: t("Cellule incomplète", "Incomplete cell"),
  };
}
