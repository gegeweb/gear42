import { CatalogSearch, useCatalogSearch, matchInfo } from "./CatalogSearch";
import { emptyFilters, filterItems } from "../desktop/search";
import { NewArticle } from "./NewArticle";
import { branch, ordered, pathLabel } from "../desktop/directory";
import { Registry } from "./Registry";
import { receive } from "./session";
import { identity, designation, displayTitle, reviews } from "./identity";
import { ArticleDialog } from "./ArticleDialog";
import { CatalogCSV } from "./CatalogCSV";
import { Gear42Logo } from "./Gear42Logo";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Bridge, Catalog, Snapshot, Theme } from "../desktop/service";
import "./style.css";
declare global {
  interface Window {
    gear: Bridge;
  }
}
const api = window.gear;
function App() {
  const exchangeMatch = window.location.hash.match(
    /^#exchange(?:-(import|export)-(csv|xlsx))?$/,
  );
  const exchangeTask =
    exchangeMatch?.[1] && exchangeMatch[2]
      ? (`${exchangeMatch[1]}-${exchangeMatch[2]}` as
          "import-csv" | "import-xlsx" | "export-csv" | "export-xlsx")
      : undefined;
  const [catalogs, list] = useState<Catalog[]>([]),
    [c, set] = useState<Snapshot>(),
    [exchangeCatalog, setExchangeCatalog] = useState<Snapshot>(),
    [name, input] = useState(""),
    [family, filter] = useState(""),
    [id, select] = useState(""),
    [left, L] = useState(true),
    [right, R] = useState(true),
    [mode, modal] = useState(""),
    [about, show] = useState(false),
    [appVersion, setAppVersion] = useState(""),
    [qualificationMode, setQualificationMode] = useState(false),
    [language, lang] = useState("fr");
  const [copy, setCopy] = useState<Snapshot["articles"][number]>();
  const [checked, check] = useState<string[]>([]);
  const [criteria, change] = useState(emptyFilters);
  const [archived, scope] = useState(false);
  const search = useCatalogSearch(c, criteria, archived);
  function resetSearch() {
    change(emptyFilters);
    filter("");
    scope(false);
    check([]);
    select("");
  }
  useEffect(() => check([]), [family, archived, criteria, c?.id]);
  function updateSearch(next: typeof criteria) {
    change(next);
    select("");
    check([]);
  }
  const theme = c?.theme ?? "dark";
  const logo = <Gear42Logo theme={theme} />;
  const en = (exchangeCatalog?.locale ?? c?.locale ?? language) === "en",
    t = (fr: string, enText: string) => (en ? enText : fr);
  const selected = branch(c?.directory.family ?? [], family);
  const rows = c
    ? filterItems(c, criteria, selected, archived, search.hits)
    : [];
  const provenance = new Map(search.hits?.map((h) => [h.id, h]));
  const ambiguous =
    rows.length > 1 &&
    (criteria.scan ||
      rows.filter((a) => provenance.get(a.id)?.fields.includes("symbol"))
        .length > 1);
  const item =
    rows.find((a) => a.id === id) ?? (ambiguous ? undefined : rows[0]);
  const marked = rows.filter((a) => checked.includes(a.id));
  const targets = marked.length ? marked : item ? [item] : [];
  const action = archived
    ? t("Désarchiver", "Unarchive")
    : t("Archiver", "Archive");
  async function archive() {
    if (
      !c ||
      !targets.length ||
      !confirm(action + " · " + targets.map((a) => a.code).join(", ") + " ?")
    )
      return;
    try {
      const result = await api.articleAction({
        catalog: c.id,
        type: "archive",
        archived: !archived,
        items: targets.map((a) => ({ id: a.id, revision: a.revision! })),
      });
      set(result.catalog);
      check([]);
      select(rows.find((a) => !targets.includes(a))?.id ?? "");
    } catch {
      alert(
        t(
          "Opération annulée. Vérifiez les révisions des fiches.",
          "Operation cancelled. Check item revisions.",
        ),
      );
    }
  }
  async function backupCatalog() {
    try {
      const backup = await api.backupCatalog();
      if (backup) alert(t("Sauvegarde créée : ", "Backup created: ") + backup);
    } catch {
      alert(
        t(
          "Sauvegarde impossible. Vérifiez le dossier choisi et l’espace disponible.",
          "Backup failed. Check the selected folder and available space.",
        ),
      );
    }
  }
  async function restoreCatalog() {
    if (
      !confirm(
        t(
          "La sauvegarde sera ajoutée comme nouveau catalogue sans remplacer celui qui est ouvert. Continuer ?",
          "The backup will be added as a new catalog without replacing the open one. Continue?",
        ),
      )
    )
      return;
    try {
      const restored = await api.restoreCatalog();
      if (!restored) return;
      set(restored.catalog);
      resetSearch();
      list(await api.list());
    } catch {
      alert(
        t(
          "Restauration refusée. La sauvegarde est invalide ou incomplète.",
          "Restore rejected. The backup is invalid or incomplete.",
        ),
      );
    }
  }
  function openArticle(articleId: string) {
    select(articleId);
    void api.showArticle(articleId, criteria.quality === "enrich");
  }

  useEffect(() => {
    if (exchangeMatch) {
      api.exchangeCurrent().then((state) => setExchangeCatalog(state.catalog));
      api.onExchangeState((state) => setExchangeCatalog(state.catalog));
      return;
    }
    api.onState((state) => {
      receive(state);
      set(state.catalog);
    });
    api.list().then(list);
    api.onAbout(() => show(true));
    api.appVersion().then(setAppVersion);
    api.qualificationMode().then(setQualificationMode);
  }, []);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "fr";
  }, [en]);
  async function apply(request: Promise<Snapshot>, reset = false) {
    try {
      const next = await request;
      set(next);
      modal("");
      if (reset) {
        input("");
        resetSearch();
        list(await api.list());
      }
    } catch {
      alert(
        t(
          "Opération impossible. Vérifiez le catalogue.",
          "Operation failed. Check the catalog.",
        ),
      );
    }
  }
  const create = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) apply(api.create(name), true);
      }}
    >
      <input
        placeholder={t("Nom du catalogue", "Catalog name")}
        maxLength={120}
        value={name}
        onChange={(e) => input(e.target.value)}
      />
      <button className="primary" disabled={!name.trim()}>
        {t("Créer la démo", "Create demo")}
      </button>
    </form>
  );
  if (exchangeMatch) {
    return (
      <main className="exchange-window">
        {exchangeCatalog ? (
          <CatalogCSV
            catalog={exchangeCatalog}
            initialTask={exchangeTask}
            close={() => void api.closeExchange()}
            saved={setExchangeCatalog}
          />
        ) : (
          <p>Chargement du catalogue…</p>
        )}
      </main>
    );
  }
  return (
    <main className={theme}>
      <header>
        {logo}
        {qualificationMode && (
          <strong className="qualification-badge" role="status">
            {t("MODE QUALIFICATION", "QUALIFICATION MODE")}
          </strong>
        )}
        <select
          aria-label={t("Catalogue", "Catalog")}
          value={c?.id ?? ""}
          onChange={(e) => apply(api.open(e.target.value), true)}
        >
          <option disabled value="">
            {t("Ouvrir un catalogue", "Open catalog")}
          </option>
          {catalogs.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        {c && (
          <button onClick={() => modal("new")}>
            + {t("Catalogue", "Catalog")}
          </button>
        )}
        <span />
        <button
          onClick={() =>
            c
              ? apply(api.preferences(en ? "fr" : "en", c.theme))
              : lang(en ? "fr" : "en")
          }
        >
          {en ? "FR" : "EN"}
        </button>
        {c && (
          <select
            aria-label={t("Thème", "Theme")}
            value={c.theme}
            onChange={(e) =>
              apply(api.preferences(c.locale, e.target.value as Theme))
            }
          >
            <option value="dark">{t("Sombre", "Dark")}</option>
            <option value="light">{t("Clair", "Light")}</option>
            <option value="system">{t("Système", "System")}</option>
          </select>
        )}
        <button onClick={() => show(true)}>{t("À propos", "About")}</button>
      </header>
      {!c ? (
        <article>
          {logo}
          <h1>{t("Votre catalogue technique", "Your equipment catalog")}</h1>
          <p>
            {t(
              "Créez un catalogue local avec deux références de démonstration.",
              "Create a local catalog with two sample products.",
            )}
          </p>
          {create}
        </article>
      ) : (
        <>
          <nav className="catalog-actions">
            <button
              className="primary"
              onClick={() => {
                setCopy(undefined);
                modal("item");
              }}
            >
              {t("+ Article", "+ Item")}
            </button>
            <button onClick={() => modal("registry")}>
              {t("Référentiels", "Directories")}
            </button>
            <button onClick={backupCatalog}>
              {t("Sauvegarder", "Back up")}
            </button>
            <button onClick={restoreCatalog}>
              {t("Restaurer une copie", "Restore a copy")}
            </button>
            <button aria-pressed={left} onClick={() => L(!left)}>
              {t("Familles", "Families")}
            </button>
            <span />
            <button
              disabled={targets.length !== 1}
              onClick={() => {
                setCopy(targets[0]);
                modal("item");
              }}
            >
              {t("Dupliquer", "Duplicate")}
            </button>
            <button disabled={!targets.length} onClick={archive}>
              {action}
              {marked.length ? " (" + marked.length + ")" : ""}
            </button>
            <button aria-pressed={right} onClick={() => R(!right)}>
              {t("Inspecteur", "Inspector")}
            </button>
          </nav>
          <CatalogSearch
            key={c.id}
            c={c}
            f={criteria}
            change={updateSearch}
            family={family}
            choose={filter}
            archived={archived}
            scope={scope}
            reset={resetSearch}
            reload={search.reload}
          />
          <div className="panes">
            {left && (
              <aside>
                <h3>{t("Familles", "Families")}</h3>
                <button
                  aria-pressed={!family && !archived}
                  onClick={() => {
                    select("");
                    filter("");
                    scope(false);
                  }}
                >
                  {t("Toutes", "All")}
                </button>
                {ordered(c.directory.family, en).map(
                  ({ id: key, name: fr, en: english, parent: parent_id }) => {
                    const label = t(fr, english || fr);
                    const path = pathLabel(c.directory.family, key, en);
                    return (
                      <button
                        title={path}
                        style={{
                          paddingLeft:
                            10 + Math.min(6, path.split(" › ").length - 1) * 12,
                        }}
                        aria-label={label}
                        key={key}
                        aria-pressed={family === key && !archived}
                        onClick={() => {
                          select("");
                          filter(key);
                          scope(false);
                        }}
                      >
                        {parent_id ? "　↳ " : ""}
                        {label}
                      </button>
                    );
                  },
                )}
                <button
                  aria-pressed={archived}
                  onClick={() => {
                    select("");
                    filter("");
                    scope(true);
                  }}
                >
                  {t("Archives", "Archived")}
                </button>
                <h3>Collections</h3>
                <small>{t("Aucune collection", "No collections")}</small>
              </aside>
            )}
            <section>
              <h2>
                {c.name} <small> · {rows.length}</small>
              </h2>
              {search.pending ? (
                <p role="status">{t("Recherche…", "Searching…")}</p>
              ) : search.failed ? (
                <p role="alert">{t("Recherche impossible", "Search failed")}</p>
              ) : (
                !rows.length && (
                  <p>
                    {criteria.text || criteria.scan
                      ? t("Aucun résultat", "No results")
                      : archived
                        ? t("Aucun article archivé", "No archived items")
                        : t(
                            "Aucun article dans cette vue",
                            "No items in this view",
                          )}
                  </p>
                )
              )}
              {rows.map((a) => (
                <div className="catalog-row" key={a.id}>
                  <input
                    type="checkbox"
                    aria-label={t("Sélectionner ", "Select ") + a.code}
                    checked={checked.includes(a.id)}
                    onChange={(e) =>
                      check(
                        e.target.checked
                          ? [...marked.map((r) => r.id), a.id]
                          : checked.filter((v) => v !== a.id),
                      )
                    }
                  />
                  <button
                    aria-pressed={item === a}
                    onClick={() => {
                      select(a.id);
                      check([]);
                    }}
                    onDoubleClick={() => openArticle(a.id)}
                  >
                    {a.image && c.thumbnails?.[a.image.id] ? (
                      <img
                        width="46"
                        height="42"
                        style={{
                          objectFit: "contain",
                          float: "left",
                          marginRight: 10,
                        }}
                        alt=""
                        src={c.thumbnails[a.image.id]}
                      />
                    ) : null}
                    <small>
                      {identity(c, a).code}
                      {a.image && !c.thumbnails?.[a.image.id]
                        ? t(" · Image indisponible", " · Image unavailable")
                        : ""}
                    </small>
                    {displayTitle(identity(c, a), designation(a), en)}
                    {provenance.has(a.id) && (
                      <small className="match-info">
                        {matchInfo(a, provenance.get(a.id)!, criteria.text, en)}
                      </small>
                    )}
                  </button>
                </div>
              ))}
            </section>
            {right && (
              <aside className="right">
                <h3>{t("Inspecteur", "Inspector")}</h3>
                {ambiguous && !item && (
                  <p>
                    {t(
                      "Plusieurs correspondances. Sélectionnez une fiche.",
                      "Several matches. Select an item.",
                    )}
                  </p>
                )}
                {item && (
                  <>
                    <small>{identity(c, item).code}</small>
                    <h2>
                      {displayTitle(identity(c, item), designation(item), en)}
                    </h2>
                    <div className="item-meta">
                      <div>{item.name}</div>
                      <div>
                        {pathLabel(c.directory.family, item.family_id, en)}
                      </div>
                      <div>
                        {t("Réf.", "Ref.")} {item.identification!.reference} ·{" "}
                        {reviews[item.identification!.review][+en]}
                      </div>
                    </div>
                    <button
                      className="primary"
                      onClick={() => openArticle(item.id)}
                    >
                      {t("Consulter", "View")}
                    </button>
                  </>
                )}
              </aside>
            )}
          </div>
        </>
      )}
      {mode === "item" && c && (
        <Dialog close={() => modal("")}>
          <NewArticle
            catalog={c}
            family={archived ? "" : family}
            source={copy}
            cancel={() => modal("")}
            done={(next, newId) => {
              set(next);
              modal("");
              check([]);
              change(emptyFilters);
              scope(false);
              const created = next.articles.find((a) => a.id === newId)!;
              if (family && !selected.has(created.family_id)) filter("");
              openArticle(newId);
            }}
          />
        </Dialog>
      )}
      {mode === "registry" && c && (
        <Dialog close={() => modal("")}>
          <Registry
            catalog={c}
            saved={(next) => {
              set(next);
              if (!next.directory.family.some((f) => f.id === family))
                filter("");
            }}
          />
        </Dialog>
      )}
      {mode === "new" && (
        <Dialog close={() => modal("")}>
          <h2>{t("Nouveau catalogue", "New catalog")}</h2>
          {create}
        </Dialog>
      )}
      {about && (
        <Dialog close={() => show(false)}>
          {logo}
          <h2>Gear42 — Don't PIMic!</h2>
          <p>{appVersion} · Gérald Niel · GPL-3.0-or-later</p>
        </Dialog>
      )}
    </main>
  );
}
function Dialog({
  close,
  children,
}: {
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <button className="close" onClick={close}>
        ×
      </button>
      {children}
    </dialog>
  );
}
function ArticleWindow() {
  const [enrich, jump] = useState(0);
  const [catalog, set] = useState<Snapshot>(),
    [id, select] = useState("");
  useEffect(() => {
    api.onState((state) => {
      receive(state);
      if (state.enrich) jump((n) => n + 1);
      set(state.catalog);
    });
    api.current().then((state) => {
      receive(state);
      select(state.article!);
      if (state.enrich) jump((n) => n + 1);
      set(state.catalog);
    });
  }, []);
  useEffect(() => {
    if (catalog) document.documentElement.lang = catalog.locale;
  }, [catalog]);
  const item = catalog?.articles.find((a) => a.id === id);
  return (
    <main className={catalog?.theme ?? "dark"}>
      {catalog && item && (
        <ArticleDialog
          enrich={enrich}
          catalog={catalog}
          item={item}
          close={() => window.close()}
          saved={set}
        />
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  location.hash === "#article" ? <ArticleWindow /> : <App />,
);
