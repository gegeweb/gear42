import {FamilyRules} from "./Nomenclature";
import {Dictionary} from "./Dictionary";
import React, { useState } from "react";
import type { Snapshot } from "../desktop/service";
import {
  sections,
  ordered,
  affected,
  branch,
  blank,
  generate,
  pathLabel,
  type Entry,
  type Section,
} from "../desktop/directory";
import "./registry.css";

export function Registry({
  catalog: c,
  saved,
}: {
  catalog: Snapshot;
  saved: (next: Snapshot) => void;
}) {
  const en = c.locale === "en",
    t = (fr: string, english: string) => (en ? english : fr);
  const titles = {
    family: t("Familles", "Families"),
    brand: t("Marques", "Brands"),
    keyword: t("Mots-clés", "Keywords"),
    source: t("Sources externes", "External sources"),
    mask: t("Codes articles", "Item codes"),
  };
  const [dictionary, showDictionary]=useState(false);
  const [rules,showRules]=useState(false);
  const [section, choose] = useState<Section>("family"),
    [entry, set] = useState(blank),
    [query, search] = useState(""),
    [message, notify] = useState(""),
    [busy, wait] = useState(false);
  const dir = c.directory,
    family = section === "family",
    brand = section === "brand",
    keyword = section === "keyword",
    mask = section === "mask";
  const rows = family ? ordered(dir.family, en) : dir[section];
  const current = rows.find((r) => r.id === entry.id);
  const related = affected(section, entry, c);
  const subtree =
    family && entry.id ? branch(rows, entry.id) : new Set<string>();
  const label = (r: Entry) =>
    family ? pathLabel(rows, r.id, en) : (en && r.en) || r.name;
  const clean = (s: string) => s.trim().normalize("NFC");
  const similar = rows.some(
    (r) =>
      r.id !== entry.id &&
      r.name.localeCompare(clean(entry.name), c.locale, {
        sensitivity: "base",
      }) === 0,
  );
  const duplicate = rows.some(
    (r) =>
      r.id !== entry.id &&
      ((!!clean(entry.short) && r.short === clean(entry.short)) ||
        (clean(entry.name) === r.name &&
          (!family || r.parent === entry.parent) &&
          (!brand || !clean(entry.short))) ||
        (keyword && !!clean(entry.en) && clean(entry.en) === r.en)),
  );
  let example = "";
  if (mask)
    try {
      example = generate(entry.name, {
        ref: "000042",
        family: "ENC",
        brand: "LA",
        model: "X8",
      });
    } catch {}
  const invalid =
    !entry.name.trim() ||
    duplicate ||
    (mask && !example) ||
    !Number.isSafeInteger(entry.position) ||
    entry.position < 0;
  function load(row = blank()) {
    set(row);
    notify("");
  }
  function patch(change: Partial<Entry>) {
    load({ ...entry, ...change });
  }
  async function submit(remove = false) {
    const name = entry.name.trim();
    if (
      (remove || related.length || similar) &&
      !confirm(
        [
          remove
            ? t("Supprimer cette entrée ?", "Delete this entry?")
            : t("Confirmer cette modification ?", "Confirm this change?"),
          name,
          related.map((a) => a.code).join(", "),
        ].join("\n"),
      )
    )
      return;
    wait(true);
    try {
      const next = await window.gear.manage({
        catalog: c.id,
        section,
        entry,
        token: c.token,
        remove,
      });
      saved(next);
      load(
        remove
          ? blank()
          : next.directory[section].find((r) =>
              entry.id
                ? r.id === entry.id
                : r.name === clean(name) &&
                  r.short === clean(entry.short) &&
                  r.parent === entry.parent,
            ),
      );
      notify(
        remove
          ? t("Suppression effectuée", "Deleted")
          : t("Enregistré", "Saved"),
      );
    } catch {
      notify(
        t(
          "Modification refusée. Vérifiez les usages, les doublons et les changements récents.",
          "Change rejected. Check usage, duplicates and recent edits.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="registry">
      <h2>
        {t("Référentiels", "Directories")} · {c.name}
      </h2>
      <div className="registry-tabs">
        {sections.map((s) => (
          <button
            key={s}
            disabled={busy}
            aria-pressed={!rules && !dictionary && section === s}
            onClick={() => {
              showRules(false);showDictionary(false);
              choose(s);
              search("");
              load(s === "mask" ? dir.mask[0] : blank());
            }}
          >
            {titles[s]}
          </button>
        ))}
        <button disabled={busy} aria-pressed={dictionary} onClick={()=>{showRules(false);showDictionary(true)}}>{t("Dictionnaire","Dictionary")}</button>
        <button disabled={busy} aria-pressed={rules} onClick={()=>{showDictionary(false);showRules(true)}}>{t("Nomenclature","Property rules")}</button>
      </div>
      {rules?<FamilyRules c={c} saved={saved}/>:dictionary?<Dictionary catalog={c} saved={saved}/>:<div className="registry-body">
        {!mask && (
          <div className="registry-list">
            <input
              type="search"
              placeholder={t("Rechercher", "Search")}
              aria-label={t("Rechercher", "Search")}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <button disabled={busy} onClick={() => load()}>
              + {t("Nouvelle entrée", "New entry")}
            </button>
            {rows
              .filter((r) =>
                [label(r), r.name, r.short]
                  .join(" ")
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((r) => (
                <button
                  disabled={busy}
                  key={r.id}
                  aria-pressed={entry.id === r.id}
                  onClick={() => load(r)}
                >
                  {label(r)} {r.short && <small>· {r.short}</small>}
                </button>
              ))}
          </div>
        )}
        <fieldset disabled={busy}>
          <label>
            {mask
              ? t("Masque du catalogue", "Catalog mask")
              : family || keyword
                ? t("Libellé français", "French label")
                : t("Nom", "Name")}{" "}
            *
            <input
              required
              value={entry.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
          </label>
          {(family || keyword) && (
            <label>
              {t("Libellé anglais", "English label")}
              <input
                value={entry.en}
                placeholder={entry.name}
                onChange={(e) => patch({ en: e.target.value })}
              />
            </label>
          )}
          {(family || brand) && (
            <label>
              {t("Code court", "Short code")}
              <input
                value={entry.short}
                onChange={(e) => patch({ short: e.target.value })}
              />
            </label>
          )}
          {family && (
            <>
              <label>
                {t("Famille parente", "Parent family")}
                <select
                  value={entry.parent}
                  onChange={(e) => patch({ parent: e.target.value })}
                >
                  <option value="">{t("Racine", "Root")}</option>
                  {rows
                    .filter((r) => !subtree.has(r.id))
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {label(r)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Position
                <input
                  type="number"
                  min="0"
                  value={entry.position}
                  onChange={(e) => patch({ position: Number(e.target.value) })}
                />
              </label>
              {current && entry.parent !== current.parent && (
                <small>
                  {t(
                    "Héritage à réexaminer pour la branche",
                    "Review inheritance for this branch",
                  )}{" "}
                  · {subtree.size} {titles.family.toLowerCase()}
                </small>
              )}
            </>
          )}
          {keyword && (
            <label>
              {t("Visibilité", "Visibility")}
              <select
                value={entry.visibility}
                onChange={(e) =>
                  patch({ visibility: e.target.value as Entry["visibility"] })
                }
              >
                <option value="internal">{t("Interne", "Internal")}</option>
                <option value="public">Public</option>
              </select>
            </label>
          )}
          {section === "source" && (
            <label>
              Type
              <select
                value={entry.kind}
                onChange={(e) => patch({ kind: e.target.value })}
              >
                {Object.entries({
                  supplier: t("Fournisseur", "Supplier"),
                  manufacturer: t("Fabricant", "Manufacturer"),
                  distributor: t("Distributeur", "Distributor"),
                  database: t("Base de données", "Database"),
                  other: t("Autre", "Other"),
                }).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          )}
          {mask && (
            <>
              <code>{"{ref} · {family} · {brand} · {model}"}</code>
              <p>
                {t("Exemple", "Example")} ·{" "}
                {example || t("Masque invalide", "Invalid mask")}
              </p>
            </>
          )}
          {(mask || brand || family) && (
            <small>
              {t(
                "Les codes existants restent inchangés.",
                "Existing codes remain unchanged.",
              )}
            </small>
          )}
          {current && !mask && (
            <small>
              {t("Fiches concernées", "Affected items")} · {related.length}{" "}
              {related.map((a) => a.code).join(", ")}
            </small>
          )}
          {duplicate ? (
            <strong>
              {t("Libellé ou code déjà utilisé", "Label or code already used")}
            </strong>
          ) : (
            similar && (
              <small>
                {t("Nom similaire déjà présent", "Similar name exists")}
              </small>
            )
          )}
          <div className="registry-actions">
            <button
              className="primary"
              disabled={
                invalid || JSON.stringify(current) === JSON.stringify(entry)
              }
              onClick={() => submit()}
            >
              {t("Enregistrer", "Save")}
            </button>
            {current && !mask && (
              <button
                disabled={
                  !!entry.system || !!related.length || subtree.size > 1
                }
                onClick={() => submit(true)}
              >
                {t("Supprimer", "Delete")}
              </button>
            )}
          </div>
          <small role="status">{message}</small>
        </fieldset>
      </div>}
    </div>
  );
}
