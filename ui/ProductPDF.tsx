import React, { useState } from "react";
import {
  internalSheet,
  publishable,
  sheetHTML,
  type Publication,
  type SheetRequest,
} from "../desktop/internal-sheet";
import type { Generation, Snapshot } from "../desktop/service";

export function ProductPDF({
  catalog: c,
  item,
  fix,
}: {
  catalog: Snapshot;
  item: Snapshot["articles"][number];
  fix: (tab: string, id?: string) => void;
}) {
  const en = c.locale === "en",
    t = (fr: string, english: string) => (en ? english : fr);
  const [open, show] = useState(false),
    [busy, wait] = useState(false),
    [message, status] = useState(""),
    [log, list] = useState<Generation[]>([]);
  const [options, set] = useState({
    lang: c.locale,
    mode: "standard" as Publication["mode"],
    layout: "detail" as Publication["layout"],
    illustration: "auto" as NonNullable<SheetRequest["illustration"]>,
    confirmed: false,
  });
  function update(patch: Partial<typeof options>) {
    set({ ...options, confirmed: false, ...patch });
    status("");
  }
  const refresh = () =>
    window.gear
      .generations()
      .then(list)
      .catch(() => status(t("Journal indisponible", "History unavailable")));
  const button = (
    <button
      aria-expanded={open}
      onClick={() => {
        if (!open) void refresh();
        show(!open);
      }}
    >
      {t("Fiche produit PDF", "Product PDF")} · R{item.revision}
    </button>
  );
  if (!open) return button;
  const { mode, layout, illustration, confirmed, lang } = options;
  const imageId =
    illustration !== "none" &&
    item.image?.rights === "allowed" &&
    c.thumbnails?.[item.image.id]
      ? item.image.id
      : "";
  const publication = { mode, layout, confirmed, imageId };
  const request = {
    lang,
    illustration,
    publication,
    token: c.token,
    revision: item.revision!,
  };
  const sheet = internalSheet(c, item.id, request);
  const ready = publishable(sheet, publication);
  const labels: Record<string, string> = {
    saved: t("PDF enregistré", "PDF saved"),
    cancelled: t("Annulé", "Cancelled"),
    failed: t("Échec de génération", "Generation failed"),
    blocked: t("Publication bloquée", "Publication blocked"),
    started: t("Génération non terminée", "Generation unfinished"),
    stale: t(
      "Fiche modifiée. Actualisez l’aperçu.",
      "Item changed. Refresh preview.",
    ),
  };
  async function save() {
    wait(true);
    status("");
    try {
      status(labels[await window.gear.internalPDF(request)]);
    } catch {
      status(labels.failed);
    } finally {
      wait(false);
      void refresh();
    }
  }
  return (
    <div className="proof">
      {button}
      <fieldset disabled={busy}>
        <label>
          {t("Langue publique", "Publication language")}
          <select
            value={lang}
            onChange={(e) => update({ lang: e.target.value as typeof lang })}
          >
            <option value="fr">FR</option>
            <option value="en">EN</option>
          </select>
        </label>
        <label>
          {t("Modèle A4", "A4 layout")}
          <select
            value={layout}
            onChange={(e) =>
              update({ layout: e.target.value as typeof layout })
            }
          >
            <option value="detail">{t("Détaillé", "Detailed")}</option>
            <option value="summary">{t("Synthétique", "Summary")}</option>
          </select>
        </label>
        <label>
          {t("Traductions", "Translations")}
          <select
            value={mode}
            onChange={(e) => update({ mode: e.target.value as typeof mode })}
          >
            <option value="standard">Standard</option>
            <option value="strict">Strict</option>
          </select>
        </label>
        <label>
          {t("Image publique", "Public image")}
          <select
            value={illustration}
            onChange={(e) =>
              update({ illustration: e.target.value as typeof illustration })
            }
          >
            <option value="auto">{t("Facultative", "Optional")}</option>
            <option value="required">{t("Obligatoire", "Required")}</option>
            <option value="none">
              {t("Sans illustration", "Without image")}
            </option>
          </select>
        </label>
      </fieldset>
      <p>
        {t("Complétude", "Completeness")} {sheet.completion.complete}/
        {sheet.completion.total} · {t("Valeurs à vérifier", "Values to check")}{" "}
        {sheet.checks.length} · {sheet.status}
        {!imageId && t(" · Sans illustration", " · Without image")}
      </p>
      {sheet.blockers.map((b, i) => (
        <p key={i}>
          <button disabled={busy} onClick={() => fix(b.tab, b.property)}>
            {b.message} → {t("Corriger", "Fix")}
          </button>
        </p>
      ))}
      {!!sheet.fallback.length && (
        <div>
          <p>
            {mode === "strict"
              ? t("Traductions bloquantes", "Blocking translations")
              : t("Repli en français", "French fallback")}{" "}
            · {sheet.fallback.join(", ")}
          </p>
          <button disabled={busy} onClick={() => fix("identity")}>
            Identification
          </button>{" "}
          <button disabled={busy} onClick={() => fix("description")}>
            {t("Présentation", "Presentation")}
          </button>
          {mode === "standard" && (
            <label>
              <input
                type="checkbox"
                disabled={busy}
                checked={confirmed}
                onChange={(e) => update({ confirmed: e.target.checked })}
              />
              {t("Confirmer le repli français", "Confirm French fallback")}
            </label>
          )}
        </div>
      )}
      <button className="primary" disabled={!ready || busy} onClick={save}>
        {busy ? "…" : t("Enregistrer la fiche publique", "Save public sheet")}
      </button>{" "}
      <span role="status">{message}</span>
      {ready && (
        <iframe
          sandbox=""
          title={t("Aperçu PDF public", "Public PDF preview")}
          style={{
            width: "100%",
            height: "52vh",
            border: 0,
            background: "white",
            marginTop: 12,
          }}
          srcDoc={sheetHTML(sheet)}
        />
      )}
      <details
        onToggle={(e) => {
          if (e.currentTarget.open) void refresh();
        }}
      >
        <summary>
          {t("Dernières générations PDF", "Recent PDF generations")}
        </summary>
        {log.map((g, i) => (
          <p key={i}>
            {new Date(g.date).toLocaleString(c.locale)} · R{g.revision} ·{" "}
            {g.lang.toUpperCase()} · {g.template} ·{" "}
            {g.audience === "public" ? "Public" : t("Interne", "Internal")} ·{" "}
            {labels[g.result]}
          </p>
        ))}
      </details>
    </div>
  );
}
