import { Expression, Variants, input as expressionInput } from "./Expression";
import {
  assess,
  checkGraph,
  operations,
  binary,
  type Formula,
} from "../desktop/calculations";
import { NumericSettings, Units } from "./Measures";
import React, { useState } from "react";
import type { Snapshot } from "../desktop/service";
import {
  categories,
  emptyDefinition,
  impact,
  kinds,
  reserved,
  type Category,
  type Definition,
} from "../desktop/dictionary";
import { pathLabel } from "../desktop/directory";

export function Dictionary({
  catalog: c,
  saved,
  sheet = false,
}: {
  catalog: Snapshot;
  saved: (c: Snapshot) => void;
  sheet?: boolean;
}) {
  const en = c.locale === "en",
    t = (fr: string, english: string) => (en ? english : fr);
  const [units, showUnits] = useState(false);
  const all = c.directory.dictionary;
  const label = (r: Definition) => (en && r.en) || r.name;
  const lists = all
    .filter(
      (r) => r.category === "list" && (!sheet || (!r.archived && r.extensible)),
    )
    .sort((a, b) => a.position - b.position);
  function fresh(category: Category, list = lists[0]?.id ?? "") {
    return {
      ...emptyDefinition(category),
      list: category === "option" ? list : "",
    };
  }
  const [e, set] = useState(() => fresh(sheet ? "option" : "property"));
  const [query, search] = useState(""),
    [message, notify] = useState(""),
    [busy, wait] = useState(false),
    [token, track] = useState(c.token);
  const cat = e.category,
    property = cat === "property",
    option = cat === "option",
    group = cat === "group";
  const locked = reserved(e.id),
    numeric = e.kind === "integer" || e.kind === "decimal";
  const names = {
    property: t("Propriétés", "Properties"),
    group: t("Groupes", "Groups"),
    list: t("Listes", "Lists"),
    option: t("Options", "Options"),
  };
  const types = {
    text: t("Texte", "Text"),
    integer: t("Entier", "Integer"),
    decimal: t("Décimal", "Decimal"),
    boolean: t("Booléen", "Boolean"),
    choice: t("Choix", "Choice"),
    compound: t("Composée", "Compound"),
  };
  const rows = all
    .filter((r) => r.category === cat && (!option || r.list === e.list))
    .sort((a, b) => a.position - b.position);
  const normalize = (s: string) =>
    s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
  const matches = rows.filter((r) =>
    [r.name, r.en, r.code, r.aliases, r.aliasesEn].some((v) =>
      normalize(v).includes(normalize(query)),
    ),
  );
  const related = e.id ? impact(all.find((r) => r.id === e.id) ?? e, c) : null;
  const usage = related
    ? [
        ...related.properties.map(label),
        ...related.articles.map((a) => a.code),
      ].join(", ")
    : "";
  function load(row: Definition) {
    set(row);
    track(c.token);
    notify("");
  }
  function patch(v: Partial<Definition>) {
    set({ ...e, ...v });
    notify("");
  }
  const input = (
    key: "name" | "en" | "code" | "aliases" | "aliasesEn",
    title: string,
  ) => (
    <label>
      {title}
      <input
        value={e[key]}
        onChange={(ev) => patch({ [key]: ev.target.value })}
      />
    </label>
  );
  const flag = (
    key: "archived" | "multiple" | "translatable" | "extensible",
    title: string,
  ) => (
    <label className="dict-check">
      <input
        type="checkbox"
        checked={e[key]}
        onChange={(ev) => patch({ [key]: ev.target.checked })}
      />
      {title}
    </label>
  );
  function options(items: Definition[]) {
    return items.map((r) => (
      <option key={r.id} value={r.id}>
        {label(r)}
      </option>
    ));
  }
  function restrict(
    key: "excludedProperties" | "excludedFamilies",
    id: string,
    title: string,
  ) {
    const checked = e[key].includes(id);
    return (
      <label className="dict-check" key={id}>
        <input
          type="checkbox"
          checked={checked}
          onChange={() =>
            patch({
              [key]: checked ? e[key].filter((x) => x !== id) : [...e[key], id],
            })
          }
        />
        {title}
      </label>
    );
  }
  const duplicate = rows.find(
    (r) =>
      r.id !== e.id &&
      (normalize(r.name) === normalize(e.name) ||
        (!!e.code.trim() && normalize(r.code) === normalize(e.code))),
  );
  async function submit() {
    const effects: string[] = [];
    if (
      property &&
      (e.policy.formula ||
        e.policy.roles.some((r) => r.expression) ||
        all.find((p) => p.id === e.id)?.policy.formula)
    ) {
      const id = e.id || "preview";
      const dir = {
        ...c.directory,
        dictionary: [...all.filter((p) => p.id !== id), { ...e, id }],
      };
      try {
        checkGraph(dir);
        if (e.id)
          for (const a of c.articles) {
            const calc = (directory: typeof dir) =>
              assess(directory, a, a.identification!.family, a.answers ?? [])
                .traces;
            const before = calc(c.directory),
              after = calc(dir);
            for (const key of new Set([
              ...Object.keys(before),
              ...Object.keys(after),
            ])) {
              const x = before[key],
                y = after[key];
              if (x?.baseline === y?.baseline) continue;
              const name =
                all.find(
                  (p) => p.id === (y?.automatic?.cells[0].property ?? key),
                )?.name ?? e.name;
              const manual = a.answers?.some((r) => r.property === key);
              effects.push(
                a.code +
                  " · " +
                  name +
                  " · " +
                  (x?.automatic?.cells[0].text ?? "—") +
                  " → " +
                  (y?.automatic?.cells[0].text ?? "—") +
                  (manual
                    ? t(" · surcharge à confirmer", " · review override")
                    : ""),
              );
            }
          }
      } catch (error) {
        notify(
          error instanceof Error && error.message.startsWith("Circular")
            ? error.message.replace("Circular formula", t("Cycle", "Cycle"))
            : t(
                "Expression incompatible. Vérifiez le type, les unités et les entrées.",
                "Incompatible expression. Check type, units and inputs.",
              ),
        );
        return;
      }
    }
    if (
      (sheet || e.id) &&
      !confirm(
        [
          sheet
            ? t(
                "Ajouter cette option à tout le catalogue, même si la fiche est annulée ?",
                "Add this option to the catalog even if item edits are cancelled?",
              )
            : e.merged
              ? t(
                  "Fusionner définitivement ces options ?",
                  "Merge these options permanently?",
                )
              : t(
                  "Confirmer cette modification commune ?",
                  "Confirm this shared change?",
                ),
          e.name,
          usage,
          ...effects,
        ].join("\n"),
      )
    )
      return;
    wait(true);
    try {
      const next = await window.gear.manage({
        catalog: c.id,
        section: "dictionary",
        entry: e,
        confirmed: true,
        token,
        fromSheet: sheet,
      });
      saved(next);
      const item = next.directory.dictionary.find(
        (r) =>
          r.category === cat &&
          (e.id ? r.id === e.id : !all.some((prev) => prev.id === r.id)),
      );
      set(sheet ? fresh("option", e.list) : (item ?? fresh(cat)));
      track(next.token);
      notify(t("Enregistré", "Saved"));
    } catch {
      notify(
        t(
          "Modification refusée. Vérifiez les usages ou rechargez l’entrée.",
          "Change rejected. Check usage or reload this entry.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="dictionary">
      {!sheet && (
        <div className="registry-tabs">
          {categories.map((k) => (
            <button
              key={k}
              disabled={busy}
              aria-pressed={!units && cat === k}
              onClick={() => {
                search("");
                showUnits(false);
                load(fresh(k));
              }}
            >
              {names[k]}
            </button>
          ))}
          <button aria-pressed={units} onClick={() => showUnits(true)}>
            {t("Unités", "Units")}
          </button>
        </div>
      )}
      {units ? (
        <Units catalog={c} saved={saved} />
      ) : (
        <div className="registry-body">
          <div className="registry-list">
            {option && (
              <label>
                {t("Liste", "List")}
                <select
                  disabled={busy}
                  value={e.list}
                  onChange={(ev) => {
                    load(fresh(cat, ev.target.value));
                    search("");
                  }}
                >
                  <option value="">—</option>
                  {options(lists)}
                </select>
              </label>
            )}
            <input
              type="search"
              aria-label={t(
                "Rechercher dans le dictionnaire",
                "Search dictionary",
              )}
              placeholder={t(
                "Libellé, code ou synonyme",
                "Label, code or alias",
              )}
              value={query}
              onChange={(ev) => search(ev.target.value)}
            />
            <button disabled={busy} onClick={() => load(fresh(cat, e.list))}>
              + {t("Nouvelle entrée", "New entry")}
            </button>
            {matches.map((r) => (
              <button
                key={r.id}
                disabled={busy || sheet}
                aria-pressed={r.id === e.id}
                onClick={() => load(r)}
              >
                {label(r)}{" "}
                <small>
                  {r.code}{" "}
                  {r.merged
                    ? "→ " + label(all.find((v) => v.id === r.merged)!)
                    : r.archived
                      ? t("Archivé", "Archived")
                      : ""}
                </small>
              </button>
            ))}
          </div>
          <fieldset disabled={busy || !!all.find((r) => r.id === e.id)?.merged}>
            {input("name", t("Libellé français *", "French label *"))}
            {input("en", t("Libellé anglais", "English label"))}
            {e.en && (
              <label>
                {t("Traduction", "Translation")}
                <select
                  value={e.state}
                  onChange={(ev) =>
                    patch({ state: ev.target.value as Definition["state"] })
                  }
                >
                  <option value="current">{t("À jour", "Current")}</option>
                  <option value="draft">{t("En cours", "In progress")}</option>
                  <option value="outdated">
                    {t("À actualiser", "Outdated")}
                  </option>
                </select>
              </label>
            )}
            {!group && input("code", t("Code court *", "Short code *"))}
            {property ? (
              <>
                <label>
                  {t("Type", "Type")}
                  <select
                    disabled={!!e.id}
                    value={e.kind}
                    onChange={(ev) =>
                      patch({
                        kind: ev.target.value as Definition["kind"],
                        list: "",
                        form: "single",
                        quantity: "",
                        min: "",
                        max: "",
                        digits: 6,
                        delta: false,
                        translatable: false,
                      })
                    }
                  >
                    {kinds.map((k) => (
                      <option key={k} value={k}>
                        {types[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Groupe", "Group")}
                  <select
                    disabled={locked}
                    value={e.group}
                    onChange={(ev) => patch({ group: ev.target.value })}
                  >
                    <option value="">—</option>
                    {options(
                      all
                        .filter((r) => r.category === "group")
                        .sort((a, b) => a.position - b.position),
                    )}
                  </select>
                </label>
                {e.kind === "choice" && (
                  <label>
                    {t("Liste partagée *", "Shared list *")}
                    <select
                      value={e.list}
                      onChange={(ev) => patch({ list: ev.target.value })}
                    >
                      <option value="">—</option>
                      {options(
                        lists.filter((r) => !r.archived || r.id === e.list),
                      )}
                    </select>
                  </label>
                )}
                {!locked && (
                  <>
                    {flag(
                      "multiple",
                      t("Occurrences multiples", "Multiple occurrences"),
                    )}
                    {e.kind === "text" &&
                      flag(
                        "translatable",
                        t("Texte traduisible", "Translatable text"),
                      )}
                    {!e.multiple &&
                      ["decimal", "integer", "boolean"].includes(e.kind) && (
                        <details>
                          <summary>{t("Calcul", "Formula")}</summary>
                          {(() => {
                            const f = e.policy.formula;
                            const edit = (part: Partial<Formula>) =>
                              patch({
                                policy: {
                                  ...e.policy,
                                  formula: {
                                    op: "sum",
                                    left: "",
                                    allowOverride: false,
                                    version: 0,
                                    ...f,
                                    ...part,
                                  },
                                },
                              });
                            const left = all.find((p) => p.id === f?.left);
                            return (
                              <>
                                <select
                                  value={f?.op ?? ""}
                                  onChange={(ev) =>
                                    ev.target.value
                                      ? edit({
                                          op: ev.target.value as Formula["op"],
                                          right: "",
                                          expression: undefined,
                                          variants: undefined,
                                        })
                                      : patch({
                                          policy: {
                                            ...e.policy,
                                            formula: undefined,
                                          },
                                        })
                                  }
                                >
                                  <option value="">
                                    {t("Saisie", "Manual")}
                                  </option>
                                  {operations.map((op, i) => (
                                    <option key={op} value={op}>
                                      {t(
                                        [
                                          "Somme",
                                          "Moyenne",
                                          "Nombre",
                                          "Addition",
                                          "Soustraction",
                                          "Supérieur à",
                                          "Minimum",
                                          "Maximum",
                                          "Occurrence",
                                          "Présence",
                                          "Expression",
                                        ][i],
                                        op,
                                      )}
                                    </option>
                                  ))}
                                </select>
                                {f && (
                                  <>
                                    {f.op === "expression" ? (
                                      <Variants
                                        catalog={c}
                                        entry={e}
                                        edit={edit}
                                      />
                                    ) : (
                                      (["left", "right"] as const).map(
                                        (key) =>
                                          (key === "left" || binary(f.op)) && (
                                            <select
                                              key={key}
                                              value={f[key] ?? ""}
                                              onChange={(ev) =>
                                                edit({
                                                  [key]: ev.target.value,
                                                  ...(key === "left"
                                                    ? { role: "" }
                                                    : {}),
                                                })
                                              }
                                            >
                                              <option value="">—</option>
                                              {all
                                                .filter(
                                                  (p) =>
                                                    p.category === "property" &&
                                                    p.id !== e.id &&
                                                    !p.archived,
                                                )
                                                .map((p) => (
                                                  <option
                                                    key={p.id}
                                                    value={p.id}
                                                  >
                                                    {p.name}
                                                  </option>
                                                ))}
                                            </select>
                                          ),
                                      )
                                    )}
                                    {f.op === "select" && (
                                      <select
                                        value={f.occurrence ?? ""}
                                        onChange={(ev) =>
                                          edit({ occurrence: ev.target.value })
                                        }
                                      >
                                        <option value="">—</option>
                                        {c.articles.flatMap(
                                          (a) =>
                                            a.answers
                                              ?.filter(
                                                (r) => r.property === f.left,
                                              )
                                              .map((r) => (
                                                <option key={r.id} value={r.id}>
                                                  {a.name} · {r.id.slice(0, 8)}
                                                </option>
                                              )) ?? [],
                                        )}
                                      </select>
                                    )}
                                    {f.op !== "expression" &&
                                      left?.kind === "compound" && (
                                        <select
                                          value={f.role ?? ""}
                                          onChange={(ev) =>
                                            edit({ role: ev.target.value })
                                          }
                                        >
                                          <option value="">—</option>
                                          {left.policy.roles.map((r) => (
                                            <option key={r.id} value={r.id}>
                                              {r.name}
                                            </option>
                                          ))}
                                        </select>
                                      )}
                                    <label>
                                      <input
                                        type="checkbox"
                                        checked={f.allowOverride}
                                        onChange={(ev) =>
                                          edit({
                                            allowOverride: ev.target.checked,
                                          })
                                        }
                                      />
                                      {t(
                                        "Autoriser une surcharge motivée",
                                        "Allow justified override",
                                      )}
                                    </label>
                                  </>
                                )}
                              </>
                            );
                          })()}
                        </details>
                      )}
                    {(["proof", "verify"] as const).map((key) => (
                      <label key={key} className="dict-check">
                        <input
                          type="checkbox"
                          checked={!!e.policy[key]}
                          onChange={(ev) =>
                            patch({
                              policy: { ...e.policy, [key]: ev.target.checked },
                            })
                          }
                        />
                        {key === "proof"
                          ? t("Justificatif requis", "Evidence required")
                          : t("Vérification requise", "Verification required")}
                      </label>
                    ))}
                    {e.kind === "compound" && (
                      <details open>
                        <summary>{t("Rôles", "Roles")}</summary>
                        {e.policy.roles.map((role, i) => {
                          function edit(v: Partial<typeof role>) {
                            patch({
                              policy: {
                                ...e.policy,
                                roles: e.policy.roles.map((r) =>
                                  r === role ? { ...r, ...v } : r,
                                ),
                              },
                            });
                          }
                          return (
                            <fieldset key={role.id}>
                              <label>
                                {t("Sous-propriété", "Component")} {i + 1}
                                <select
                                  value={role.property}
                                  onChange={(ev) =>
                                    edit({ property: ev.target.value })
                                  }
                                >
                                  <option value="">—</option>
                                  {options(
                                    all.filter(
                                      (r) =>
                                        r.category === "property" &&
                                        r.kind !== "compound" &&
                                        !r.archived,
                                    ),
                                  )}
                                </select>
                              </label>
                              <label>
                                FR
                                <input
                                  value={role.name}
                                  onChange={(ev) =>
                                    edit({ name: ev.target.value })
                                  }
                                />
                              </label>
                              <label>
                                EN
                                <input
                                  value={role.en}
                                  onChange={(ev) =>
                                    edit({ en: ev.target.value })
                                  }
                                />
                              </label>
                              <label className="dict-check">
                                <input
                                  type="checkbox"
                                  checked={role.required}
                                  onChange={() =>
                                    edit({ required: !role.required })
                                  }
                                />
                                {t("Obligatoire", "Required")}
                              </label>
                              <label className="dict-check">
                                <input
                                  type="checkbox"
                                  checked={role.key}
                                  onChange={() => edit({ key: !role.key })}
                                />
                                {t("Clé d’unicité", "Unique key")}
                              </label>
                              {all.some(
                                (d) =>
                                  d.id === role.property &&
                                  ["integer", "decimal", "boolean"].includes(
                                    d.kind,
                                  ),
                              ) && (
                                <>
                                  <label>
                                    <input
                                      type="checkbox"
                                      checked={!!role.expression}
                                      onChange={(ev) =>
                                        edit({
                                          expression: ev.target.checked
                                            ? expressionInput()
                                            : undefined,
                                        })
                                      }
                                    />
                                    {t("Calcul par ligne", "Row calculation")}
                                  </label>
                                  {role.expression && (
                                    <Expression
                                      catalog={c}
                                      roles={e.policy.roles.slice(0, i)}
                                      value={role.expression}
                                      set={(expression) => edit({ expression })}
                                    />
                                  )}
                                </>
                              )}
                              <button
                                onClick={() =>
                                  patch({
                                    policy: {
                                      ...e.policy,
                                      roles: e.policy.roles.filter(
                                        (r) => r !== role,
                                      ),
                                    },
                                  })
                                }
                              >
                                {t("Retirer", "Remove")}
                              </button>
                            </fieldset>
                          );
                        })}
                        <button
                          onClick={() =>
                            patch({
                              policy: {
                                ...e.policy,
                                roles: [
                                  ...e.policy.roles,
                                  {
                                    id: crypto.randomUUID(),
                                    property: "",
                                    name: "",
                                    en: "",
                                    required: true,
                                    key: false,
                                  },
                                ],
                              },
                            })
                          }
                        >
                          + {t("Rôle", "Role")}
                        </button>
                      </details>
                    )}
                    {e.multiple && (
                      <label>
                        {t("Doublons", "Duplicates")}
                        <select
                          value={e.policy.duplicates}
                          onChange={(ev) =>
                            patch({
                              policy: {
                                ...e.policy,
                                duplicates: ev.target
                                  .value as typeof e.policy.duplicates,
                              },
                            })
                          }
                        >
                          <option value="allow">
                            {t("Autoriser", "Allow")}
                          </option>
                          <option value="warn">{t("Avertir", "Warn")}</option>
                          <option value="block">
                            {t("Bloquer la validation", "Block validation")}
                          </option>
                        </select>
                      </label>
                    )}
                    {numeric && <NumericSettings e={e} patch={patch} c={c} />}
                  </>
                )}
              </>
            ) : (
              <label>
                {t("Ordre", "Order")}
                <input
                  type="number"
                  min={0}
                  value={e.position}
                  onChange={(ev) =>
                    patch({ position: Number(ev.target.value) })
                  }
                />
              </label>
            )}
            {cat === "list" &&
              flag(
                "extensible",
                t(
                  "Autoriser l’ajout depuis la fiche",
                  "Allow additions from item sheets",
                ),
              )}
            {!group && (
              <>
                {input(
                  "aliases",
                  t(
                    "Synonymes FR séparés par des virgules",
                    "French aliases separated by commas",
                  ),
                )}
                {input(
                  "aliasesEn",
                  t(
                    "Synonymes EN séparés par des virgules",
                    "English aliases separated by commas",
                  ),
                )}
              </>
            )}
            {option && !sheet && (
              <>
                <details>
                  <summary>
                    {t(
                      "Exclure pour ces propriétés ou familles",
                      "Exclude for these properties or families",
                    )}
                  </summary>
                  {all
                    .filter(
                      (r) => r.category === "property" && r.list === e.list,
                    )
                    .map((r) => restrict("excludedProperties", r.id, label(r)))}
                  {c.directory.family.map((f) =>
                    restrict(
                      "excludedFamilies",
                      f.id,
                      pathLabel(c.directory.family, f.id, en),
                    ),
                  )}
                </details>
                {e.id && (
                  <label>
                    {t("Fusionner vers", "Merge into")}
                    <select
                      value={e.merged}
                      onChange={(ev) => patch({ merged: ev.target.value })}
                    >
                      <option value="">—</option>
                      {options(
                        rows.filter((r) => r.id !== e.id && !r.archived),
                      )}
                    </select>
                  </label>
                )}
              </>
            )}
            {!group &&
              !locked &&
              !sheet &&
              e.id &&
              flag("archived", t("Archivé", "Archived"))}
            {usage && (
              <small>
                {t("Usages", "Usage")} · {usage}
              </small>
            )}
            {duplicate && (
              <strong>
                {t("Doublon", "Duplicate")} · {label(duplicate)}
              </strong>
            )}
            <button
              disabled={
                !!duplicate ||
                !e.name.trim() ||
                (!group && !e.code.trim()) ||
                ((option || e.kind === "choice") && !e.list)
              }
              onClick={submit}
            >
              {t("Enregistrer", "Save")}
            </button>
            <small role="status">{message}</small>
          </fieldset>
        </div>
      )}
    </div>
  );
}
