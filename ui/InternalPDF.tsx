import React, { useState } from "react";
import { internalSheet, sheetHTML } from "../desktop/internal-sheet";
import type { Snapshot, Locale } from "../desktop/service";

export function InternalPDF({
  catalog: c,
  item,
}: {
  catalog: Snapshot;
  item: Snapshot["articles"][number];
}) {
  const [open, show] = useState(false),
    [lang, language] = useState<Locale>(c.locale),
    [busy, wait] = useState(false),
    [message, status] = useState("");
  const t = (fr: string, en: string) => (c.locale === "en" ? en : fr);
  const [illustration, mode] = useState<"auto" | "required" | "none">("auto");
  const available =
    item.image?.rights === "allowed" && c.thumbnails?.[item.image.id];
  const blocked = !available && illustration === "required";
  const request = {
    illustration,
    revision: item.revision!,
    token: c.token,
    lang,
  };
  async function save() {
    wait(true);
    status("");
    try {
      const result = await window.gear.internalPDF(request);
      status(
        {
          blocked: t("Publication impossible", "Publication blocked"),
          saved: t("PDF interne enregistré", "Internal PDF saved"),
          cancelled: "",
          stale: t(
            "Fiche modifiée. Actualisez l’aperçu.",
            "Item changed. Refresh preview.",
          ),
          failed: t("Échec de création du PDF", "Could not create PDF"),
        }[result],
      );
    } catch {
      status(t("Export impossible", "Cannot export"));
    } finally {
      wait(false);
    }
  }
  return (
    <div style={{ margin: "12px 0" }}>
      <button aria-expanded={open} onClick={() => show(!open)}>
        {t("PDF interne · Brouillon", "Internal PDF · Draft")} · R
        {item.revision}
      </button>
      {open && (
        <>
          <select
            aria-label={t("Langue du PDF", "PDF language")}
            value={lang}
            disabled={busy}
            onChange={(ev) => {
              language(ev.target.value as Locale);
              status("");
            }}
          >
            <option value="fr">FR</option>
            <option value="en">EN</option>
          </select>
          <select
            aria-label={t("Illustration PDF", "PDF illustration")}
            value={illustration}
            disabled={busy}
            onChange={(e) => {
              mode(e.target.value as typeof illustration);
              status("");
            }}
          >
            <option value="auto">
              {t("Image facultative", "Optional image")}
            </option>
            <option value="required">
              {t("Image obligatoire", "Required image")}
            </option>
            <option value="none">
              {t("Sans illustration", "Without image")}
            </option>
          </select>
          {!available && illustration !== "none" && (
            <p role="status">
              {blocked
                ? t(
                    "Une image disponible et autorisée est obligatoire.",
                    "An available authorized image is required.",
                  )
                : t("PDF sans illustration", "PDF without image")}
            </p>
          )}
          <button disabled={busy || blocked} onClick={save}>
            {busy ? "…" : t("Enregistrer le PDF interne", "Save internal PDF")}
          </button>{" "}
          <small role="status">{message}</small>
          {!blocked && (
            <iframe
              title={t("Aperçu interne", "Internal preview")}
              sandbox=""
              style={{
                width: "100%",
                height: "50vh",
                background: "white",
                border: 0,
                marginTop: 8,
              }}
              srcDoc={sheetHTML(internalSheet(c, item.id, request))}
            />
          )}
        </>
      )}
    </div>
  );
}
