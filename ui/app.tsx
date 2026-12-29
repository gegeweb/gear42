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
import image from "../resources/branding/gear42-vintage.png";
const logo = <img src={image} alt="Gear42" />;
function App() {
  const [catalogs, list] = useState<Catalog[]>([]),
    [c, set] = useState<Snapshot>(),
    [name, input] = useState(""),
    [family, filter] = useState(""),
    [id, select] = useState(""),
    [left, L] = useState(true),
    [right, R] = useState(true),
    [mode, modal] = useState(""),
    [draft, edit] = useState(""),
    [about, show] = useState(false),
    [language, lang] = useState("fr");
  const en = (c?.locale ?? language) === "en",
    t = (fr: string, enText: string) => (en ? enText : fr);
  const rows =
    c?.articles.filter(
      (a) =>
        !family ||
        a.family_id === family ||
        c.families.find((f) => f.id === a.family_id)?.parent_id === family,
    ) ?? [];
  const item = rows.find((a) => a.id === id) ?? rows[0];
  const dirty = mode === "edit" && draft !== item?.name;
  useEffect(() => {
    api.list().then(list);
    api.onAbout(() => show(true));
  }, []);
  useEffect(() => {
    document.documentElement.lang = en ? "en" : "fr";
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    if (dirty) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, en]);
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
  function close() {
    if (
      !dirty ||
      confirm(t("Abandonner les modifications ?", "Discard changes?"))
    )
      modal("");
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
    <main className={c?.theme ?? "dark"}>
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
                {c.families.map((f) => (
                  <button
                    aria-label={f[c.locale]}
                    key={f.id}
                    aria-pressed={family === f.id}
                    onClick={() => filter(f.id)}
                  >
                    {f.parent_id ? "　↳ " : ""}
                    {f[c.locale]}
                  </button>
                ))}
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
                  onDoubleClick={() => modal("read")}
                >
                  <small>{a.code}</small>
                  {a.name}
                </button>
              ))}
            </section>
            {right && (
              <aside className="right">
                <h3>{t("Inspecteur", "Inspector")}</h3>
                {item && (
                  <>
                    <small>{item.code}</small>
                    <h2>{item.name}</h2>
                    <button className="primary" onClick={() => modal("read")}>
                      {t("Consulter", "View")}
                    </button>
                  </>
                )}
              </aside>
            )}
          </div>
        </>
      )}
      {mode && (
        <Dialog close={close}>
          {mode === "new" ? (
            <>
              <h2>{t("Nouveau catalogue", "New catalog")}</h2>
              {create}
            </>
          ) : (
            item && (
              <>
                <small>{item.code}</small>
                <h2>
                  {mode === "read"
                    ? t("Vue d’ensemble", "Overview")
                    : t("Identification", "Identification")}
                </h2>
                {mode === "read" ? (
                  <>
                    <p>{item.name}</p>
                    <button
                      className="primary"
                      onClick={() => {
                        edit(item.name);
                        modal("edit");
                      }}
                    >
                      {t("Modifier", "Edit")}
                    </button>
                  </>
                ) : (
                  <>
                    <label>
                      {t("Désignation", "Name")}{" "}
                      <input
                        maxLength={120}
                        value={draft}
                        onChange={(e) => edit(e.target.value)}
                      />
                    </label>
                    <p>
                      {dirty
                        ? t("Modifications non enregistrées", "Unsaved changes")
                        : ""}
                    </p>
                    <button
                      className="primary"
                      disabled={!draft.trim()}
                      onClick={() => apply(api.rename(item.id, draft))}
                    >
                      {t("Enregistrer", "Save")}
                    </button>
                  </>
                )}
              </>
            )
          )}
        </Dialog>
      )}
      {about && (
        <Dialog close={() => show(false)}>
          {logo}
          <h2>Gear42 — Don't PIMic!</h2>
          <p>0.1.0 · Gérald Niel · GPL-3.0-or-later</p>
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
createRoot(document.getElementById("root")!).render(<App />);
