import {
  articleCode,
  ordered,
  pathLabel,
  blank,
  type Directory,
  type Entry,
} from "../desktop/directory";
import { kinds } from "./freight";
import React from "react";
import { reviews, lifecycle, type Identity, type Translate } from "./identity";
import "./identification.css";
function replace<T>(rows: T[], index: number, value: T) {
  return rows.map((row, i) => (i === index ? value : row));
}
function without<T>(rows: T[], index: number) {
  return rows.filter((_, i) => i !== index);
}
export function Identification({
  preview,
  directory,
  markGenerated,
  d,
  update,
  name,
  rename,
  t,
  review,
  catalogId,
  token,
  saved,
}: {
  preview?: React.ReactNode;
  directory: Directory;
  markGenerated: (v: boolean) => void;
  d: Identity;
  update: (d: Identity) => void;
  name: string;
  rename: (s: string) => void;
  t: Translate;
  review: boolean;
  catalogId: string;
  token: string;
  saved: (snapshot: import("../desktop/service").Snapshot) => void;
}) {
  const english = t("fr", "en") === "en";
  const families = ordered(directory.family, english);
  const has = (tags: string[], system: string) =>
    directory.keyword.some((k) => k.system === system && tags.includes(k.id));
  const [missing, setMissing] = React.useState("");
  const [query, search] = React.useState("");
  const [creation, setCreation] = React.useState<"brand" | "family" | null>(
    null,
  );
  const [entry, setEntry] = React.useState<Entry>(blank());
  const [creating, setCreating] = React.useState(false);
  const [creationError, setCreationError] = React.useState("");
  const patch = (part: Partial<Identity>) => {
    const next = { ...d, ...part };
    for (const key of ["brandReason", "skuReason"] as const) {
      if (
        (next[key] === "generic" && !has(next.tags, "generic")) ||
        (next[key] === "internal" && !has(next.tags, "in_house"))
      ) {
        if (
          !confirm(
            t(
              "Retirer aussi la justification liée à ce mot-clé ?",
              "Also remove the exemption linked to this keyword?",
            ),
          )
        )
          return;
        next[key] = "";
      }
    }
    if (!next.brandId) {
      const identityTags = directory.keyword.filter(
        (keyword) =>
          (keyword.system === "generic" || keyword.system === "in_house") &&
          next.tags.includes(keyword.id),
      );
      if (identityTags.length === 1) {
        const reason = identityTags[0].system;
        next.brandReason = reason;
        next.skuReason = reason;
      } else if (identityTags.length === 0) {
        if (["generic", "internal"].includes(next.brandReason))
          next.brandReason = "";
        if (["generic", "internal"].includes(next.skuReason))
          next.skuReason = "";
      }
    }
    if ("brandId" in part || "family" in part || "model" in part)
      setMissing("");
    update(next);
  };
  const familyName = (id: string) => pathLabel(families, id, english);
  const label = (pair: string[]) => t(pair[0], pair[1]);
  const remove = (fn: () => void) => (
    <button className="remove" aria-label={t("Retirer", "Remove")} onClick={fn}>
      ×
    </button>
  );
  function checks(
    key: "tags" | "secondary",
    options: { id: string; text: string }[],
  ) {
    return (
      <div className="chips">
        {options.map(({ text, id: i }) =>
          key === "secondary" && i === d.family ? null : (
            <label key={i}>
              <input
                type="checkbox"
                checked={d[key].includes(i)}
                onChange={(e) =>
                  patch({
                    [key]: e.target.checked
                      ? [...d[key], i]
                      : d[key].filter((n) => n !== i),
                  })
                }
              />
              {text}
            </label>
          ),
        )}
      </div>
    );
  }
  function exception(key: "brandReason" | "skuReason") {
    const label =
      key === "brandReason"
        ? t("Motif sans marque", "No brand reason")
        : t("Motif sans SKU", "No SKU reason");
    return (
      <div className="exception">
        <label>
          {label}
          <select
            value={d[key]}
            onChange={(ev) => patch({ [key]: ev.target.value })}
          >
            <option value="">
              {t("Inconnu · à compléter", "Unknown · incomplete")}
            </option>
            {has(d.tags, "generic") && (
              <option value="generic">
                {t("Sans objet · générique", "N/A · generic")}
              </option>
            )}
            {has(d.tags, "in_house") && (
              <option value="internal">
                {t("Sans objet · fabrication interne", "N/A · in-house")}
              </option>
            )}
            {(key === "brandReason" || d[key] === "none") && (
              <option value="none">
                {key === "brandReason"
                  ? t("Sans objet · article sans marque", "N/A · unbranded")
                  : t(
                      "Sans objet · aucune référence attribuée",
                      "N/A · no reference assigned",
                    )}
              </option>
            )}
          </select>
        </label>
      </div>
    );
  }
  function regenerate() {
    try {
      const code = articleCode(directory, { ...d, kind: d.freight.kind });
      patch({ code });
      markGenerated(true);
      setMissing("");
    } catch (error) {
      setMissing((error as Error).message);
    }
  }
  async function createEntry() {
    if (!creation || !entry.name.trim() || creating) return;
    setCreating(true);
    setCreationError("");
    try {
      const next = await window.gear.manage({
        catalog: catalogId,
        section: creation,
        entry,
        token,
      });
      const created = next.directory[creation].find(
        (candidate) =>
          candidate.name === entry.name.trim().normalize("NFC") &&
          candidate.short === entry.short.trim().normalize("NFC") &&
          candidate.parent === entry.parent,
      );
      if (!created) throw Error("Created entry missing");
      saved(next);
      if (creation === "brand")
        patch({
          brandId: created.id,
          brand: created.name,
          brandReason: "",
          skuReason: "",
        });
      else
        patch({
          family: created.id,
          secondary: d.secondary.filter((id) => id !== created.id),
        });
      setCreation(null);
      setEntry(blank());
    } catch {
      setCreationError(
        t(
          "Création impossible. Vérifiez le nom, les doublons et les champs requis.",
          "Could not create this entry. Check its name, duplicates and required fields.",
        ),
      );
    } finally {
      setCreating(false);
    }
  }
  return (
    <div className="identity">
      <div className="columns">
        <label>
          {t("Nature de l’article", "Item type")}
          <select
            value={d.freight.kind}
            onChange={(ev) =>
              patch({ freight: { ...d.freight, kind: +ev.target.value } })
            }
          >
            {kinds.map((pair, i) => (
              <option key={i} value={i}>
                {label(pair)}
              </option>
            ))}
          </select>
        </label>
        {d.freight.kind === 4 ? (
          <p>
            {t(
              "Licence ou service · hors colisage. Valeur dans Logistique.",
              "Licence or service · excluded from packing. Value under Logistics.",
            )}
          </p>
        ) : (
          <small>
            {t(
              "Validation · marque et SKU fabricant ou motifs de dispense.",
              "Validation · brand and manufacturer SKU or reasons for exemption.",
            )}
          </small>
        )}
      </div>
      <div className="pair">
        <label>
          {t("Désignation", "Name")} <em>*</em>{" "}
          <small>FR · {t("Référence", "Reference")}</small>
          <input
            required
            maxLength={120}
            value={name}
            aria-invalid={!name.trim()}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <details className="minor">
          <summary>
            {t("Traductions", "Translations")} ({d.translation.trim() ? 1 : 0})
          </summary>
          <label>
            EN · English
            <input
              value={d.translation}
              placeholder={name}
              maxLength={120}
              onChange={(e) => patch({ translation: e.target.value })}
            />
          </label>
        </details>
      </div>
      <div className="columns">
        <div>
          <label htmlFor="itemCode">
            {t("Code article", "Item code")} <em>*</em>
          </label>
          <div className="line">
            <input
              id="itemCode"
              required
              value={d.code}
              onChange={(e) => {
                markGenerated(false);
                setMissing("");
                patch({ code: e.target.value });
              }}
            />
            <button
              title={t("Régénérer le code", "Regenerate code")}
              onClick={regenerate}
            >
              ↻
            </button>
          </div>
          {missing && (
            <small role="alert">
              {t("Composant manquant", "Missing component")} ·{" "}
              {"{" + missing + "}"}
            </small>
          )}
          <details className="minor">
            <summary>
              {t("Historique", "History")} ({d.history.length})
            </summary>
            <code>{d.history.join(" · ") || "—"}</code>
          </details>
        </div>
        <label>
          {t("Référence interne", "Internal reference")}{" "}
          <small>{t("Lecture seule", "Read only")}</small>
          <input readOnly value={d.reference} />
        </label>
        <div>
          <label>
            {t("Marque", "Brand")}
            <select
              value={d.brandId}
              onChange={(e) => {
                const b = directory.brand.find((b) => b.id === e.target.value);
                patch({
                  brandId: b?.id ?? "",
                  brand: b?.name ?? "",
                  brandReason: "",
                  skuReason: "",
                });
              }}
            >
              <option value="">—</option>
              {directory.brand.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.short ? " · " + b.short : ""}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              setEntry(blank());
              setCreation("brand");
              setCreationError("");
            }}
          >
            + {t("Créer une marque", "Add brand")}
          </button>
          {!d.brand.trim() && exception("brandReason")}
        </div>
        <label>
          {t("Modèle", "Model")}
          <input
            value={d.model}
            onChange={(e) => patch({ model: e.target.value })}
          />
        </label>
        <div>
          <label>
            {t("Référence fabricant", "Manufacturer reference")} (SKU)
            <input
              value={d.sku}
              onChange={(e) => patch({ sku: e.target.value, skuReason: "" })}
            />
          </label>
          {!d.sku.trim() &&
            (d.brandId ? (
              <small>
                {t("SKU fabricant obligatoire", "Manufacturer SKU required")}
              </small>
            ) : (
              exception("skuReason")
            ))}
          <details className="minor">
            <summary>
              {t("Alternatives et historique", "Alternatives and history")} (
              {d.alternatives.length + d.previous.length})
            </summary>
            {d.alternatives.map((s, i) => (
              <div className="line" key={i}>
                <input
                  aria-label={"SKU " + (i + 1)}
                  value={s}
                  onChange={(e) =>
                    patch({
                      alternatives: replace(d.alternatives, i, e.target.value),
                    })
                  }
                />
                {remove(() =>
                  patch({ alternatives: without(d.alternatives, i) }),
                )}
              </div>
            ))}
            <button
              onClick={() => patch({ alternatives: [...d.alternatives, ""] })}
            >
              + {t("Ajouter une alternative", "Add alternative")}
            </button>
            {d.previous.length > 0 && (
              <p>
                {t("Anciens SKU", "Previous SKUs")} · {d.previous.join(", ")}
              </p>
            )}
          </details>
        </div>
        <label>
          {t("Famille principale", "Primary family")} <em>*</em>
          <input
            type="search"
            aria-label={t("Filtrer les familles", "Filter families")}
            placeholder={t("Filtrer les familles", "Filter families")}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <select
            aria-label={t("Famille principale", "Primary family")}
            value={d.family}
            onChange={(e) => {
              const family = e.target.value;
              patch({
                family,
                secondary: d.secondary.filter((v) => v !== family),
              });
            }}
          >
            {families
              .filter(
                (f) =>
                  f.id === d.family ||
                  familyName(f.id).toLowerCase().includes(query.toLowerCase()),
              )
              .map(({ id: i }) => (
                <option key={i} value={i}>
                  {familyName(i)}
                </option>
              ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setEntry(blank());
              setCreation("family");
              setCreationError("");
            }}
          >
            + {t("Créer une famille", "Add family")}
          </button>
        </label>
      </div>
      {creation && (
        <div
          className="inline-entry"
          role="dialog"
          aria-modal="true"
          aria-label={
            creation === "brand"
              ? t("Créer une marque", "Add brand")
              : t("Créer une famille", "Add family")
          }
        >
          <h3>
            {creation === "brand"
              ? t("Nouvelle marque", "New brand")
              : t("Nouvelle famille", "New family")}
          </h3>
          <label>
            {t("Nom", "Name")} *
            <input
              autoFocus
              value={entry.name}
              onChange={(event) =>
                setEntry({ ...entry, name: event.target.value })
              }
            />
          </label>
          <label>
            {t("Libellé anglais", "English label")}
            <input
              value={entry.en}
              onChange={(event) =>
                setEntry({ ...entry, en: event.target.value })
              }
            />
          </label>
          <label>
            {t("Code court", "Short code")}
            <input
              value={entry.short}
              onChange={(event) =>
                setEntry({ ...entry, short: event.target.value })
              }
            />
          </label>
          {creation === "brand" ? (
            <label>
              {t(
                "Domaine officiel du fabricant",
                "Official manufacturer domain",
              )}
              <input
                inputMode="url"
                placeholder="fabricant.example"
                value={entry.officialDomain}
                onChange={(event) =>
                  setEntry({ ...entry, officialDomain: event.target.value })
                }
              />
            </label>
          ) : (
            <label>
              {t("Famille parente", "Parent family")}
              <select
                value={entry.parent}
                onChange={(event) =>
                  setEntry({ ...entry, parent: event.target.value })
                }
              >
                <option value="">{t("Racine", "Root")}</option>
                {families.map((family) => (
                  <option key={family.id} value={family.id}>
                    {familyName(family.id)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {creationError && <p role="alert">{creationError}</p>}
          <button
            disabled={creating}
            onClick={() => {
              setCreation(null);
              setEntry(blank());
              setCreationError("");
            }}
          >
            {t("Annuler", "Cancel")}
          </button>
          <button
            disabled={creating || !entry.name.trim()}
            onClick={createEntry}
          >
            {t("Créer", "Create")}
          </button>
        </div>
      )}
      {preview}
      <details>
        <summary>
          {t("Classement et mots-clés", "Classification and keywords")}{" "}
          <small>{d.secondary.length + d.tags.length}</small>
        </summary>
        <h3>{t("Familles secondaires", "Secondary families")}</h3>
        {checks(
          "secondary",
          families.map(({ id }) => ({ id, text: familyName(id) })),
        )}
        <h3>{t("Mots-clés", "Keywords")}</h3>
        {checks(
          "tags",
          directory.keyword.map((k) => ({
            id: k.id,
            text: (english && k.en) || k.name,
          })),
        )}
      </details>
      <details>
        <summary id="review-status">
          {t("Statuts et archivage", "Status and archiving")}{" "}
          <small>
            {d.archived
              ? t("Archivé", "Archived")
              : label(reviews[review ? 1 : d.review])}
          </small>
        </summary>
        <div className="columns">
          <label>
            {t("Statut interne", "Internal status")}
            <select
              disabled={review}
              value={review ? 1 : d.review}
              onChange={(e) => patch({ review: +e.target.value })}
            >
              {reviews.map((v, i) => (
                <option key={i} value={i}>
                  {label(v)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Statut commercial fabricant", "Manufacturer lifecycle")}
            <select
              value={d.commercial}
              onChange={(e) => patch({ commercial: +e.target.value })}
            >
              {lifecycle.map((v, i) => (
                <option key={i} value={i}>
                  {label(v)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button onClick={() => patch({ archived: !d.archived })}>
          {d.archived ? t("Restaurer", "Restore") : t("Archiver", "Archive")}
        </button>
      </details>
      <details>
        <summary>
          {t("Références externes", "External references")}{" "}
          <small>{d.refs.length}</small>
        </summary>
        {d.refs.map((r, i) => {
          const change = (v: Partial<typeof r>) =>
            patch({ refs: replace(d.refs, i, { ...r, ...v }) });
          return (
            <div className="record" key={i}>
              <div className="columns">
                <label>
                  Source
                  <select
                    value={r.source}
                    onChange={(e) => change({ source: e.target.value })}
                  >
                    {directory.source.map((s) => (
                      <option key={s.id}>{s.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Référence", "Reference")}
                  <input
                    value={r.value}
                    onChange={(e) => change({ value: e.target.value })}
                  />
                </label>
                <label>
                  URL
                  <input
                    type="url"
                    value={r.url}
                    onChange={(e) => change({ url: e.target.value })}
                  />
                </label>
                <label>
                  {t("Commentaire interne", "Internal note")}
                  <input
                    value={r.note}
                    onChange={(e) => change({ note: e.target.value })}
                  />
                </label>
              </div>
              <div className="line">
                <label>
                  <input
                    type="checkbox"
                    checked={r.obsolete}
                    onChange={(e) => change({ obsolete: e.target.checked })}
                  />
                  {t("Obsolète", "Obsolete")}
                </label>
                {remove(() => patch({ refs: without(d.refs, i) }))}
              </div>
            </div>
          );
        })}
        <button
          disabled={!directory.source.length}
          onClick={() =>
            patch({
              refs: [
                ...d.refs,
                {
                  source: directory.source[0].name,
                  value: "",
                  url: "",
                  note: "",
                  obsolete: false,
                },
              ],
            })
          }
        >
          + {t("Ajouter une référence", "Add reference")}
        </button>
      </details>
      <details>
        <summary>
          {t("Codes-barres et QR codes", "Barcodes and QR codes")}{" "}
          <small>{d.symbols.length}</small>
        </summary>
        {d.symbols.map((s, i) => (
          <div className="line" key={i}>
            <select
              aria-label="Format"
              value={s.format}
              onChange={(e) =>
                patch({
                  symbols: replace(d.symbols, i, {
                    ...s,
                    format: e.target.value,
                  }),
                })
              }
            >
              {(s.generated
                ? ["QR Code", "Code 128"]
                : ["Code 128", "QR Code", "EAN-13", "Data Matrix"]
              ).map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
            <input
              aria-label={t("Valeur encodée", "Encoded value")}
              value={s.value}
              readOnly={s.generated}
              onChange={(e) =>
                patch({
                  symbols: replace(d.symbols, i, {
                    ...s,
                    value: e.target.value,
                  }),
                })
              }
            />
            <small>{s.generated ? "Gear42" : t("Existant", "Existing")}</small>
            {remove(() => patch({ symbols: without(d.symbols, i) }))}
          </div>
        ))}
        <div className="line">
          <button
            onClick={() =>
              patch({
                symbols: [
                  ...d.symbols,
                  { format: "Code 128", value: "", generated: false },
                ],
              })
            }
          >
            + {t("Ajouter un code", "Add code")}
          </button>
          <button
            onClick={() =>
              patch({
                symbols: [
                  ...d.symbols,
                  { format: "QR Code", value: d.reference, generated: true },
                ],
              })
            }
          >
            + {t("Générer avec", "Generate from")} {d.reference}
          </button>
        </div>
        <small>
          {t(
            "Simulation de la valeur encodée, sans image.",
            "Encoded value preview only, without an image.",
          )}
        </small>
      </details>
    </div>
  );
}
