import React, { useState } from "react";
import { generate, ordered, pathLabel } from "../desktop/directory";
import type { CopyPart, Snapshot } from "../desktop/service";
import { kinds } from "./freight";
import "./catalog-items.css";

export function NewArticle({
  catalog: c,
  family,
  source,
  done,
  cancel,
}: {
  catalog: Snapshot;
  family: string;
  source?: Snapshot["articles"][number];
  done: (next: Snapshot, id: string) => void;
  cancel: () => void;
}) {
  const en = c.locale === "en",
    t = (fr: string, english: string) => (en ? english : fr);
  const dir = c.directory,
    original = source?.identification;
  const [name, rename] = useState(source?.name ?? ""),
    [parent, choose] = useState(source?.family_id ?? family),
    [brand, setBrand] = useState(original?.brandId ?? ""),
    [model, setModel] = useState(original?.model ?? ""),
    [kind, setKind] = useState(original?.kind ?? 0),
    [manual, setManual] = useState<string | null>(null),
    [copy, setCopy] = useState<CopyPart[]>([
      "classification",
      "measures",
      "technical",
      "short",
      "detail",
      "uses",
    ]),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const families = ordered(dir.family, en);
  const parts: Record<CopyPart, string> = {
    classification: t(
      "Familles secondaires et mots-clés",
      "Secondary families and keywords",
    ),
    technical: t(
      "Propriétés techniques et règles locales",
      "Technical properties and local rules",
    ),
    measures: t(
      "Dimensions, poids et impédance",
      "Dimensions, weight and impedance",
    ),
    translation: t("Désignation anglaise", "English name"),
    short: t("Description courte", "Short description"),
    detail: t("Description détaillée", "Detailed description"),
    uses: t("Applications et usages", "Applications and uses"),
    note: t("Commentaire interne", "Internal note"),
  };
  const available = (key: CopyPart) =>
    key !== "measures" || (kind !== 4 && original?.kind !== 4);
  let preview = "",
    missing = "";
  try {
    preview = generate(dir.mask[0].name, {
      ref: c.nextReference,
      model,
      brand: dir.brand.find((b) => b.id === brand)?.short ?? "",
      family: families.find((f) => f.id === parent)?.short ?? "",
    });
  } catch (e) {
    missing = (e as Error).message;
  }
  const code = manual ?? preview;
  const normalized = (v: string) => v.trim().normalize("NFC");
  const collision = c.articles.some((a) =>
    [a.code, ...a.identification!.history].some(
      (v) => normalized(v) === normalized(code),
    ),
  );
  const stale =
    source &&
    c.articles.find((a) => a.id === source.id)?.revision !== source.revision;
  const message = stale
    ? t(
        "La fiche source a changé. Relancez la duplication.",
        "Source changed. Restart duplication.",
      )
    : collision
      ? t(
          "Code déjà réservé. Saisissez un autre code.",
          "Code already reserved. Enter another code.",
        )
      : missing && manual === null
        ? t(
            "Complétez le composant ou saisissez le code manuellement.",
            "Complete the component or enter a code manually.",
          ) +
          " {" +
          missing +
          "}"
        : error;
  const blocked =
    busy ||
    !name.trim() ||
    !families.some((f) => f.id === parent) ||
    !code.trim() ||
    collision ||
    stale;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (blocked) return;
    wait(true);
    try {
      const result = await window.gear.articleAction({
        catalog: c.id,
        type: "create",
        name,
        family: parent,
        brand,
        model,
        kind,
        code,
        automatic: manual === null,
        source: source
          ? {
              id: source.id,
              revision: source.revision!,
              copy: copy.filter(available),
            }
          : undefined,
      });
      done(result.catalog, result.created!);
    } catch {
      fail(
        t(
          "Création refusée. Vérifiez le code, la famille et les données à reprendre.",
          "Creation failed. Check the code, family and copied data.",
        ),
      );
      wait(false);
    }
  }
  return (
    <form className="new-item" onSubmit={submit} onChange={() => fail("")}>
      <h2>
        {source
          ? t("Dupliquer", "Duplicate") + " · " + source.code
          : t("Nouvel article", "New item")}
      </h2>
      <small>
        {t(
          "Brouillon · Référence interne attribuée à l’enregistrement",
          "Draft · Internal reference assigned on save",
        )}
      </small>
      <label>
        {t("Désignation française", "French name")} *
        <input
          required
          autoFocus
          maxLength={120}
          value={name}
          onChange={(e) => rename(e.target.value)}
        />
      </label>
      <div className="item-pair">
        <label>
          {t("Famille principale", "Primary family")} *
          <select
            required
            value={parent}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">
              {t("Choisir une famille", "Choose a family")}
            </option>
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {pathLabel(families, f.id, en)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Nature", "Item type")}
          <select value={kind} onChange={(e) => setKind(+e.target.value)}>
            {kinds.map((k, i) => (
              <option value={i} key={i}>
                {k[+en]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Marque", "Brand")}
          <select value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="">—</option>
            {dir.brand.map((b) => (
              <option value={b.id} key={b.id}>
                {b.name}
                {b.short ? " · " + b.short : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Modèle", "Model")}
          <input value={model} onChange={(e) => setModel(e.target.value)} />
        </label>
      </div>
      <label>
        {t("Code article", "Item code")} *
        <div className="item-code">
          <input
            required
            value={code}
            onChange={(e) => setManual(e.target.value)}
          />
          <button
            type="button"
            disabled={manual === null}
            onClick={() => setManual(null)}
          >
            {t("Régénérer", "Regenerate")}
          </button>
        </div>
      </label>
      <small>
        {manual === null
          ? t("Aperçu", "Preview")
          : t("Saisie manuelle", "Manual entry")}{" "}
        · {dir.mask[0].name}
      </small>
      {source && (
        <fieldset>
          <legend>{t("Données à reprendre", "Copy from source")}</legend>
          {(Object.keys(parts) as CopyPart[]).filter(available).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={copy.includes(key)}
                onChange={(e) =>
                  setCopy(
                    e.target.checked
                      ? [...copy, key]
                      : copy.filter((v) => v !== key),
                  )
                }
              />
              {parts[key]}
            </label>
          ))}
          <small>
            {t(
              "Nouveaux identifiants. SKU, références externes, symboles, validations et historique exclus.",
              "New identifiers. SKUs, external references, symbols, approvals and history excluded.",
            )}
          </small>
        </fieldset>
      )}
      {!families.length && (
        <p>
          {t(
            "Créez une famille dans Référentiels.",
            "Create a family in Directories.",
          )}
        </p>
      )}
      {message && <small role="alert">{message}</small>}
      <div className="item-actions">
        <button type="button" disabled={busy} onClick={cancel}>
          {t("Annuler", "Cancel")}
        </button>
        <button className="primary" disabled={blocked}>
          {t("Créer et ouvrir", "Create and open")}
        </button>
      </div>
    </form>
  );
}
