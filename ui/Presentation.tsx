import React, { useState } from "react";
import {
  change,
  copy,
  output,
  states,
  status,
  type Copy,
  type Editorial,
  type Language,
  type Measures,
  type Usage,
} from "./editorial";
import { RichEditor } from "./RichEditor";
import type { Translate } from "./identity";
import "./presentation.css";

type Props = {
  data: Editorial;
  lang: Language;
  t: Translate;
  values: Measures;
};
export function Reading({
  data,
  lang,
  t,
  values,
  publish = false,
}: { publish?: boolean } & Props) {
  const view = output(data, lang, values, t, publish);
  return (
    <div className="reading">
      {view.short && (
        <p>
          <b>{view.short}</b>
        </p>
      )}
      {view.detail && (
        <div
          className="prose"
          dangerouslySetInnerHTML={{ __html: view.detail }}
        />
      )}
      {view.uses.length > 0 && (
        <>
          <h3>{t("Applications et usages", "Applications and uses")}</h3>
          <ul>
            {view.uses.map((v, i) => (
              <li key={i}>{v}</li>
            ))}
          </ul>
        </>
      )}
      {!publish &&
        lang === "en" &&
        [data.short, data.detail, ...data.uses.map((u) => u.label)].some(
          (c) => c.fr && status(c) !== "ready",
        ) && (
          <small>{t("Traduction incomplète", "Incomplete translation")}</small>
        )}
      {!publish && data.note && (
        <details>
          <summary>{t("Commentaire interne", "Internal note")}</summary>
          <div
            className="prose"
            dangerouslySetInnerHTML={{ __html: data.note }}
          />
        </details>
      )}
    </div>
  );
}
export function Presentation(
  props: Props & {
    setLang: (l: Language) => void;
    update: (d: Editorial) => void;
    illustration?: React.ReactNode;
    eligible: boolean;
    library: Usage[];
  },
) {
  const { data: d, update, t, lang, setLang, values, eligible } = props;
  const en = lang === "en";
  const [preview, setPreview] = useState(false),
    [strict, setStrict] = useState(false),
    [confirmed, setConfirmed] = useState("");
  const patch = (part: Partial<Editorial>) => update({ ...d, ...part });
  const short = t("Description courte", "Short description"),
    detail = t("Description détaillée", "Detailed description"),
    note = t("Commentaire interne", "Internal note");
  function badge(c: Copy, save?: (newCopy: Copy) => void) {
    if (!en) return null;
    const state = status(c);
    const [fr, english] = states[state];
    return (
      <div className="badge">
        <small className={state}>{t(fr, english)}</small>
        {save && c.en.trim() && state !== "ready" && (
          <button
            onClick={() =>
              save({ ...c, source: c.fr, confirmed: true, bind: true })
            }
          >
            {t("Confirmer", "Confirm")}
          </button>
        )}
        {save && state === "ready" && (
          <button
            onClick={() =>
              save({ ...c, confirmed: false, bind: true, source: c.fr })
            }
          >
            {t("Reprendre", "Revise")}
          </button>
        )}
      </div>
    );
  }
  function updateUsage(i: number, label: Copy) {
    patch({ uses: d.uses.map((u, j) => (j === i ? { ...u, label } : u)) });
  }
  function move(i: number, step: number) {
    const uses = [...d.uses];
    const [row] = uses.splice(i, 1);
    uses.splice(i + step, 0, row);
    patch({ uses });
  }
  const count = Array.from(d.short[lang]).length;
  const available = props.library.filter(
    (a) => !d.uses.some((u) => u.id === a.id),
  );
  const report = output(d, lang, values, t, true);
  const blocked =
    !eligible ||
    report.missing.length > 0 ||
    (strict && !!report.fallback.length);
  const signature = JSON.stringify([report, lang, strict, eligible]);
  const ready =
    !blocked && (!report.fallback.length || confirmed === signature);
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState("");
  const [shared, setShared] = useState(false);
  const [editing, setEditing] = useState("");
  const add = (usage: Usage) => patch({ uses: [...d.uses, usage] });
  return (
    <div className="presentation">
      <div className="bar">
        <div className="languages">
          <button aria-pressed={!en} onClick={() => setLang("fr")}>
            FR · Français ★
          </button>
          <button aria-pressed={en} onClick={() => setLang("en")}>
            EN · English
          </button>
        </div>
        <button
          className="preview"
          aria-pressed={preview}
          onClick={() => {
            setConfirmed("");
            setPreview(!preview);
          }}
        >
          {preview
            ? t("Retour à la rédaction", "Back to editing")
            : t("Aperçu public", "Public preview")}
        </button>
      </div>
      {preview ? (
        <div className="report">
          <div className="bar">
            <strong>
              {t("Simulation de publication", "Publication simulation")}
            </strong>
            <select
              aria-label={t("Mode de publication", "Publication mode")}
              value={strict ? "strict" : "standard"}
              onChange={(e) => {
                setStrict(e.target.value === "strict");
                setConfirmed("");
              }}
            >
              <option value="standard">Standard</option>
              <option value="strict">Strict</option>
            </select>
          </div>
          {!eligible && (
            <p>
              {t(
                "La fiche doit être validée et non archivée.",
                "The record must be validated and not archived.",
              )}
            </p>
          )}
          {!!report.missing.length && (
            <p>
              {t("Valeurs manquantes", "Missing values")} ·{" "}
              {report.missing.join(", ")}
            </p>
          )}
          {!!report.fallback.length && (
            <p>
              {strict
                ? t("Traductions requises", "Translations required")
                : t("Repli en français", "French fallback")}{" "}
              · {report.fallback.join(", ")}
            </p>
          )}
          <strong className={blocked ? "alert" : "ready"}>
            {blocked
              ? t("Publication bloquée", "Publication blocked")
              : ready
                ? t("Publication possible", "Ready to publish")
                : t("Confirmation requise", "Confirmation needed")}
          </strong>
          {!blocked && !ready && (
            <button onClick={() => setConfirmed(signature)}>
              {t("Confirmer le repli", "Confirm fallback")}
            </button>
          )}
          <h3>
            {t(
              "Aperçu de travail · aucun fichier produit",
              "Working preview · no file created",
            )}
          </h3>
          {!(strict && report.fallback.length > 0) && (
            <>
              {props.illustration}
              <Reading {...props} publish />
            </>
          )}
        </div>
      ) : (
        <>
          {en && (
            <details className="reference">
              <summary>
                {t("Afficher le texte de référence", "Show French source")}
              </summary>
              <p>{d.short.fr}</p>
              <div
                className="prose"
                dangerouslySetInnerHTML={{ __html: d.detail.fr }}
              />
            </details>
          )}
          <div className="bar">
            <label htmlFor="summary-text">{short}</label>
            {badge(d.short, (short) => patch({ short }))}
            <small className={count > 250 ? "alert" : ""}>
              {count > 250
                ? t(
                    "Longueur conseillée dépassée · ",
                    "Suggested length exceeded · ",
                  )
                : ""}
              {count} / 250
            </small>
          </div>
          <textarea
            id="summary-text"
            rows={2}
            value={d.short[lang]}
            onChange={(e) =>
              patch({ short: change(d.short, lang, e.target.value) })
            }
          />
          <div className="bar">
            <b>{detail}</b>
            {badge(d.detail, (detail) => patch({ detail }))}
          </div>
          <RichEditor
            key={lang}
            technical={values.technical}
            value={d.detail[lang]}
            label={detail}
            lang={lang}
            t={t}
            onChange={(value) =>
              patch({ detail: change(d.detail, lang, value) })
            }
          />
          <details open>
            <summary>
              {t("Applications et usages", "Applications and uses")} ·{" "}
              {d.uses.length}
            </summary>
            {d.uses.map((u, i) => (
              <div className="usage" key={u.id}>
                <button
                  disabled={!i}
                  aria-label={t("Monter", "Move up") + " " + (i + 1)}
                  onClick={() => move(i, -1)}
                >
                  ↑
                </button>
                <button
                  disabled={i === d.uses.length - 1}
                  aria-label={t("Descendre", "Move down") + " " + (i + 1)}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </button>
                {u.shared && editing !== u.id ? (
                  <b>{u.label[lang] || u.label.fr}</b>
                ) : (
                  <input
                    aria-label={t("Usage libre", "Custom use") + " " + (i + 1)}
                    value={u.label[lang]}
                    placeholder={u.label.fr}
                    onChange={(e) =>
                      updateUsage(i, change(u.label, lang, e.target.value))
                    }
                  />
                )}
                {badge(
                  u.label,
                  u.shared && editing !== u.id
                    ? undefined
                    : (label) => updateUsage(i, label),
                )}
                {u.shared && (
                  <>
                    <button
                      aria-label={
                        t("Modifier l’usage commun", "Edit shared use") +
                        " " +
                        (i + 1)
                      }
                      onClick={() => setEditing(editing === u.id ? "" : u.id)}
                    >
                      {editing === u.id ? "✓" : "✎"}
                    </button>
                    <button
                      title={t(
                        "Personnaliser pour cette fiche",
                        "Customize for this item",
                      )}
                      onClick={() => {
                        const local = copy(u.label.fr, u.label.en);
                        if (local.en) {
                          local.bind = true;
                          local.confirmed = status(u.label) === "ready";
                        }
                        patch({
                          uses: d.uses.map((v) =>
                            v === u
                              ? {
                                  id: crypto.randomUUID(),
                                  shared: false,
                                  label: local,
                                }
                              : v,
                          ),
                        });
                      }}
                    >
                      ⧉
                    </button>
                  </>
                )}
                <small>
                  {u.shared
                    ? t("Référentiel", "Library")
                    : t("Personnalisé", "Custom")}
                </small>
                <button
                  aria-label={t("Retirer", "Remove") + " " + (i + 1)}
                  onClick={() =>
                    patch({ uses: d.uses.filter((v) => v.id !== u.id) })
                  }
                >
                  ×
                </button>
              </div>
            ))}
            <div className="actions">
              <select
                aria-label={t("Sélectionner un usage", "Select use")}
                value=""
                disabled={!available.length}
                onChange={(e) => {
                  const u = available.find((v) => v.id === e.target.value);
                  if (u) add(u);
                }}
              >
                <option value="" disabled>
                  {t("+ Référentiel", "+ Library")}
                </option>
                {available.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label[lang] || u.label.fr}
                  </option>
                ))}
              </select>
              <button onClick={() => setAdding(!adding)}>
                {t("+ Usage libre", "+ Custom use")}
              </button>
            </div>
            {adding && (
              <div className="actions">
                <input
                  autoFocus
                  aria-label={t("Nouvel usage FR", "New use FR")}
                  placeholder={t("Libellé en français", "French label")}
                  value={custom}
                  onChange={(e) => setCustom(e.target.value)}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={shared}
                    onChange={(e) => setShared(e.target.checked)}
                  />
                  {t("Commun", "Shared")}
                </label>
                <button
                  disabled={
                    !custom.trim() ||
                    d.uses.some(
                      (u) =>
                        u.label.fr.toLowerCase() ===
                        custom.trim().toLowerCase(),
                    )
                  }
                  onClick={() => {
                    add({
                      id: crypto.randomUUID(),
                      shared,
                      label: copy(custom.trim()),
                    });
                    setCustom("");
                    setShared(false);
                    setAdding(false);
                  }}
                >
                  {t("Ajouter", "Add")}
                </button>
              </div>
            )}
          </details>
          <details>
            <summary>
              {note} ·{" "}
              {t(
                "Exclu des publications publiques",
                "Excluded from public documents",
              )}
            </summary>
            <RichEditor
              value={d.note}
              onChange={(note) => patch({ note })}
              t={t}
              lang="fr"
              label={note}
              note
            />
          </details>
        </>
      )}
    </div>
  );
}
