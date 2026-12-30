import React, { useEffect, useRef, useState } from "react";
import {
  differences,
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
  merge: (keys: Field[]) => void;
  editing: boolean;
}) {
  const en = catalog.locale === "en",
    t = (fr: string, english: string) => (en ? english : fr);
  const modal = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Revision[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [from, setFrom] = useState(0),
    [to, setTo] = useState(0),
    [selected, select] = useState<Field[]>([]),
    [reason, setReason] = useState(""),
    [query, search] = useState("");
  const groups: Record<string, Field[]> = {
    description: ["short", "detail", "uses", "note"],
    logistics: ["physical", "net_kg", "kind"],
    technical: ["impedance"],
    identity: [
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
        r.fields.some((k) => groups[scope]?.includes(k) || scope === k)) &&
      [
        r.date,
        r.actor,
        r.origin,
        origin(r),
        r.reason,
        r.batch,
        ...r.fields.map(label),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  function display(a: Saved, k: Field) {
    const v = value(a, k);
    if (v === undefined) return t("Non consigné", "Not recorded");
    if (k === "review") return reviews[a.identification.review][+en];
    if (k === "archived") return v ? t("Oui", "Yes") : t("Non", "No");
    if (v === null || v === "" || (Array.isArray(v) && !v.length)) return "—";
    if (typeof v !== "object") return String(v);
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
  async function apply() {
    if (!selected.length || busy) return;
    if (conflict) {
      merge(selected);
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
                }}
              >
                <b>
                  R{r.revision} · {origin(r)}
                </b>{" "}
                · {new Date(r.date).toLocaleString(catalog.locale)} · {r.actor}{" "}
                {r.significant ? "◆" : ""}
                <small>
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
                  busy || !selected.length || (!draft && !reason.trim())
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
