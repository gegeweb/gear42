import React, { useState } from "react";
import type { Photo } from "../desktop/service";

export function MainImage({
  photo,
  src,
  edit,
  change,
  en,
}: {
  photo?: Photo | null;
  src?: string;
  edit: boolean;
  change: (p: Photo | null, thumbnail?: string) => void;
  en: boolean;
}) {
  const t = (fr: string, english: string) => (en ? english : fr);
  const [error, fail] = useState(false);
  const rights = {
    allowed: t("Diffusion autorisée", "Publication allowed"),
    unknown: t("Droits à confirmer", "Unconfirmed rights"),
    denied: t("Diffusion interdite", "Publication forbidden"),
  };
  async function pick() {
    fail(false);
    try {
      const selection = await window.gear.chooseImage();
      if (selection) change(selection.photo, selection.thumbnail);
    } catch {
      fail(true);
    }
  }
  return (
    <fieldset className="photo-editor">
      <legend>{t("Image principale", "Main image")}</legend>
      {src && <img alt={t("Image principale", "Main image")} src={src} />}
      {!photo
        ? t("Sans image", "Without image")
        : !src
          ? t("Image indisponible", "Image unavailable")
          : null}
      {edit && (
        <button type="button" onClick={pick}>
          {photo
            ? t("Remplacer l’image", "Replace image")
            : t("Choisir une image", "Choose image")}
        </button>
      )}
      {error && (
        <span role="alert">
          {t(
            "Image illisible. JPEG ou PNG, 16 Mio maximum.",
            "Cannot read image. JPEG or PNG up to 16 MiB.",
          )}
        </span>
      )}
      {photo &&
        (edit ? (
          <>
            <button type="button" onClick={() => change(null)}>
              {t("Retirer l’image", "Remove image")}
            </button>
            <label>
              Source
              <input
                aria-label={t("Source de l’image", "Image source")}
                maxLength={500}
                value={photo.source}
                onChange={(e) => change({ ...photo, source: e.target.value })}
              />
            </label>
            <label>
              {t("Crédit", "Credit")}
              <input
                maxLength={500}
                value={photo.credit}
                onChange={(e) => change({ ...photo, credit: e.target.value })}
              />
            </label>
            <label>
              {t("Diffusion", "Publication")}
              <select
                aria-label={t("Diffusion", "Publication")}
                value={photo.rights}
                onChange={(e) =>
                  change({
                    ...photo,
                    rights: e.target.value as Photo["rights"],
                  })
                }
              >
                {Object.entries(rights).map(([v, s]) => (
                  <option key={v} value={v}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : (
          <span>
            {[photo.source, photo.credit, rights[photo.rights]]
              .filter(Boolean)
              .join(" · ")}
          </span>
        ))}
      {photo && (
        <details>
          <summary>SHA-256</summary>
          {photo.hash}
        </details>
      )}
    </fieldset>
  );
}
