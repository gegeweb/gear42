import React, { useEffect, useState } from "react";
import type { Snapshot } from "../desktop/service";
import { ordered, pathLabel } from "../desktop/directory";
import {
  emptyFilters,
  normalizeSearch,
  tokens,
  type Filters,
  type SearchHit,
} from "../desktop/search";
import { reviews, lifecycle } from "./identity";
import { kinds } from "./freight";
import "./catalog-search.css";

export function useCatalogSearch(
  c: Snapshot | undefined,
  f: Filters,
  archived: boolean,
) {
  const [generation, refresh] = useState(0);
  const [response, set] = useState<{
    key: string;
    hits: SearchHit[];
    failed?: boolean;
  }>();
  const { text, scan, format } = f;
  const id = c?.id;
  const key = JSON.stringify([
    id,
    c?.token,
    text,
    scan,
    format,
    archived,
    generation,
  ]);
  const run = !!id && (scan || !!text.trim());
  useEffect(() => {
    if (!run || !id) return;
    let active = true;
    const timer = setTimeout(() => {
      window.gear
        .search({ catalog: id, text, scan, format, archived })
        .then((hits) => {
          if (active) set({ key, hits });
        })
        .catch(() => {
          if (active) set({ key, hits: [], failed: true });
        });
    }, 100);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, id, text, scan, format, archived, run]);
  const current = response?.key === key ? response : undefined;
  return {
    hits: run ? (current?.hits ?? []) : undefined,
    pending: run && !current,
    failed: run && current?.failed,
    reload: () => refresh((n) => n + 1),
  };
}

export function CatalogSearch({
  c,
  f,
  change,
  family,
  choose,
  archived,
  scope,
  reset,
  reload,
}: {
  c: Snapshot;
  f: Filters;
  change: (f: Filters) => void;
  family: string;
  choose: (id: string) => void;
  archived: boolean;
  scope: (v: boolean) => void;
  reset: () => void;
  reload: () => void;
}) {
  const [expanded, show] = useState(false),
    [status, message] = useState("");
  const en = c.locale === "en",
    t = (fr: string, english: string) => (en ? english : fr);
  const input = React.useRef<HTMLInputElement>(null);
  useEffect(() => {
    function focus(e: KeyboardEvent) {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "f" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        input.current?.select();
      }
    }
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  const patch = (delta: Partial<Filters>) => {
    change({ ...f, ...delta });
    message("");
  };
  const dir = c.directory;
  const queries = [...f.technical, { property: "", sum: false, criteria: [] }];
  const count = [
    ...f.technical.map((q) => q.property),
    f.brand,
    f.kind,
    f.quality,
    f.review,
    f.commercial,
    f.source,
    f.keyword,
    f.primary,
    f.scan && f.format,
    family,
    archived,
  ].filter(Boolean).length;
  function select(
    label: string,
    key:
      | "brand"
      | "kind"
      | "commercial"
      | "quality"
      | "review"
      | "source"
      | "keyword"
      | "format",
    choices: string[][],
  ) {
    return (
      <label>
        {label}
        <select
          aria-label={label}
          value={f[key]}
          onChange={(e) => patch({ [key]: e.target.value })}
        >
          <option value="">{t("Tous", "All")}</option>
          {choices.map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const indexed = (options: string[][]) =>
    options.map((pair, i) => [String(i), pair[+en]]);
  async function rebuild() {
    try {
      await window.gear.rebuildSearch(c.id);
      reload();
      message(t("Index reconstruit", "Index rebuilt"));
    } catch {
      message(t("Échec de la reconstruction", "Rebuild failed"));
    }
  }
  return (
    <div className="catalog-search">
      <div className="query-bar">
        <input
          ref={input}
          type="search"
          aria-label={t("Rechercher des articles", "Search items")}
          placeholder={
            f.scan
              ? t(
                  "Valeur exacte du code-barres ou QR",
                  "Exact barcode or QR payload",
                )
              : t(
                  "Code, désignation, marque, modèle, SKU…",
                  "Code, name, brand, model, SKU…",
                )
          }
          value={f.text}
          onChange={(e) => patch({ text: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Escape") patch({ text: "" });
          }}
        />
        <button
          aria-pressed={f.scan}
          onClick={() => patch({ scan: !f.scan, format: "" })}
        >
          {t("Code-barres / QR", "Barcode / QR")}
        </button>
        <button aria-expanded={expanded} onClick={() => show(!expanded)}>
          {t("Filtres", "Filters")}
          {count ? " · " + count : ""}
        </button>
        <select
          aria-label={t("Trier par", "Sort by")}
          value={f.sort}
          onChange={(e) => patch({ sort: e.target.value })}
        >
          <option value="rank">
            {f.text
              ? t("Pertinence", "Relevance")
              : t("Ordre initial", "Default order")}
          </option>
          <option value="code">Code</option>
          <option value="name">{t("Désignation", "Name")}</option>
          <option value="reference">
            {t("Référence interne", "Internal reference")}
          </option>
        </select>
        <button
          disabled={
            !count && JSON.stringify(f) === JSON.stringify(emptyFilters)
          }
          onClick={() => {
            reset();
            message("");
          }}
        >
          {t("Réinitialiser", "Reset")}
        </button>
      </div>
      {f.scan && (
        <div className="scan-bar">
          {select(
            "Format",
            "format",
            [
              ...new Set(
                c.articles.flatMap((a) =>
                  a.identification!.symbols.map((s) => s.format),
                ),
              ),
            ]
              .sort()
              .map((v) => [v, v]),
          )}
          <small>
            {t(
              "Lecture exacte · choisissez la fiche en cas de doublon.",
              "Exact match · select an item if several match.",
            )}
          </small>
        </div>
      )}
      {expanded && (
        <div className="filter-grid">
          {queries.map((q, index) => {
            const prop = dir.dictionary.find((p) => p.id === q.property);
            const update = ({ technical }: { technical: typeof q }) =>
              patch({
                technical: queries
                  .map((v, i) => (i === index ? technical : v))
                  .filter((v) => v.property),
              });
            return (
              <React.Fragment key={index}>
                <label>
                  {index
                    ? t("Et propriété", "And property")
                    : t("Propriété technique", "Technical property")}
                  <select
                    value={q.property}
                    onChange={(ev) => {
                      const p = dir.dictionary.find(
                        (p) => p.id === ev.target.value,
                      );
                      update({
                        technical: {
                          property: ev.target.value,
                          sum: false,
                          criteria: (p?.kind === "compound"
                            ? p.policy.roles
                            : [{ id: "" }]
                          ).map((r) => ({ role: r.id, text: "" })),
                        },
                      });
                    }}
                  >
                    <option value="">—</option>
                    {dir.dictionary
                      .filter((p) => p.category === "property" && !p.archived)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {(en && p.en) || p.name}
                        </option>
                      ))}
                  </select>
                </label>
                {prop && (
                  <>
                    {prop.multiple && (
                      <label>
                        <input
                          type="checkbox"
                          checked={q.sum}
                          onChange={(ev) =>
                            update({
                              technical: { ...q, sum: ev.target.checked },
                            })
                          }
                        />
                        {t("Somme sur un rôle", "Sum one role")}
                      </label>
                    )}
                    {q.criteria.map((c) => {
                      const role = prop.policy.roles.find(
                          (r) => r.id === c.role,
                        ),
                        p =
                          dir.dictionary.find((v) => v.id === role?.property) ??
                          prop;
                      const edit = (part: Partial<typeof c>) =>
                        update({
                          technical: {
                            ...q,
                            criteria: q.criteria.map((r) =>
                              r === c ? { ...c, ...part } : r,
                            ),
                          },
                        });
                      return (
                        <fieldset key={c.role}>
                          <legend>{role?.name ?? prop.name}</legend>
                          {p.kind === "choice" || p.kind === "boolean" ? (
                            <select
                              value={c.text}
                              onChange={(ev) => edit({ text: ev.target.value })}
                            >
                              <option value="">—</option>
                              {p.kind === "boolean" ? (
                                <>
                                  <option value="true">
                                    {t("Oui", "Yes")}
                                  </option>
                                  <option value="false">
                                    {t("Non", "No")}
                                  </option>
                                </>
                              ) : (
                                dir.dictionary
                                  .filter(
                                    (d) =>
                                      d.category === "option" &&
                                      d.list === p.list,
                                  )
                                  .map((d) => (
                                    <option key={d.id} value={d.id}>
                                      {d.name}
                                    </option>
                                  ))
                              )}
                            </select>
                          ) : (
                            <input
                              placeholder={t("Valeur", "Value")}
                              value={c.text}
                              onChange={(ev) => edit({ text: ev.target.value })}
                            />
                          )}
                          {["integer", "decimal"].includes(p.kind) && (
                            <>
                              {p.quantity && (
                                <select
                                  value={c.unit ?? ""}
                                  onChange={(ev) =>
                                    edit({ unit: ev.target.value })
                                  }
                                >
                                  <option value="">
                                    {t("Unité de référence", "Reference unit")}
                                  </option>
                                  {dir.units
                                    .filter((u) => u.quantity === p.quantity)
                                    .map((u) => (
                                      <option key={u.id} value={u.id}>
                                        {u.symbol}
                                      </option>
                                    ))}
                                </select>
                              )}
                              {!q.sum && !c.margin && (
                                <>
                                  <select
                                    value={c.mode ?? "nominal"}
                                    onChange={(ev) =>
                                      edit({
                                        mode: ev.target.value as typeof c.mode,
                                        end: "",
                                      })
                                    }
                                  >
                                    {[
                                      "nominal",
                                      "covers",
                                      "inside",
                                      "overlap",
                                    ].map((m, i) => (
                                      <option key={m} value={m}>
                                        {t(
                                          [
                                            "Nominale",
                                            "Couvre",
                                            "Inclus",
                                            "Intersection",
                                          ][i],
                                          m,
                                        )}
                                      </option>
                                    ))}
                                  </select>
                                  {c.mode && c.mode !== "nominal" && (
                                    <input
                                      placeholder="Max"
                                      value={c.end ?? ""}
                                      onChange={(ev) =>
                                        edit({ end: ev.target.value })
                                      }
                                    />
                                  )}
                                </>
                              )}
                              {(!c.mode || c.mode === "nominal") && (
                                <input
                                  placeholder={t("Marge ±", "Margin ±")}
                                  value={c.margin ?? ""}
                                  onChange={(ev) =>
                                    edit({ margin: ev.target.value })
                                  }
                                />
                              )}
                            </>
                          )}
                        </fieldset>
                      );
                    })}
                  </>
                )}
              </React.Fragment>
            );
          })}
          <label>
            {t("Famille", "Family")}
            <select value={family} onChange={(e) => choose(e.target.value)}>
              <option value="">{t("Toutes", "All")}</option>
              {ordered(dir.family, en).map((r) => (
                <option key={r.id} value={r.id}>
                  {pathLabel(dir.family, r.id, en)}
                </option>
              ))}
            </select>
          </label>
          {select(t("Marque", "Brand"), "brand", [
            ["none", t("Sans marque", "Unbranded")],
            ...dir.brand.map((r) => [
              r.id,
              r.name + (r.short ? " · " + r.short : ""),
            ]),
          ])}
          {select(t("À traiter", "To do"), "quality", [
            ["photo", t("Sans image", "Without image")],
            ["enrich", t("À enrichir", "Needs enrichment")],
            ["review", t("À vérifier", "Pending review")],
          ])}
          {select(t("Nature", "Item type"), "kind", indexed(kinds))}
          {select(
            t("Statut interne", "Review status"),
            "review",
            indexed(reviews),
          )}
          {select(
            t("Statut fabricant", "Manufacturer status"),
            "commercial",
            indexed(lifecycle),
          )}
          {select(
            t("Mot-clé", "Keyword"),
            "keyword",
            dir.keyword.map((r) => [r.id, (en && r.en) || r.name]),
          )}
          {select(
            t("Source externe", "External source"),
            "source",
            dir.source.map((r) => [r.id, r.name]),
          )}
          <label>
            {t("Périmètre", "Scope")}
            <select
              value={Number(archived)}
              onChange={(e) => scope(e.target.value === "1")}
            >
              <option value="0">{t("Non archivés", "Not archived")}</option>
              <option value="1">{t("Archives", "Archived")}</option>
            </select>
          </label>
          <label className="primary-only">
            <input
              type="checkbox"
              checked={f.primary}
              onChange={(e) => patch({ primary: e.target.checked })}
            />
            {t("Famille principale uniquement", "Primary family only")}
          </label>
          <button onClick={rebuild}>
            {t("Reconstruire l’index", "Rebuild index")}
          </button>
          <small role="status">{status}</small>
        </div>
      )}
    </div>
  );
}
export function matchInfo(
  a: Snapshot["articles"][number],
  hit: SearchHit,
  text: string,
  en: boolean,
) {
  const d = a.identification!,
    t = (fr: string, english: string) => (en ? english : fr);
  const words = normalizeSearch(text).split(/\s+/u);
  const matches = (s: string) =>
    tokens(s).some((token) => words.some((w) => token.startsWith(w)));
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(en ? "en" : "fr");
  const values: Record<string, string[]> = {
    code: ["Code"],
    alias: d.history
      .filter(matches)
      .map((v) => t("Ancien code", "Former code") + " · " + v),
    name: [t("Désignation", "Name")],
    reference: [t("Réf.", "Ref.") + " " + d.reference],
    brand: [d.brand],
    model: [d.model],
    sku: [d.sku, ...d.alternatives].filter(matches).map((s) => "SKU · " + s),
    previous:
      hit.periods
        ?.filter((p) => d.previous.includes(p.value) && matches(p.value))
        .map(
          (p) =>
            t("Ancien SKU", "Previous SKU") +
            " · " +
            p.value +
            " (" +
            date(p.from) +
            " – " +
            date(p.until) +
            ")",
        ) ?? [],
    external: d.refs
      .filter((r) => matches(r.value))
      .map(
        (r) =>
          r.source +
          " · " +
          r.value +
          (r.obsolete ? t(" (obsolète)", " (obsolete)") : ""),
      ),
    symbol: d.symbols
      .filter((s) => s.value === text)
      .map(
        (s) =>
          s.format +
          " · " +
          (s.generated ? t("généré", "generated") : t("existant", "existing")),
      ),
  };
  return hit.fields.flatMap((f) => values[f] ?? []).join("  /  ");
}
