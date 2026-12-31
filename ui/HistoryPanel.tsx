import { actionName } from "./Excerpt";
import { checkRestoreLocks } from "../desktop/history";
import { publicValues } from "../desktop/public-values";
import { editorial, output } from "./editorial";
import { fieldIds } from "../desktop/presentation";
import { technicalMessages } from "./Nomenclature";
import { assess, completion } from "../desktop/calculations";
import {
  renderRow,
  checkAnswers,
  checkRestoredAnswers,
} from "../desktop/answers";
import React, { useEffect, useRef, useState } from "react";
import {
  differences,
  selectedAnswers,
  combine,
  equal,
  fields,
  labels,
  restorable,
  value,
  type Field,
  type Revision,
  type Saved,
} from "../desktop/history";
import type { Snapshot } from "../desktop/service";
import { reviews } from "./identity";
import "./history.css";

export function HistoryPanel({
  catalog,
  current,
  baseline,
  draft,
  tab,
  close,
  merge,
  editing,
}: {
  catalog: Snapshot;
  current: Saved;
  baseline: Saved;
  draft?: Saved;
  tab: string;
  close: () => void;
  merge: (keys: Field[], targets: string[]) => void;
  editing: boolean;
}) {
  const en = catalog.locale === "en",
    t = (fr: string, english: string) => (en ? english : fr);
  const modal = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Revision[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [targets, pickTargets] = useState<string[]>([]);
  const [from, setFrom] = useState(0),
    [to, setTo] = useState(0),
    [selected, select] = useState<Field[]>([]),
    [reason, setReason] = useState(""),
    [query, search] = useState("");
  const groups: Record<string, Field[]> = {
    description: ["short", "detail", "uses", "note"],
    logistics: ["physical", "net_kg", "kind"],
    technical: ["impedance", "impedanceMeta", "answers"],
    identity: [
      "image",
      "code",
      "name",
      "brand",
      "model",
      "tags",
      "classification",
      "commercial",
      "symbols",
      "refs",
      "kind",
      "review",
      "archived",
    ],
  };
  const [scope, filter] = useState(!draft && groups[tab] ? tab : "");
  const origins: Record<string, string[]> = {
    create: ["Création", "Creation"],
    duplicate: ["Duplication", "Duplication"],
    migration: ["Migration", "Migration"],
    edit: ["Modification", "Edit"],
    validate: ["Validation", "Validation"],
    archive: ["Archivage", "Archive"],
    unarchive: ["Désarchivage", "Unarchive"],
    restore: ["Restauration", "Restoration"],
    shared: ["Modification partagée", "Shared change"],
  };
  const origin = (r: Revision) => origins[r.origin]?.[+en] ?? r.origin;
  const label = (k: Field) => labels[k][+en];
  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    let active = true;
    window.gear
      .history()
      .then((entries) => {
        if (!active) return;
        setRows(entries);
        setFrom(
          draft
            ? baseline.revision
            : (entries[1]?.revision ?? entries[0]?.revision),
        );
        setTo(entries[0]?.revision);
      })
      .catch(() => setError(t("Journal indisponible", "History unavailable")));
    return () => {
      active = false;
      dialog.close();
    };
  }, []);
  const source = rows.find((r) => r.revision === from),
    target = rows.find((r) => r.revision === to);
  const touched = rows.filter(
    (r) => r.revision > Math.min(from, to) && r.revision <= Math.max(from, to),
  );
  const visible = rows.filter(
    (r) =>
      (!scope ||
        (scope === "technical" && r.enrichment?.length) ||
        r.fields.some((k) => groups[scope]?.includes(k) || scope === k)) &&
      [
        r.date,
        r.actor,
        r.origin,
        origin(r),
        r.reason,
        ...(r.enrichment ?? []).map((d) =>
          [d.source, d.name, d.line, d.reason, actionName(d.action, en)].join(
            " ",
          ),
        ),
        r.batch,
        ...r.fields.map(label),
        ...(r.after.answers?.flatMap((a) => {
          const p = catalog.directory.dictionary.find(
            (d) => d.id === a.property,
          );
          return [
            p?.name,
            p?.en,
            a.id,
            ...a.cells.flatMap((c) => [
              c.id,
              c.text,
              c.role,
              p?.policy.roles.find((x) => x.id === c.role)?.name,
            ]),
          ];
        }) ?? []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  function display(a: Saved, k: Field) {
    const v = value(a, k);
    if (v === undefined) return t("Non consigné", "Not recorded");
    if (k === "image")
      return a.image
        ? [a.image.source, a.image.credit, a.image.rights, a.image.hash].join(
            " · ",
          )
        : "—";
    if (k === "review") return reviews[a.identification.review][+en];
    if (k === "archived") return v ? t("Oui", "Yes") : t("Non", "No");
    if (v === null || v === "" || (Array.isArray(v) && !v.length)) return "—";
    if (typeof v !== "object") return String(v);
    if (k === "answers")
      return (a.answers ?? [])
        .map((row) => {
          const p = catalog.directory.dictionary.find(
            (d) => d.id === row.property,
          );
          return (
            ((en && p?.en) || p?.name || row.property) +
            " · " +
            row.id.slice(0, 8) +
            "\n" +
            row.cells
              .map((c) => {
                const role = p?.policy.roles.find((r) => r.id === c.role);
                return (
                  (role ? ((en && role.en) || role.name) + " · " : "") +
                  ((en && c.en) || c.text || "—") +
                  " " +
                  (catalog.directory.units.find((u) => u.id === c.unit)
                    ?.symbol ?? "") +
                  (c.meta?.locked ? " 🔒" : "")
                );
              })
              .join(" / ")
          );
        })
        .join("\n");
    if (k === "short" || k === "detail") {
      const p = a.presentation[k];
      const text = (x: typeof p.fr) =>
        typeof x === "string"
          ? x
          : x?.blocks
              .flatMap((b) => (b.type === "list" ? b.items : [b.content]))
              .map((r) =>
                r
                  .map((n) =>
                    n.type === "text" ? n.text : "{" + n.propertyId + "}",
                  )
                  .join(""),
              )
              .join("\n");
      return "FR · " + (text(p.fr) || "—") + "\nEN · " + (text(p.en) || "—");
    }
    if (k === "uses")
      return a.presentation.uses
        .map((u) => u.label.fr + " / " + u.label.en)
        .join("\n");
    return JSON.stringify(v, null, 1);
  }
  const conflict = !!draft;
  const diff = source && target ? differences(source.after, target.after) : [];
  const keys =
    source && target
      ? fields.filter(
          (k) =>
            diff.includes(k) ||
            touched.some((r) => r.fields.includes(k)) ||
            (draft && !equal(value(draft, k), value(baseline, k))),
        )
      : [];
  const canRestore = !editing && from < to && to === current.revision;
  function preview() {
    if (!source || draft || !selected.length) return null;
    try {
      const next = combine(current, source.after, selected);
      if (selected.includes("answers"))
        next.answers = selectedAnswers(current, source.after, targets);
      const dir = catalog.directory;
      const { rows, retained, traces } = assess(
        dir,
        next,
        next.identification.family,
        next.answers ?? [],
        {},
        next.impedanceMeta,
      );
      checkRestoreLocks(current, next, selected);
      if (selected.includes("answers")) {
        const { errors } = checkAnswers(
          dir,
          next.identification.family,
          rows,
          next.answers ?? [],
          current.answers ?? [],
          retained,
        );
        checkRestoredAnswers(current.answers, next.answers ?? [], rows, errors);
      }
      const values = {
        technical: publicValues(dir, rows, retained),
        impedance: next.impedance,
        net_kg: next.net_kg,
      };
      const copy = editorial(next);
      const missing = (["fr", "en"] as const).flatMap((lang) =>
        output(copy, lang, values, t, true).missing.map(
          (name) => lang.toUpperCase() + " · " + name,
        ),
      );
      return (
        <details open>
          <summary>{t("Après reprise", "After restoration")}</summary>
          <p>
            {t("Obligatoires", "Required")} {completion(rows, "required")} ·{" "}
            {t("Attendus", "Expected")} {completion(rows, "expected")}
          </p>
          {selected.includes("answers") &&
            current.identification.review === 2 && (
              <p>
                {t(
                  "La modification technique impose une nouvelle vérification.",
                  "Technical changes require review.",
                )}
              </p>
            )}
          {missing.length > 0 && (
            <p>
              {t("Références manquantes", "Missing references")} ·{" "}
              {missing.join(", ")}
            </p>
          )}
          {rows
            .filter(
              (r) =>
                r.values.kpi ||
                r.issues.length ||
                traces[r.property.id] ||
                (selected.includes("answers") && r.count),
            )
            .map((r) => (
              <div key={r.property.id}>
                {r.values.kpi ? "★ " : ""}
                {r.property.name} ·{" "}
                {r.property.id === fieldIds.impedance
                  ? (next.impedance ?? "—") + " Ω"
                  : r.property.id === fieldIds.net_kg
                    ? (next.net_kg ?? "—") + " kg"
                    : retained
                        .filter((a) => a.property === r.property.id)
                        .map((a) => renderRow(dir, a, en, r.values.unit))
                        .join(", ") || "—"}{" "}
                {r.issues.map((i) => technicalMessages(t)[i] ?? i).join(", ")}{" "}
                {traces[r.property.id]?.error}
              </div>
            ))}
        </details>
      );
    } catch (e) {
      return (
        <p role="alert">
          {e instanceof Error && e.message.includes("Locked")
            ? t("Valeur verrouillée", "Locked value")
            : t("Reprise incompatible", "Incompatible restoration")}
        </p>
      );
    }
  }
  const impact = preview();
  async function apply() {
    if (!selected.length || busy) return;
    if (conflict) {
      merge(selected, targets);
      close();
      return;
    }
    if (!canRestore || !reason.trim()) return;
    setBusy(true);
    try {
      await window.gear.restore({
        revision: current.revision,
        source: from,
        fields: selected,
        token: catalog.token,
        targets: selected.includes("answers") ? targets : [],
        reason: reason.trim(),
      });
      close();
    } catch {
      setError(
        t(
          "Restauration refusée. Vérifiez la révision, les références et les valeurs choisies.",
          "Restore rejected. Check the revision, references and selected values.",
        ),
      );
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={modal}
      className="audit"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="audit-bar">
        <strong>
          {conflict
            ? t("Comparer le brouillon", "Compare draft")
            : t("Journal de la fiche", "Item history")}{" "}
          · {current.code}
        </strong>
        <button
          disabled={busy}
          aria-label={t("Fermer le journal", "Close history")}
          onClick={close}
        >
          {t("Fermer le journal", "Close history")} ×
        </button>
      </div>
      {!conflict && (
        <>
          <div className="audit-bar">
            <input
              type="search"
              aria-label={t("Filtrer le journal", "Filter history")}
              placeholder={t(
                "Date, auteur, lot, opération…",
                "Date, author, batch, action…",
              )}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label={t("Rubrique", "Section")}
              value={scope}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">{t("Toute la fiche", "All fields")}</option>
              {Object.keys(groups).map((g, i) => (
                <option key={g} value={g}>
                  {
                    [
                      "Présentation",
                      "Logistique",
                      "Technique",
                      "Identification",
                    ].map((s, j) =>
                      t(
                        s,
                        [
                          "Presentation",
                          "Logistics",
                          "Technical",
                          "Identification",
                        ][j],
                      ),
                    )[i]
                  }
                </option>
              ))}
              {fields.map((k) => (
                <option key={k} value={k}>
                  {label(k)}
                </option>
              ))}
            </select>
          </div>
          <div className="audit-list">
            {visible.map((r) => (
              <button
                key={r.revision}
                aria-pressed={from === r.revision}
                onClick={() => {
                  setFrom(r.revision);
                  select([]);
                  pickTargets([]);
                }}
              >
                <b>
                  R{r.revision} · {origin(r)}
                </b>{" "}
                · {new Date(r.date).toLocaleString(catalog.locale)} · {r.actor}{" "}
                {r.significant ? "◆" : ""}
                <small>
                  {r.enrichment?.length
                    ? t("Enrichissement · ", "Enrichment · ")
                    : ""}
                  {r.fields.map(label).join(" · ")} {r.reason}{" "}
                  {r.sources.map((n) => " ← R" + n)}
                </small>
              </button>
            ))}
          </div>
          <div className="audit-bar">
            {[from, to].map((n, i) => (
              <label key={i}>
                {i ? t("Comparer à", "Compare to") : t("Source", "Source")}{" "}
                <select
                  value={n}
                  onChange={(e) => {
                    (i ? setTo : setFrom)(+e.target.value);
                    select([]);
                    pickTargets([]);
                  }}
                >
                  {rows.map((r) => (
                    <option key={r.revision} value={r.revision}>
                      R{r.revision}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </>
      )}
      {source && target && (
        <>
          <small>
            {t("Lot", "Batch")} · {source.batch} {source.reason}
          </small>
          {[...new Set([source, target])].map((r) =>
            r.enrichment?.map((d) => (
              <p key={r.revision + d.id}>
                <strong>
                  R{r.revision} · {d.name} · {actionName(d.action, en)}
                </strong>{" "}
                {d.previous || "—"} → {d.value}
                <br />
                {d.source} · {d.position} · {d.date.slice(0, 10)} · {d.method} ·{" "}
                {d.confidence}/3 · <q>{d.line}</q> {d.reason}
                {d.alternatives?.map((e, i) => (
                  <span key={i}>
                    <br />
                    {t("Autre annonce", "Other claim")} · {e.source} ·{" "}
                    {e.position} · <q>{e.line}</q>
                  </span>
                ))}
              </p>
            )),
          )}
          {editing && !conflict && (
            <p>
              {t(
                "Terminez la modification pour restaurer des valeurs.",
                "Finish editing to restore values.",
              )}
            </p>
          )}
          {conflict && (
            <p>
              {t(
                "Cochez les valeurs du brouillon à conserver. Les autres reprendront les valeurs enregistrées. Fermer conserve le brouillon.",
                "Select draft values to keep. Other fields take the saved values. Closing preserves the draft.",
              )}
            </p>
          )}
          <table>
            <thead>
              <tr>
                <th>{t("Champ", "Field")}</th>
                <th>R{from}</th>
                {draft && <th>{t("Brouillon", "Draft")}</th>}
                <th>R{to}</th>
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => {
                const interventions = touched.filter((r) =>
                  r.fields.includes(k),
                );
                const pick = draft
                  ? !equal(value(draft, k), value(baseline, k)) &&
                    k !== "shared"
                  : canRestore &&
                    restorable(k) &&
                    value(source.after, k) !== undefined &&
                    !equal(value(source.after, k), value(target.after, k));
                return (
                  <tr key={k}>
                    <th>
                      <label>
                        {pick && (
                          <input
                            type="checkbox"
                            checked={selected.includes(k)}
                            onChange={(e) =>
                              select(
                                e.target.checked
                                  ? [...selected, k]
                                  : selected.filter((v) => v !== k),
                              )
                            }
                          />
                        )}
                        {label(k)}
                      </label>
                      {k === "answers" && pick && selected.includes(k) && (
                        <details open>
                          <summary>
                            {t(
                              "Tout si aucune sélection",
                              "All if none selected",
                            )}
                          </summary>
                          {(draft ?? source.after).answers?.map((row) => {
                            const live = current.answers?.find(
                              (a) => a.id === row.id,
                            );
                            const p = catalog.directory.dictionary.find(
                              (d) => d.id === row.property,
                            );
                            function box(id: string, title: string) {
                              return (
                                <label key={id}>
                                  <input
                                    type="checkbox"
                                    checked={targets.includes(id)}
                                    disabled={
                                      id !== row.id && targets.includes(row.id)
                                    }
                                    onChange={(ev) =>
                                      pickTargets(
                                        ev.target.checked
                                          ? [
                                              ...targets.filter(
                                                (v) =>
                                                  id !== row.id ||
                                                  !row.cells.some(
                                                    (c) => c.id === v,
                                                  ),
                                              ),
                                              id,
                                            ]
                                          : targets.filter((v) => v !== id),
                                      )
                                    }
                                  />
                                  {title}
                                </label>
                              );
                            }
                            return (
                              <div key={row.id}>
                                {box(
                                  row.id,
                                  (p?.name ?? row.property) +
                                    " · " +
                                    row.id.slice(0, 8),
                                )}
                                {row.cells.map((c) => {
                                  const now = live?.cells.find(
                                    (v) => v.id === c.id,
                                  );
                                  return (
                                    now &&
                                    !equal(c, now) &&
                                    box(
                                      c.id,
                                      (p?.policy.roles.find(
                                        (r) => r.id === c.role,
                                      )?.name ??
                                        ((en && p?.en) || p?.name)) +
                                        " · " +
                                        c.text +
                                        " → " +
                                        now.text,
                                    )
                                  );
                                })}
                              </div>
                            );
                          })}
                        </details>
                      )}
                      {interventions.length > 0 && (
                        <details>
                          <summary>
                            {interventions
                              .map((r) => "R" + r.revision)
                              .join(", ")}
                          </summary>
                          {interventions.map((r) => (
                            <small key={r.revision}>
                              R{r.revision} ·{" "}
                              {k === "shared"
                                ? JSON.stringify(r.shared)
                                : display(r.after, k)}
                            </small>
                          ))}
                        </details>
                      )}
                    </th>
                    {[
                      source.after,
                      ...(draft ? [draft] : []),
                      target.after,
                    ].map((a, i) => (
                      <td
                        key={i}
                        className={
                          selected.includes(k) && i === Number(conflict)
                            ? "chosen"
                            : ""
                        }
                      >
                        {display(a, k)}
                        {["detail", "uses", "short"].includes(k) && (
                          <details>
                            <summary>{t("Structure", "Structure")}</summary>
                            {JSON.stringify(value(a, k), null, 1)}
                          </details>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!keys.length && <p>{t("Aucune différence.", "No differences.")}</p>}
          {selected.length > 0 && (
            <p>
              {t("Valeurs reprises", "Selected values")} ·{" "}
              {selected.map(label).join(", ")}
              {selected.includes("uses") &&
                !draft &&
                t(
                  " · Les usages modifiés seront copiés localement.",
                  " · Changed uses will be copied locally.",
                )}
            </p>
          )}
          {[source, target].map(
            (entry, index) =>
              entry?.traces &&
              Object.keys(entry.traces).length > 0 && (
                <details key={index}>
                  <summary>
                    R{entry.revision} ·{" "}
                    {t("Calculs et entrées", "Calculations and inputs")}
                  </summary>
                  {Object.entries(entry.traces).map(([id, tr]) => (
                    <div key={id}>
                      {catalog.directory.dictionary.find(
                        (d) => d.id === (tr.automatic?.cells[0].property ?? id),
                      )?.name ?? id}{" "}
                      · v{tr.formula.version} ·{" "}
                      {tr.automatic?.cells[0].text ?? tr.error}
                      {tr.references?.map((ref, i) => (
                        <small key={i}>
                          R{ref.revision} · {ref.id.slice(0, 8)}{" "}
                        </small>
                      ))}
                      <pre>
                        {JSON.stringify(JSON.parse(tr.baseline), null, 2)}
                      </pre>
                    </div>
                  ))}
                </details>
              ),
          )}
          {impact}
          {(canRestore || conflict) && (
            <div className="audit-bar">
              {!conflict && (
                <input
                  aria-label={t("Motif de restauration", "Restoration reason")}
                  placeholder={t("Motif obligatoire", "Reason required")}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              )}
              <button
                className="primary"
                disabled={
                  busy ||
                  impact?.type === "p" ||
                  !selected.length ||
                  (!draft && !reason.trim())
                }
                onClick={apply}
              >
                {conflict
                  ? t("Reprendre dans le brouillon", "Merge into draft")
                  : t("Restaurer la sélection", "Restore selection")}
              </button>
            </div>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
