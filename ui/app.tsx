import { receive } from "./session";
import { families, identity, designation, displayTitle } from "./identity";
import { ArticleDialog } from "./ArticleDialog";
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
import darkLogo from "../resources/branding/gear42-dark.png";
import lightLogo from "../resources/branding/gear42-light.png";
function App() {
  const [catalogs, list] = useState<Catalog[]>([]),
    [c, set] = useState<Snapshot>(),
    [name, input] = useState(""),
    [family, filter] = useState(""),
    [id, select] = useState(""),
    [left, L] = useState(true),
    [right, R] = useState(true),
    [mode, modal] = useState(""),
    [about, show] = useState(false),
    [language, lang] = useState("fr");
  const theme = c?.theme ?? "dark";
  const logo = (
    <picture className="brand">
      {theme === "system" && (
        <source media="(prefers-color-scheme: light)" srcSet={lightLogo} />
      )}
      <img src={theme === "light" ? lightLogo : darkLogo} alt="Gear42" />
    </picture>
  );
  const en = (c?.locale ?? language) === "en",
    t = (fr: string, enText: string) => (en ? enText : fr);
  const rows =
    c?.articles.filter((a) => {
      const info = identity(c, a);
      if (family === "archived") return info.archived;
      if (info.archived) return false;
      if (!family) return true;
      return [info.family, ...info.secondary].some((i) =>
        family === "audio" ? i !== 1 : family === families[i][0],
      );
    }) ?? [];
  const item = rows.find((a) => a.id === id) ?? rows[0];

  function openArticle(articleId: string) {
    select(articleId);
    void api.showArticle(articleId);
  }

  useEffect(() => {
    api.onState((state) => {
      receive(state);
      set(state.catalog);
    });
    api.list().then(list);
    api.onAbout(() => show(true));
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
        filter("");
        select("");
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
  return (
    <main className={theme}>
      <header>
        {logo}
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
          <nav>
            <button aria-pressed={left} onClick={() => L(!left)}>
              {t("Familles", "Families")}
            </button>
            <span />
            <button aria-pressed={right} onClick={() => R(!right)}>
              {t("Inspecteur", "Inspector")}
            </button>
          </nav>
          <div className="panes">
            {left && (
              <aside>
                <h3>{t("Familles", "Families")}</h3>
                <button aria-pressed={!family} onClick={() => filter("")}>
                  {t("Toutes", "All")}
                </button>
                <button
                  aria-pressed={family === "audio"}
                  onClick={() => filter("audio")}
                >
                  {t("Sonorisation", "Sound")}
                </button>
                {[0, 2, 3, 1].map((i) => {
                  const [key, fr, english] = families[i];
                  const label = t(fr, english).split(" › ").at(-1);
                  return (
                    <button
                      aria-label={label}
                      key={key}
                      aria-pressed={family === key}
                      onClick={() => filter(key)}
                    >
                      {i === 1 ? "" : "　↳ "}
                      {label}
                    </button>
                  );
                })}
                <button
                  aria-pressed={family === "archived"}
                  onClick={() => filter("archived")}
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
              {rows.map((a) => (
                <button
                  key={a.id}
                  aria-pressed={item === a}
                  onClick={() => select(a.id)}
                  onDoubleClick={() => openArticle(a.id)}
                >
                  <small>{identity(c, a).code}</small>
                  {displayTitle(identity(c, a), designation(a), en)}
                </button>
              ))}
            </section>
            {right && (
              <aside className="right">
                <h3>{t("Inspecteur", "Inspector")}</h3>
                {item && (
                  <>
                    <small>{identity(c, item).code}</small>
                    <h2>
                      {displayTitle(identity(c, item), designation(item), en)}
                    </h2>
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
          <p>0.2.0-dev.0 · Gérald Niel · GPL-3.0-or-later</p>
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
  const [catalog, set] = useState<Snapshot>(),
    [id, select] = useState("");
  useEffect(() => {
    api.onState((state) => {
      receive(state);
      set(state.catalog);
    });
    api.current().then((state) => {
      receive(state);
      select(state.article!);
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
