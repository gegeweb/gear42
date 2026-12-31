import React, { useState } from "react";
import type { Snapshot } from "../desktop/service";
import type { CsvImportPlan } from "../desktop/catalog-csv";
import "./catalog-csv.css";

export function CatalogCSV({
  catalog,
  close,
  saved,
}: {
  catalog: Snapshot;
  close: () => void;
  saved: (next: Snapshot) => void;
}) {
  const en = catalog.locale === "en";
  const t = (fr: string, english: string) => (en ? english : fr);
  const [file, setFile] = useState("");
  const [plan, setPlan] = useState<CsvImportPlan>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const labels: Record<string, string> = {
    create: t("Création", "Create"),
    update: t("Modification", "Update"),
    unchanged: t("Sans changement", "Unchanged"),
    duplicate: t("Doublon", "Duplicate"),
    conflict: t("Conflit", "Conflict"),
    invalid: t("Rejetée", "Rejected"),
  };
  const counts =
    plan?.rows.reduce<Record<string, number>>((result, row) => {
      result[row.action] = (result[row.action] ?? 0) + 1;
      return result;
    }, {}) ?? {};

  async function choose() {
    setError("");
    setNotice("");
    try {
      const selected = await window.gear.chooseCsv();
      if (!selected) return;
      const preview = await window.gear.previewCsv(selected.source);
      setFile(selected.name);
      setPlan(preview);
    } catch {
      setPlan(undefined);
      setFile("");
      setError(
        t(
          "Lecture ou format CSV invalide.",
          "Could not read or parse the CSV file.",
        ),
      );
    }
  }

  async function save(content: string, warnings: string[]) {
    if (
      warnings.length &&
      !confirm(
        t(
          "Le CSV ne représente pas toutes les données du catalogue :\n\n",
          "The CSV does not represent all catalog data:\n\n",
        ) +
          warnings.join("\n") +
          "\n\n" +
          t("Continuer l’export ?", "Continue with export?"),
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const didSave = await window.gear.saveCsv(content);
      if (didSave) setNotice(t("CSV enregistré.", "CSV saved."));
    } catch {
      setError(
        t("Écriture du CSV impossible.", "Could not write the CSV file."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function exportCatalog() {
    setBusy(true);
    setError("");
    try {
      const result = await window.gear.exportCsv();
      await save(result.content, result.warnings);
    } catch {
      setError(t("Export CSV impossible.", "Could not export the CSV file."));
    } finally {
      setBusy(false);
    }
  }

  async function template() {
    setBusy(true);
    setError("");
    try {
      const content = await window.gear.templateCsv();
      await save(content, []);
    } catch {
      setError(
        t("Création du modèle impossible.", "Could not create the template."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function apply() {
    if (!plan) return;
    const applicable = (counts.create ?? 0) + (counts.update ?? 0);
    if (
      !applicable ||
      !confirm(
        t(
          "Appliquer " +
            applicable +
            " ligne(s) valide(s) ? Les lignes rejetées, en conflit ou en doublon seront ignorées. Les cellules vides conservent les valeurs.",
          "Apply " +
            applicable +
            " valid row(s)? Rejected, conflicting and duplicate rows will be skipped. Empty cells preserve values.",
        ),
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const result = await window.gear.importCsv(plan);
      saved(result.catalog);
      setPlan(undefined);
      setFile("");
      setNotice(
        t(
          "Import enregistré · " +
            result.created +
            " création(s), " +
            result.updated +
            " modification(s), " +
            result.skipped +
            " ligne(s) ignorée(s).",
          "Import saved · " +
            result.created +
            " created, " +
            result.updated +
            " updated, " +
            result.skipped +
            " skipped.",
        ),
      );
    } catch {
      setError(
        t(
          "Import refusé : le catalogue a changé ou une ligne ne satisfait plus ses contrôles. Rechargez le fichier pour revoir l’aperçu.",
          "Import rejected: the catalog changed or a row no longer passes validation. Reload the file to review the preview.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="catalog-csv">
      <h2>{t("Échanges CSV UTF-8", "CSV UTF-8 exchange")}</h2>
      <p>
        {t(
          "Une ligne par article. Les colonnes reconnues sont code, name, family_id, brand_id, kind, model, sku, translation, impedance_ohm, net_kg, property:<UUID>, property_en:<UUID> et unit:<UUID>.",
          "One row per item. Supported columns are code, name, family_id, brand_id, kind, model, sku, translation, impedance_ohm, net_kg, property:<UUID>, property_en:<UUID> and unit:<UUID>.",
        )}
      </p>
      <p>
        {t(
          "Les identifiants de famille, marque, propriété, option et unité appartiennent à ce catalogue. Une cellule vide conserve la valeur actuelle. Les images, descriptions, relations, règles locales et propriétés multiples ne sont pas échangées.",
          "Family, brand, property, option and unit IDs belong to this catalog. Empty cells preserve current values. Images, descriptions, relationships, local rules and multiple properties are not exchanged.",
        )}
      </p>
      <div className="csv-actions">
        <button disabled={busy} onClick={() => void choose()}>
          {t("Choisir un CSV et prévisualiser", "Choose CSV and preview")}
        </button>
        <button disabled={busy} onClick={() => void exportCatalog()}>
          {t("Exporter le catalogue", "Export catalog")}
        </button>
        <button disabled={busy} onClick={() => void template()}>
          {t("Télécharger le modèle fictif", "Save fictional template")}
        </button>
      </div>
      {file && (
        <h3>
          {t("Aperçu", "Preview")} · {file}
        </h3>
      )}
      {plan && (
        <>
          <div className="csv-counts">
            {Object.entries(counts).map(([key, value]) => (
              <span key={key}>
                {labels[key]} · {value}
              </span>
            ))}
          </div>
          {plan.warnings.map((warning) => (
            <p className="csv-warning" key={warning}>
              {warning}
            </p>
          ))}
          <div className="csv-preview">
            <table>
              <thead>
                <tr>
                  <th>{t("Ligne", "Row")}</th>
                  <th>{t("Code", "Code")}</th>
                  <th>{t("Action", "Action")}</th>
                  <th>{t("Détail", "Details")}</th>
                </tr>
              </thead>
              <tbody>
                {plan.rows.map((row) => (
                  <tr key={row.line}>
                    <td>{row.line}</td>
                    <td>{row.code}</td>
                    <td>{labels[row.action]}</td>
                    <td>
                      {row.messages.join(" · ") ||
                        row.changes.map((c) => c.field).join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            className="primary"
            disabled={busy || !(counts.create || counts.update)}
            onClick={() => void apply()}
          >
            {t("Appliquer les lignes valides", "Apply valid rows")}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <div className="csv-footer">
        <button onClick={close}>{t("Fermer", "Close")}</button>
      </div>
    </section>
  );
}
