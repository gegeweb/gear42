import React, { useEffect, useState } from "react";
import {
  localLines,
  pendingMeta,
  suggestions,
  type Decision,
  type EvidenceLine,
} from "../desktop/excerpt";
import type { Answer } from "../desktop/answers";
import type { Effective } from "../desktop/nomenclature";
import type { Identification, Snapshot } from "../desktop/service";
import type { Entry } from "./Technical";

export type Work = { decisions: Decision[]; lines: EvidenceLine[] };
export type Assist = {
  work: Work;
  update: (w: Work) => void;
  id: string;
  identity: Pick<Identification, "brand" | "model" | "sku">;
};
type Props = Assist & {
  catalog: Snapshot;
  rows: Effective[];
  answers: Answer[];
  save: (a: Answer[]) => void;
  en: boolean;
  impedance: Entry;
  change: (e: Entry) => void;
};
type FileText = Awaited<ReturnType<typeof window.gear.supplierFile>>;
const key = (e: EvidenceLine) =>
  JSON.stringify([e.method, e.source, e.position, e.line]);
export function actionName(action: Decision["action"], en: boolean) {
  return {
    accept: ["Acceptée", "Accepted"],
    correct: ["Corrigée", "Corrected"],
    reject: ["Refusée", "Rejected"],
    defer: ["Différée", "Deferred"],
  }[action][+en];
}
export function Excerpt({
  catalog,
  identity,
  id,
  rows,
  answers,
  save,
  en,
  impedance,
  change,
  work,
  update,
}: Props) {
  const [busy, wait] = useState(false);
  const [excerpt, enter] = useState(""),
    [source, reference] = useState(""),
    [file, load] = useState<FileText>(),
    [page, show] = useState(0),
    [message, status] = useState(""),
    [prior, history] = useState<Decision[]>([]),
    [edits, correct] = useState<Record<string, string>>({}),
    [notes, note] = useState<Record<string, string>>({}),
    [date, stamp] = useState(() => new Date().toISOString());
  const t = (fr: string, english: string) => (en ? english : fr);
  const { lines, decisions } = work,
    dir = catalog.directory;
  useEffect(() => {
    window.gear
      .history()
      .then((revisions) => {
        const latest = new Map<string, Decision>();
        for (const r of revisions)
          for (const d of r.enrichment ?? [])
            if (!latest.has(d.id)) latest.set(d.id, d);
        history([...latest.values()].filter((d) => d.action === "defer"));
      })
      .catch(() => status(t("Journal indisponible", "History unavailable")));
  }, []);
  const parse = (text: string) =>
    suggestions(dir, rows, answers, text, en, impedance, identity);
  const current = parse(excerpt).map((p) => ({
    source: source.trim(),
    line: p.line,
    date,
    position:
      (file?.pdf ? "p. " + (page + 1) + " · " : "") + "L" + (p.index + 1),
    method: file?.pdf
      ? ("pdf" as const)
      : file
        ? ("file" as const)
        : ("paste" as const),
  }));
  const add = (incoming: EvidenceLine[]) => {
    const merged = new Map(lines.map((e) => [key(e), e]));
    for (const e of incoming) merged.set(key(e), e);
    update({ ...work, lines: [...merged.values()] });
  };
  const unique = new Map(
    [...current, ...lines, ...prior].map((e) => [key(e), e]),
  );
  const candidates = [...unique.values()].flatMap((e) => {
    const p = parse(e.line)[0];
    return p && (!("property" in e) || e.property === p.next.property)
      ? [{ ...p, e, k: key(e) }]
      : [];
  });
  function selectPage(f: NonNullable<FileText>, index: number) {
    show(index);
    enter(f.pages[index]);
    stamp(new Date().toISOString());
    status(
      !f.pages[index].trim()
        ? t(
            "Page sans texte exploitable. Collez un extrait.",
            "No readable text. Paste an excerpt.",
          )
        : f.pages[index].split("\n").length > 500
          ? t(
              "Analyse limitée aux 500 premières lignes.",
              "Only the first 500 lines are analyzed.",
            )
          : "",
    );
  }
  async function pick() {
    wait(true);
    try {
      const f = await window.gear.supplierFile();
      if (!f) return;
      load(f);
      reference(f.name);
      selectPage(f, 0);
    } catch {
      status(
        t(
          "Lecture impossible. Vérifiez le format ou collez le texte.",
          "Cannot read file. Check format or paste text.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <details className="proof assist">
      <summary>
        {t("Proposer depuis un extrait", "Suggest from excerpt")}
        {prior.length
          ? " · " + prior.length + " " + t("à revoir", "to revisit")
          : ""}
      </summary>
      <p>
        {[identity.brand, identity.model, identity.sku]
          .filter(Boolean)
          .join(" · ")}{" "}
        —{" "}
        {t(
          "Vérifiez le modèle et le mode de fonctionnement avant de choisir une valeur.",
          "Check model and operating mode before choosing a value.",
        )}
      </p>
      <p>
        {t("À compléter", "Missing")} ·{" "}
        {rows
          .filter(
            (r) =>
              r.state === "active" &&
              !r.count &&
              ["required", "expected"].includes(r.values.requirement),
          )
          .map((r) => (en && r.property.en) || r.property.name)
          .join(", ") || "—"}
      </p>
      <button
        onClick={() => {
          const local = localLines(catalog, id, identity).filter(
            (l) => parse(l.line).length,
          );
          add(local);
          status(
            local.length
              ? t("Mesures locales ajoutées", "Local measurements added")
              : t(
                  "Aucune autre fiche validée de même marque, modèle et SKU.",
                  "No other validated item with matching brand, model and SKU.",
                ),
          );
        }}
      >
        {t("Chercher dans le catalogue", "Search catalog")}
      </button>{" "}
      <button disabled={busy} onClick={pick}>
        {busy ? "… " : ""}
        {t("Lire un fichier fournisseur", "Read supplier file")}
      </button>
      {file?.pdf && (
        <select
          aria-label="Page"
          value={page}
          onChange={(ev) => selectPage(file, +ev.target.value)}
        >
          {file.pages.map((_, i) => (
            <option key={i} value={i}>
              Page {i + 1}
            </option>
          ))}
        </select>
      )}
      {message && <p role="status">{message}</p>}
      <fieldset>
        <label>
          {t("Source de l’extrait", "Excerpt source")}
          <input
            value={source}
            maxLength={300}
            onChange={(ev) => reference(ev.target.value)}
          />
        </label>
        <label>
          {t("Extrait fournisseur", "Supplier excerpt")}
          <textarea
            rows={4}
            value={excerpt}
            maxLength={50000}
            placeholder="SPL maximal : 127 dB SPL"
            onChange={(ev) => {
              load(undefined);
              enter(ev.target.value);
              stamp(new Date().toISOString());
              status("");
            }}
          />
        </label>
      </fieldset>
      <small>
        {t(
          "Une mesure par ligne · libellé : valeur unité ou modèle ; libellé ; valeur ; unité. Chaque décision sera conservée à l’enregistrement.",
          "One measurement per line · label: value unit or model ; label ; value ; unit. Save the item to keep decisions.",
        )}
      </small>
      {excerpt && !current.length && (
        <p>
          {t(
            "Aucune mesure reconnue. Vérifiez modèle, libellé et unité.",
            "No match. Check model, label and unit.",
          )}
        </p>
      )}
      {current.length > 0 && (
        <button
          disabled={!source.trim()}
          onClick={() => {
            add(current);
            enter("");
            reference("");
            load(undefined);
            status("");
          }}
        >
          {t("Comparer avec une autre source", "Compare another source")}
        </button>
      )}
      {candidates.map(({ e, k, ...p }) => {
        const done = decisions.find((d) => key(d) === k);
        const alternatives = candidates
          .filter(
            (q) =>
              q.next.property === p.next.property &&
              q.exact !== p.exact &&
              q.e.source,
          )
          .map(({ e }) => ({
            line: e.line,
            source: e.source,
            method: e.method,
            date: e.date,
            position: e.position,
          }));
        const conflict = alternatives.length > 0;
        const reason = notes[k]?.trim() ?? "";
        const correction = edits[k]?.trim();
        const proposal = correction ? parse(p.name + ": " + correction)[0] : p;
        const invalid = !proposal || proposal.next.property !== p.next.property;
        const accepted = decisions.some(
          (d) =>
            d.property === p.next.property &&
            ["accept", "correct"].includes(d.action),
        );
        function decide(action: Decision["action"]) {
          const selected = action === "correct" ? proposal : p;
          const deferred = prior.find((d) => key(d) === k);
          const d: Decision = {
            alternatives:
              conflict && ["accept", "correct"].includes(action)
                ? alternatives
                : undefined,
            source: e.source,
            line: e.line,
            method: e.method,
            date: e.date,
            position: e.position,
            id: deferred?.id ?? crypto.randomUUID(),
            property: p.next.property,
            name: p.name,
            previous: p.previous,
            value: selected.value,
            confidence: p.confidence,
            action,
            reason,
          };
          if (action === "accept" || action === "correct") {
            const next = selected.next,
              cell = next.cells[0];
            if (p.imp)
              change({
                value: String(selected.number),
                input: { text: cell.text, unitId: cell.unit! },
                meta: pendingMeta(impedance.meta, d),
              });
            else {
              cell.meta = pendingMeta(cell.meta, d);
              save(
                [
                  ...answers.filter((a) => a.property !== next.property),
                  next,
                ].sort((a, b) => a.property.localeCompare(b.property)),
              );
            }
          }
          update({
            lines: [...unique.values()].filter((l) => l.source),
            decisions: [...decisions, d],
          });
        }
        return (
          <section key={k}>
            <div>
              <strong>{p.name}</strong> · {p.previous || "—"} → <b>{p.value}</b>{" "}
              {p.same
                ? t("Équivalente", "Equivalent")
                : p.previous
                  ? t("Écart", "Difference")
                  : ""}
              {p.locked && <b> · {t("Verrouillée", "Locked")}</b>}
              {conflict && (
                <b>
                  {" "}
                  ·{" "}
                  {t(
                    "Sources divergentes, arbitrage motivé requis",
                    "Conflicting sources, explain your choice",
                  )}
                </b>
              )}
              <p>
                {e.source || "—"} · {e.position} ·{" "}
                {new Date(e.date).toLocaleDateString(en ? "en" : "fr")} ·{" "}
                {
                  {
                    paste: t("Collage", "Paste"),
                    catalog: t("Catalogue", "Catalog"),
                    file: t("Fichier", "File"),
                    pdf: "PDF",
                  }[e.method]
                }{" "}
                · {t("Confiance", "Confidence")} {p.confidence}/3
              </p>
              <q>{e.line}</q>
            </div>
            {done ? (
              <strong>
                {actionName(done.action, en)} · {done.value}
              </strong>
            ) : (
              <div>
                {!accepted && !p.locked && (
                  <label>
                    {t("Correction avec unité", "Correction with unit")}
                    <input
                      value={edits[k] ?? ""}
                      maxLength={120}
                      onChange={(ev) =>
                        correct({ ...edits, [k]: ev.target.value })
                      }
                    />
                  </label>
                )}
                <label>
                  {t("Motif", "Reason")}
                  <input
                    value={notes[k] ?? ""}
                    maxLength={500}
                    onChange={(ev) => note({ ...notes, [k]: ev.target.value })}
                  />
                </label>
                {!accepted && !p.locked && (
                  <button
                    disabled={
                      !e.source ||
                      invalid ||
                      ((conflict || !!correction) && !reason)
                    }
                    onClick={() => decide(correction ? "correct" : "accept")}
                  >
                    {correction
                      ? t("Corriger dans le brouillon", "Correct in draft")
                      : t("Accepter dans le brouillon", "Accept in draft")}
                  </button>
                )}
                <button disabled={!e.source} onClick={() => decide("reject")}>
                  {t("Refuser", "Reject")}
                </button>
                <button disabled={!e.source} onClick={() => decide("defer")}>
                  {t("Différer", "Defer")}
                </button>
              </div>
            )}
          </section>
        );
      })}
    </details>
  );
}
