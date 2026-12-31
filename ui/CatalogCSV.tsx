import React, { useEffect, useState } from "react";
import type { Snapshot } from "../desktop/service";
import type { CsvImportPlan, CsvTable } from "../desktop/catalog-csv";
import {
  parseBrowserCsv as parseCsv,
  writeBrowserCsv as writeCsv,
} from "./csv-codec";
import type { CompleteXlsxPlan } from "../desktop/catalog-xlsx";
import "./catalog-csv.css";

type SupplierMapping = { alias: string; target: string };
type SupplierProfile = {
  version: 1;
  name: string;
  delimiter: "auto" | "," | ";";
  mappings: SupplierMapping[];
};
const normalizeHeader = (value: string) =>
  value.trim().normalize("NFC").toLocaleLowerCase();

export function CatalogCSV({
  catalog,
  close,
  saved,
  initialTask,
}: {
  catalog: Snapshot;
  close: () => void;
  saved: (next: Snapshot) => void;
  initialTask?: "import-csv" | "import-xlsx" | "export-csv" | "export-xlsx";
}) {
  const en = catalog.locale === "en";
  const t = (fr: string, english: string) => (en ? english : fr);
  const [file, setFile] = useState("");
  const [plan, setPlan] = useState<CsvImportPlan | CompleteXlsxPlan>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [supplierInput, setSupplierInput] = useState<{
    name: string;
    source: string;
    table: CsvTable;
  }>();
  const [supplierDelimiter, setSupplierDelimiter] =
    useState<SupplierProfile["delimiter"]>("auto");
  const [supplierProfiles, setSupplierProfiles] = useState<SupplierProfile[]>(
    [],
  );
  const [supplierName, setSupplierName] = useState("");
  const [supplierMappings, setSupplierMappings] = useState<SupplierMapping[]>(
    [],
  );
  const [supplierTargets, setSupplierTargets] = useState<string[]>([]);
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
  const csvPlan = plan && !("profile" in plan) ? plan : undefined;

  useEffect(() => {
    try {
      const value = JSON.parse(
        localStorage.getItem("gear42.supplierProfiles." + catalog.id) ?? "[]",
      );
      if (Array.isArray(value))
        setSupplierProfiles(
          value.filter(
            (profile) =>
              profile?.version === 1 &&
              typeof profile.name === "string" &&
              profile.name.length <= 120 &&
              ["auto", ",", ";"].includes(profile.delimiter) &&
              Array.isArray(profile.mappings) &&
              profile.mappings.length <= 200 &&
              profile.mappings.every(
                (mapping: SupplierMapping) =>
                  mapping &&
                  typeof mapping.alias === "string" &&
                  mapping.alias.length <= 500 &&
                  typeof mapping.target === "string",
              ),
          ),
        );
    } catch {
      setSupplierProfiles([]);
    }
  }, [catalog.id]);

  async function chooseSupplier() {
    setError("");
    setNotice("");
    try {
      const selected = await window.gear.chooseCsv();
      if (!selected) return;
      const table = parseCsv(selected.source);
      const template = parseCsv((await window.gear.exportCsv()).content);
      setSupplierTargets(template.headers);
      const matching = supplierProfiles.find((profile) =>
        profile.mappings.some((mapping) =>
          mapping.alias
            .split("|")
            .map(normalizeHeader)
            .some((alias) =>
              table.headers.some((header) => normalizeHeader(header) === alias),
            ),
        ),
      );
      const parsedTable =
        matching?.delimiter && matching.delimiter !== "auto"
          ? parseCsv(selected.source, matching.delimiter)
          : table;
      setSupplierInput({
        name: selected.name,
        source: selected.source,
        table: parsedTable,
      });
      setSupplierName(matching?.name ?? "");
      setSupplierDelimiter(matching?.delimiter ?? "auto");
      setSupplierMappings(
        matching?.mappings ??
          parsedTable.headers.map((header) => ({
            alias: header,
            target:
              template.headers.find(
                (target) => normalizeHeader(target) === normalizeHeader(header),
              ) ?? "",
          })),
      );
      setPlan(undefined);
      setFile(selected.name);
    } catch {
      setSupplierInput(undefined);
      setError(
        t("Fichier fournisseur CSV invalide.", "Invalid supplier CSV file."),
      );
    }
  }

  function selectSupplierProfile(name: string) {
    setSupplierName(name);
    const profile = supplierProfiles.find((entry) => entry.name === name);
    if (profile) {
      setSupplierMappings(profile.mappings.map((mapping) => ({ ...mapping })));
      setSupplierDelimiter(profile.delimiter);
      if (supplierInput)
        setSupplierInput({
          ...supplierInput,
          table: parseCsv(
            supplierInput.source,
            profile.delimiter === "auto" ? undefined : profile.delimiter,
          ),
        });
    }
  }

  function saveSupplierProfile() {
    if (
      !supplierName.trim() ||
      supplierName.length > 120 ||
      !supplierMappings.some((mapping) => mapping.target === "code") ||
      supplierMappings.some(
        (mapping) =>
          mapping.alias.length > 500 ||
          (mapping.target && !supplierTargets.includes(mapping.target)),
      ) ||
      new Set(
        supplierMappings
          .filter((mapping) => mapping.target)
          .map((mapping) => mapping.target),
      ).size !== supplierMappings.filter((mapping) => mapping.target).length
    ) {
      setError(
        t(
          "Le profil doit avoir un nom, une colonne code et des correspondances uniques.",
          "Profile needs a name, a code column and unique mappings.",
        ),
      );
      return;
    }
    const profile: SupplierProfile = {
      version: 1,
      name: supplierName.trim(),
      delimiter: supplierDelimiter,
      mappings: supplierMappings
        .filter((mapping) => mapping.target)
        .map((mapping) => ({
          alias: mapping.alias.trim(),
          target: mapping.target,
        })),
    };
    const next = [
      ...supplierProfiles.filter((entry) => entry.name !== profile.name),
      profile,
    ];
    try {
      localStorage.setItem(
        "gear42.supplierProfiles." + catalog.id,
        JSON.stringify(next),
      );
      setSupplierProfiles(next);
      setNotice(
        t(
          "Profil fournisseur enregistré sur cet appareil.",
          "Supplier profile saved on this device.",
        ),
      );
      setError("");
    } catch {
      setError(
        t(
          "Stockage local indisponible pour ce profil.",
          "Local storage is unavailable for this profile.",
        ),
      );
    }
  }

  async function previewSupplier() {
    if (!supplierInput) return;
    setError("");
    try {
      const columns = new Map<string, number>();
      for (const mapping of supplierMappings) {
        if (!mapping.target) continue;
        const aliases = mapping.alias
          .split("|")
          .map(normalizeHeader)
          .filter(Boolean);
        const index = supplierInput.table.headers.findIndex((header) =>
          aliases.includes(normalizeHeader(header)),
        );
        if (index >= 0) columns.set(mapping.target, index);
      }
      if (!columns.has("code"))
        throw Error("Supplier profile did not map a code column");
      const headers = supplierTargets.filter((header) => columns.has(header));
      const source = writeCsv({
        headers,
        rows: supplierInput.table.rows.map((row) =>
          headers.map((header) => row[columns.get(header)!] ?? ""),
        ),
      });
      const preview = await window.gear.previewCsv(source);
      const lineMap = Object.fromEntries(
        preview.rows.map((row) => [String(row.line), row.line]),
      );
      setPlan({
        ...preview,
        supplier: {
          profile: supplierName.trim(),
          source: supplierInput.name,
          lines: lineMap,
        },
        approved: Object.fromEntries(
          preview.rows.map((row) => [
            String(row.line),
            row.changes.map((change) => change.field),
          ]),
        ),
        overrides: {},
      });
      setFile(supplierInput.name);
    } catch (failure) {
      setPlan(undefined);
      setError(
        failure instanceof Error
          ? failure.message
          : t(
              "Impossible de prévisualiser le fichier fournisseur.",
              "Could not preview supplier file.",
            ),
      );
    }
  }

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

  async function chooseXlsx() {
    setError("");
    setNotice("");
    try {
      const selected = await window.gear.chooseXlsx();
      if (!selected) return;
      const preview = await window.gear.previewXlsx(selected.bytes);
      setFile(selected.name);
      setPlan(preview);
    } catch (error) {
      setPlan(undefined);
      setFile("");
      setError(
        error instanceof Error &&
          error.message.includes("Complete XLSX import is not available yet")
          ? t(
              "Ce classeur complet est valide, mais son import n’est pas encore disponible. L’import XLSX actuel accepte le profil simple.",
              "This complete workbook is valid, but full import is not available yet. Current XLSX import accepts the simple profile.",
            )
          : t(
              "Classeur XLSX invalide ou non pris en charge.",
              "Invalid or unsupported XLSX workbook.",
            ),
      );
    }
  }

  async function chooseCsvBundle() {
    setError("");
    setNotice("");
    try {
      const selected = await window.gear.chooseCsvBundle();
      if (!selected) return;
      setPlan(await window.gear.previewCompleteCsvBundle(selected.files));
      setFile(selected.name);
    } catch {
      setPlan(undefined);
      setFile("");
      setError(
        t(
          "Ensemble CSV incomplet ou invalide.",
          "Incomplete or invalid CSV bundle.",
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

  async function exportXlsx() {
    setBusy(true);
    setError("");
    try {
      const result = await window.gear.exportXlsx();
      if (
        result.warnings.length &&
        !confirm(
          t(
            "Le classeur ne représente pas toutes les données :\n\n",
            "The workbook does not represent all catalog data:\n\n",
          ) +
            result.warnings.join("\n") +
            "\n\n" +
            t("Continuer l’export ?", "Continue with export?"),
        )
      )
        return;
      if (await window.gear.saveXlsx(result.bytes))
        setNotice(t("Classeur XLSX enregistré.", "XLSX workbook saved."));
    } catch {
      setError(
        t("Export XLSX impossible.", "Could not export the XLSX workbook."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function exportCompleteXlsx() {
    setBusy(true);
    setError("");
    try {
      const bytes = await window.gear.exportCompleteXlsx();
      const allowed = confirm(
        t(
          "Le classeur complet comprend les fiches, réponses, textes publics et références d’image. Les notes privées, preuves et fichiers image ne sont pas inclus. Continuer ?",
          "The complete workbook includes items, answers, public text and image references. Private notes, proofs and image files are excluded. Continue?",
        ),
      );
      if (allowed && (await window.gear.saveXlsx(bytes)))
        setNotice(
          t(
            "Classeur complet XLSX enregistré.",
            "Complete XLSX workbook saved.",
          ),
        );
    } catch {
      setError(
        t(
          "Export complet XLSX impossible.",
          "Could not export the complete XLSX workbook.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  async function exportCompleteCsvBundle() {
    setBusy(true);
    setError("");
    try {
      const files = await window.gear.exportCompleteCsvBundle();
      if (
        !confirm(
          t(
            "L’ensemble CSV complet exclut les notes privées, preuves et octets image. Un nouveau dossier sera créé dans le dossier choisi. Continuer ?",
            "The complete CSV bundle excludes private notes, proofs and image bytes. A new folder will be created in the selected directory. Continue?",
          ),
        )
      )
        return;
      if (await window.gear.saveCsvBundle(files))
        setNotice(
          t("Ensemble CSV complet enregistré.", "Complete CSV bundle saved."),
        );
    } catch {
      setError(
        t(
          "Export de l’ensemble CSV impossible.",
          "Could not export the CSV bundle.",
        ),
      );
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
    const applicable = plan.rows.reduce((total, row) => {
      if (row.action !== "create" && row.action !== "update") return total;
      const line = String(row.line);
      return (
        total +
        (row.changes.some(
          (change) =>
            !csvPlan?.approved ||
            (csvPlan.approved[line] ?? []).includes(change.field) ||
            csvPlan.dispositions?.[line]?.[change.field],
        )
          ? 1
          : 0)
      );
    }, 0);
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
      const result =
        "profile" in plan
          ? await window.gear.importXlsx(plan)
          : await window.gear.importCsv(plan);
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

  useEffect(() => {
    if (initialTask === "import-csv") void choose();
    else if (initialTask === "import-xlsx") void chooseXlsx();
    else if (initialTask === "export-csv") void exportCatalog();
    else if (initialTask === "export-xlsx") void exportXlsx();
  }, [initialTask]);

  return (
    <section className="catalog-csv">
      <h2>{t("Échanges CSV UTF-8 et XLSX", "CSV UTF-8 and XLSX exchange")}</h2>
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
      <p>
        {t(
          "Le classeur complet XLSX conserve les réponses complexes et les références d’image ; l’aperçu distingue les créations, modifications, conflits et valeurs protégées.",
          "The complete XLSX workbook preserves complex answers and image references; preview identifies creates, updates, conflicts and protected values.",
        )}
      </p>
      <p>
        {t(
          "Le format XLS binaire n’est pas pris en charge.",
          "Binary XLS files are not supported.",
        )}
      </p>
      <div className="csv-preview supplier-profile">
        <h3>{t("Profil fournisseur local", "Local supplier profile")}</h3>
        <p>
          {t(
            "Associez les colonnes du fournisseur aux champs du catalogue. Les profils restent sur cet appareil et sont propres à ce catalogue. Les valeurs importées restent à vérifier.",
            "Map supplier columns to catalog fields. Profiles stay on this device and are scoped to this catalog. Imported values remain pending review.",
          )}
        </p>
        <div className="csv-actions">
          <button disabled={busy} onClick={() => void chooseSupplier()}>
            {t("Choisir un fichier fournisseur CSV", "Choose supplier CSV")}
          </button>
          <select
            aria-label={t(
              "Profil fournisseur enregistré",
              "Saved supplier profile",
            )}
            value={
              supplierProfiles.some((profile) => profile.name === supplierName)
                ? supplierName
                : ""
            }
            onChange={(event) => selectSupplierProfile(event.target.value)}
          >
            <option value="">{t("Nouveau profil…", "New profile…")}</option>
            {supplierProfiles.map((profile) => (
              <option key={profile.name} value={profile.name}>
                {profile.name}
              </option>
            ))}
          </select>
          <input
            aria-label={t("Nom du profil", "Profile name")}
            value={supplierName}
            onChange={(event) => setSupplierName(event.target.value)}
            placeholder={t("Nom du profil", "Profile name")}
          />
          <select
            aria-label={t("Séparateur fournisseur", "Supplier delimiter")}
            value={supplierDelimiter}
            onChange={(event) => {
              const delimiter = event.target
                .value as SupplierProfile["delimiter"];
              setSupplierDelimiter(delimiter);
              if (supplierInput)
                setSupplierInput({
                  ...supplierInput,
                  table: parseCsv(
                    supplierInput.source,
                    delimiter === "auto" ? undefined : delimiter,
                  ),
                });
            }}
          >
            <option value="auto">{t("Détection auto", "Auto detect")}</option>
            <option value=",">,</option>
            <option value=";">;</option>
          </select>
        </div>
        {supplierInput && (
          <>
            <p>
              {supplierInput.name} · {supplierInput.table.rows.length}{" "}
              {t("lignes", "rows")}
            </p>
            <table>
              <thead>
                <tr>
                  <th>
                    {t(
                      "En-tête source (alias séparés par |)",
                      "Source header (aliases separated by |",
                    )}
                  </th>
                  <th>{t("Champ Gear42", "Gear42 field")}</th>
                </tr>
              </thead>
              <tbody>
                {supplierMappings.map((mapping, index) => (
                  <tr key={index}>
                    <td>
                      <input
                        aria-label={t("Alias source", "Source alias")}
                        value={mapping.alias}
                        onChange={(event) =>
                          setSupplierMappings((old) =>
                            old.map((entry, i) =>
                              i === index
                                ? { ...entry, alias: event.target.value }
                                : entry,
                            ),
                          )
                        }
                      />
                    </td>
                    <td>
                      <select
                        aria-label={t("Champ cible", "Target field")}
                        value={mapping.target}
                        onChange={(event) =>
                          setSupplierMappings((old) =>
                            old.map((entry, i) =>
                              i === index
                                ? { ...entry, target: event.target.value }
                                : entry,
                            ),
                          )
                        }
                      >
                        <option value="">{t("Ignorer", "Ignore")}</option>
                        {supplierTargets.map((target) => (
                          <option key={target} value={target}>
                            {target}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="csv-actions">
              <button disabled={busy} onClick={saveSupplierProfile}>
                {t("Enregistrer le profil", "Save profile")}
              </button>
              <button
                disabled={busy || !supplierName.trim()}
                onClick={() => void previewSupplier()}
              >
                {t("Prévisualiser l’enrichissement", "Preview enrichment")}
              </button>
            </div>
          </>
        )}
      </div>
      <div className="csv-actions">
        <button disabled={busy} onClick={() => void choose()}>
          {t("Choisir un CSV et prévisualiser", "Choose CSV and preview")}
        </button>
        <button disabled={busy} onClick={() => void chooseXlsx()}>
          {t("Choisir un XLSX et prévisualiser", "Choose XLSX and preview")}
        </button>
        <button disabled={busy} onClick={() => void chooseCsvBundle()}>
          {t(
            "Choisir un ensemble CSV et prévisualiser",
            "Choose CSV bundle and preview",
          )}
        </button>
        <button disabled={busy} onClick={() => void exportCatalog()}>
          {t("Exporter le catalogue", "Export catalog")}
        </button>
        <button disabled={busy} onClick={() => void exportXlsx()}>
          {t("Exporter en XLSX", "Export as XLSX")}
        </button>
        <button disabled={busy} onClick={() => void exportCompleteXlsx()}>
          {t("Exporter toutes les tables en XLSX", "Export all tables as XLSX")}
        </button>
        <button disabled={busy} onClick={() => void exportCompleteCsvBundle()}>
          {t("Exporter toutes les tables en CSV", "Export all tables as CSV")}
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
                {plan.rows.map((row) => {
                  const article = catalog.articles.find(
                    (item) => item.id === row.article,
                  );
                  return (
                    <tr key={row.line}>
                      <td>{row.line}</td>
                      <td>{row.code}</td>
                      <td>{labels[row.action]}</td>
                      <td>
                        {row.messages.join(" · ") ||
                          row.changes.map((change) => {
                            const selected =
                              !csvPlan?.approved ||
                              (
                                csvPlan.approved[String(row.line)] ?? []
                              ).includes(change.field);
                            const field = change.field;
                            const propertyId =
                              field.startsWith("property:") ||
                              field.startsWith("property_en:")
                                ? field.slice(field.indexOf(":") + 1)
                                : "";
                            const propertyAnswer = propertyId
                              ? article?.answers?.find(
                                  (answer) => answer.property === propertyId,
                                )
                              : undefined;
                            const oldValue =
                              field === "name"
                                ? (article?.name ?? "")
                                : field === "code"
                                  ? (article?.identification?.code ?? "")
                                  : field === "model"
                                    ? (article?.identification?.model ?? "")
                                    : field === "sku"
                                      ? (article?.identification?.sku ?? "")
                                      : field === "family_id"
                                        ? (article?.identification?.family ??
                                          "")
                                        : field === "brand_id"
                                          ? (article?.identification?.brandId ??
                                            "")
                                          : field === "kind"
                                            ? String(
                                                article?.identification?.kind ??
                                                  "",
                                              )
                                            : field === "translation"
                                              ? (article?.identification
                                                  ?.translation ?? "")
                                              : field === "impedance_ohm"
                                                ? article?.impedance === null ||
                                                  article?.impedance ===
                                                    undefined
                                                  ? ""
                                                  : String(article.impedance)
                                                : field === "net_kg"
                                                  ? article?.net_kg === null ||
                                                    article?.net_kg ===
                                                      undefined
                                                    ? ""
                                                    : String(article.net_kg)
                                                  : field.startsWith(
                                                        "property_en:",
                                                      )
                                                    ? (propertyAnswer?.cells[0]
                                                        ?.en ?? "")
                                                    : field.startsWith("unit:")
                                                      ? (propertyAnswer
                                                          ?.cells[0]?.unit ??
                                                        "")
                                                      : (propertyAnswer
                                                          ?.cells[0]?.text ??
                                                        "");
                            return (
                              <div key={field} className="supplier-change">
                                {csvPlan?.supplier && (
                                  <>
                                    <input
                                      aria-label={
                                        t("Inclure ", "Include ") + field
                                      }
                                      type="checkbox"
                                      checked={selected}
                                      onChange={(event) => {
                                        const line = String(row.line);
                                        const approved = event.target.checked
                                          ? [
                                              ...(csvPlan.approved?.[line] ??
                                                []),
                                              field,
                                            ]
                                          : (
                                              csvPlan.approved?.[line] ?? []
                                            ).filter(
                                              (value: string) =>
                                                value !== field,
                                            );
                                        const dispositions = {
                                          ...csvPlan.dispositions,
                                          [line]: {
                                            ...csvPlan.dispositions?.[line],
                                          },
                                        };
                                        if (event.target.checked)
                                          delete dispositions[line][field];
                                        else
                                          dispositions[line][field] = "defer";
                                        setPlan({
                                          ...csvPlan,
                                          approved: {
                                            ...csvPlan.approved,
                                            [line]: approved,
                                          },
                                          dispositions,
                                        });
                                      }}
                                    />
                                    {!selected && (
                                      <select
                                        aria-label={
                                          t("Décision ", "Decision ") + field
                                        }
                                        value={
                                          csvPlan.dispositions?.[
                                            String(row.line)
                                          ]?.[field] ?? "defer"
                                        }
                                        onChange={(event) =>
                                          setPlan({
                                            ...csvPlan,
                                            dispositions: {
                                              ...csvPlan.dispositions,
                                              [String(row.line)]: {
                                                ...csvPlan.dispositions?.[
                                                  String(row.line)
                                                ],
                                                [field]: event.target.value as
                                                  "reject" | "defer",
                                              },
                                            },
                                          })
                                        }
                                      >
                                        <option value="defer">
                                          {t("Différer", "Defer")}
                                        </option>
                                        <option value="reject">
                                          {t("Refuser", "Reject")}
                                        </option>
                                      </select>
                                    )}
                                  </>
                                )}
                                <strong>{field}</strong>
                                {oldValue ? ` · ${oldValue} → ` : " → "}
                                {csvPlan?.supplier ? (
                                  <input
                                    aria-label={
                                      t(
                                        "Valeur corrigée ",
                                        "Corrected value ",
                                      ) + field
                                    }
                                    value={
                                      csvPlan.overrides?.[String(row.line)]?.[
                                        field
                                      ] ?? change.value
                                    }
                                    onChange={(event) =>
                                      setPlan({
                                        ...csvPlan,
                                        overrides: {
                                          ...csvPlan.overrides,
                                          [String(row.line)]: {
                                            ...csvPlan.overrides?.[
                                              String(row.line)
                                            ],
                                            [field]: event.target.value,
                                          },
                                        },
                                      })
                                    }
                                  />
                                ) : (
                                  change.value
                                )}
                              </div>
                            );
                          })}
                      </td>
                    </tr>
                  );
                })}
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
