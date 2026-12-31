import React, { useState } from "react";
import type { Meta } from "../desktop/answers";
import type { Snapshot } from "../desktop/service";
import { stale } from "../desktop/provenance";
export function Provenance({
  catalog: c,
  name,
  meta = {},
  set,
  editing,
}: {
  catalog: Snapshot;
  name: string;
  meta?: Meta;
  set: (m: Meta) => void;
  editing: boolean;
}) {
  const t = (fr: string, en: string) => (c.locale === "fr" ? fr : en);
  const [reason, why] = useState(""),
    [reference, enter] = useState("");
  const proofs = meta.proofs ?? [],
    library = c.directory.evidence;
  function patch(part: Meta) {
    set({ ...meta, ...part });
  }
  const pending = stale(meta, library);
  return (
    <details className="proof">
      <summary aria-label={t("Détail", "Details") + " · " + name}>
        {meta.locked ? "🔒 " : ""}
        {t("Sources et vérification", "Sources and verification")}
        {pending ? t(" · À revoir", " · Review") : ""}
      </summary>
      <fieldset disabled={!editing || meta.locked}>
        <label>
          {t("Origine", "Origin")}
          <select
            value={meta.origin ?? ""}
            onChange={(ev) => patch({ origin: ev.target.value })}
          >
            <option value="">—</option>
            {["Manufacturer", "Supplier", "Internal", "Calculated"].map(
              (k, i) => (
                <option value={k} key={k}>
                  {t(
                    ["Fabricant", "Fournisseur", "Mesure interne", "Calcul"][i],
                    k,
                  )}
                </option>
              ),
            )}
          </select>
        </label>
        <label>
          {t("Acquisition", "Acquisition")}
          <select
            value={meta.method ?? "manual"}
            onChange={(ev) => patch({ method: ev.target.value })}
          >
            <option value="manual">{t("Saisie", "Manual")}</option>
            <option value="import">Import</option>
            <option value="measurement">{t("Mesure", "Measurement")}</option>
          </select>
        </label>
        <label>
          Source
          <select
            value={meta.source ?? ""}
            onChange={(ev) => patch({ source: ev.target.value })}
          >
            <option value="">—</option>
            {c.directory.source.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Confiance", "Confidence")}
          <select
            value={meta.confidence ?? 0}
            onChange={(ev) => patch({ confidence: +ev.target.value })}
          >
            {["—", "Low", "Medium", "High"].map((v, i) => (
              <option key={v} value={i}>
                {t(["—", "Faible", "Moyenne", "Élevée"][i], v)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Vérification", "Verification")}
          <select
            value={meta.verification ?? "pending"}
            onChange={(ev) => patch({ verification: ev.target.value })}
          >
            <option value="pending">{t("Non vérifiée", "Unverified")}</option>
            <option value="review">{t("À revoir", "Review")}</option>
            <option value="verified">{t("Vérifiée", "Verified")}</option>
          </select>
        </label>
        <label>
          {t("Conflit et contexte", "Conflict and context")}
          <input
            value={meta.conflict ?? ""}
            onChange={(ev) => patch({ conflict: ev.target.value })}
          />
        </label>
        <label>
          {t(
            "Justificatif · référence et page",
            "Evidence · reference and page",
          )}
          <input value={reference} onChange={(ev) => enter(ev.target.value)} />
        </label>
        <button
          disabled={!reference.trim()}
          onClick={() => {
            patch({
              proofs: [
                ...proofs,
                {
                  id: crypto.randomUUID(),
                  version: 1,
                  reference: reference.trim(),
                },
              ],
            });
            enter("");
          }}
        >
          + {t("Justificatif", "Evidence")}
        </button>
        <label>
          {t("Réutiliser", "Reuse")}
          <select
            value=""
            onChange={(ev) => {
              const p = library[+ev.target.value];
              if (p)
                patch({
                  proofs: [...proofs.filter((v) => v.id !== p.id), p],
                  verification: "review",
                });
            }}
          >
            <option value="">—</option>
            {library.map((p, i) => (
              <option key={i} value={i}>
                {p.reference} · v{p.version}
              </option>
            ))}
          </select>
        </label>
        {proofs.map((p) => (
          <div key={p.id}>
            {p.reference} · v{p.version}
            <button
              disabled={!reference.trim()}
              onClick={() => {
                patch({
                  proofs: proofs.map((v) =>
                    v === p
                      ? {
                          id: p.id,
                          reference: reference.trim(),
                          version:
                            1 +
                            Math.max(
                              p.version,
                              ...library
                                .filter((v) => v.id === p.id)
                                .map((v) => v.version),
                            ),
                        }
                      : v,
                  ),
                  verification: "review",
                });
                enter("");
              }}
            >
              {t("Nouvelle version", "New version")}
            </button>
            <button
              onClick={() => patch({ proofs: proofs.filter((v) => v !== p) })}
            >
              ×
            </button>
          </div>
        ))}
      </fieldset>
      {editing &&
        (meta.locked ? (
          <>
            <input
              aria-label={t("Motif de déverrouillage", "Unlock reason")}
              value={reason}
              onChange={(ev) => why(ev.target.value)}
            />
            <button
              disabled={!reason.trim()}
              onClick={() => patch({ locked: false, reason: reason.trim() })}
            >
              {t("Déverrouiller", "Unlock")}
            </button>
          </>
        ) : (
          <button onClick={() => patch({ locked: true, reason: undefined })}>
            {t("Verrouiller", "Lock")}
          </button>
        ))}
    </details>
  );
}
