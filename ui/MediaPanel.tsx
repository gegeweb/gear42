import React, { useState, useEffect, useRef } from "react";
import {
  groups,
  library,
  attach,
  type Attachment,
  type RecordEntry,
} from "./media";
import type { Translate } from "./identity";
import "./media.css";

export function Illustration({ id, crop }: { id: string; crop: boolean }) {
  const rear = id === "back",
    side = id === "side",
    drawing = id === "drawing";
  return (
    <svg viewBox="0 0 220 124" aria-hidden="true" className="media-art">
      <ellipse cx="110" cy="112" rx="53" ry="5" fill="#121720" opacity=".22" />
      <g transform={crop ? "translate(-67 -40) scale(1.6)" : ""}>
        <path
          d="M75 15L99 9H148L155 17V99L141 109H75Z"
          fill="#373a3d"
          stroke="#171819"
        />
        <rect
          x="73"
          y="15"
          width="69"
          height="96"
          rx="5"
          fill="#14171a"
          stroke="#43474b"
          strokeWidth="2"
        />
        {rear ? (
          <g>
            <rect x="85" y="44" width="45" height="36" rx="3" fill="#303338" />
            {[97, 118].map((x) => (
              <circle
                key={x}
                cx={x}
                cy="60"
                r="8"
                fill="#111"
                stroke="#6590b3"
                strokeWidth="2"
              />
            ))}
            <path d="M93 73h9m11 0h9" stroke="#bbb" />
          </g>
        ) : side ? (
          <g>
            <rect
              x="98"
              y="34"
              width="20"
              height="51"
              rx="7"
              stroke="#383b40"
              fill="#080909"
            />
            <circle cx="108" cy="97" r="4" fill="#aaa" />
          </g>
        ) : (
          <g>
            {[30, 25, 11].map((r, i) => (
              <circle
                key={r}
                cx="107"
                cy="61"
                r={r}
                fill={["#090a0d", "#303337", "#111"][i]}
                stroke="#48494a"
              />
            ))}
            {Array.from({ length: 28 }, (_, i) => (
              <path
                key={i}
                d={`M78 ${20 + i * 3}h59`}
                stroke="#101214"
                strokeWidth="1.7"
              />
            ))}
            <rect x="100" y="100" width="15" height="3" fill="#f58232" />
          </g>
        )}
        {drawing && (
          <path d="M58 15h10m-5 0v96m-5 0h10M166 15v96" stroke="#fa852e" />
        )}
      </g>
    </svg>
  );
}

type Props = {
  rows: Attachment[];
  editing: boolean;
  history: RecordEntry[];
  change: (rows: Attachment[]) => void;
  t: Translate;
};
export function MediaPanel({ rows, editing, history, change, t }: Props) {
  const assets = library(t),
    names = groups(t),
    asset = (id: string) => assets.find((a) => a.id === id)!;
  const [proofView, setProofView] = useState(false),
    [libraryView, setLibraryView] = useState(false);
  const [query, search] = useState(""),
    [group, filter] = useState(-1),
    [lang, language] = useState(""),
    [status, limit] = useState(0),
    [scope, visibility] = useState(""),
    [detail, expand] = useState(""),
    [preview, show] = useState(""),
    [pick, selectGroup] = useState(-1),
    [selected, select] = useState<string[]>([]),
    [source, mode] = useState(0),
    [log, journal] = useState(false),
    [chapter, seek] = useState(0),
    [term, find] = useState(""),
    [confirm, remove] = useState("");
  const initial = names
    .map((_, i) => i)
    .filter((i) => rows.some((r) => r.group === i))
    .slice(0, 2);
  const [open, fold] = useState(initial);
  const [filteredOpen, filteredFold] = useState(names.map((_, i) => i));
  const filtering = !!(query || lang || scope || status || group >= 0);
  const expandedGroups = filtering ? filteredOpen : open;
  const toggleGroups = filtering ? filteredFold : fold;
  useEffect(() => {
    filteredFold(names.map((_, i) => i));
  }, [query, lang, scope, status, group]);
  const originIndex = useRef(-1),
    scroll = useRef(0);
  const sources = [
    t("Médiathèque", "Library"),
    t("Importer une copie", "Import copy"),
    t("Fichier référencé", "Referenced file"),
    "URL",
  ];
  const publicLabel = t("Public autorisé", "Public allowed"),
    internal = t("Interne", "Internal");
  const states = [
    t("Disponible", "Available"),
    t("À vérifier", "Check required"),
    t("Indisponible", "Unavailable"),
  ];
  const close = () => {
    show("");
    selectGroup(-1);
    requestAnimationFrame(() => {
      const panel = document.getElementById("details");
      if (panel) panel.scrollTop = scroll.current;
      const buttons = document.querySelectorAll<HTMLElement>(".media button");
      buttons[originIndex.current]?.focus({ preventScroll: true });
    });
  };
  const enter = (id: string, index = -1, proof = false, shared = false) => {
    setProofView(proof);
    setLibraryView(shared);
    originIndex.current = Array.from(
      document.querySelectorAll(".media button"),
    ).indexOf(document.activeElement!);
    const panel = document.getElementById("details");
    scroll.current = panel?.scrollTop ?? 0;
    if (panel) panel.scrollTop = 0;
    show(id);
    seek(0);
    selectGroup(index);
    select([]);
    find("");
    mode(0);
  };
  useEffect(() => {
    if (!preview && pick < 0) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [preview, pick]);
  useEffect(() => {
    if (!editing) {
      selectGroup(-1);
      remove("");
    }
  }, [editing]);
  const update = (id: string, patch: Partial<Attachment>) =>
    change(
      rows.map((r) =>
        r.id === id
          ? { ...r, ...patch }
          : patch.main
            ? { ...r, main: false }
            : r,
      ),
    );
  const images = rows.filter((r) => r.group === 0);
  function move(id: string, offset: number) {
    const next = [...rows],
      i = next.findIndex((r) => r.id === id),
      j = next.indexOf(images[images.findIndex((r) => r.id === id) + offset]);
    if (j < 0) return;
    [next[i], next[j]] = [next[j], next[i]];
    change(next);
  }
  const label = (r: Attachment) => r.role || asset(r.id).title;
  const matches = (a: string, q: string) =>
    a.toLowerCase().includes(q.trim().toLowerCase());
  const belongs = (r: Attachment, i: number) =>
    (r.group === i &&
      !r.evidenceOnly &&
      (!scope || scope === (r.publish ? "public" : "internal"))) ||
    (i === 5 && r.proof && scope !== "public");
  const [limited, restrict] = useState(false);
  const allowed = rows.filter((r) => !limited || editing || r.id !== "test");
  const visible = allowed.filter((r) => {
    const a = asset(r.id);
    return (
      (group < 0 ? belongs(r, r.group) || belongs(r, 5) : belongs(r, group)) &&
      (!status || a.status === status) &&
      (!lang || a.lang.includes(lang)) &&
      matches(
        [a.id, a.title, a.format, a.info, r.role, r.caption].join(" "),
        query,
      )
    );
  });
  const allExpanded = names.every(
    (_, i) =>
      expandedGroups.includes(i) ||
      (group >= 0 && group !== i) ||
      (!(editing && !filtering) && !visible.some((r) => belongs(r, i))),
  );
  const reset = () => {
    search("");
    filter(-1);
    language("");
    limit(0);
    visibility("");
  };
  const back = (
    <button autoFocus aria-label={t("Retour", "Back")} onClick={close}>
      ← {t("Retour", "Back")}
    </button>
  );
  if (pick >= 0 && editing)
    return (
      <div className="media">
        <div className="media-bar">
          {back}
          <strong>{t("Ajouter une ressource", "Add resource")}</strong>
          <small>
            {t("Simulation · Aucun fichier lu", "Simulation · No files read")}
          </small>
        </div>
        <div className="media-bar">
          <select
            aria-label={t("Source", "Source")}
            value={source}
            onChange={(e) => mode(+e.target.value)}
          >
            {sources.map((s, i) => (
              <option key={i} value={i}>
                {s}
              </option>
            ))}
          </select>
          <select
            aria-label={t("Rubrique", "Group")}
            value={pick}
            onChange={(e) => selectGroup(+e.target.value)}
          >
            {names.map((s, i) => (
              <option key={i} value={i}>
                {s}
              </option>
            ))}
            <option value={6}>{t("Toutes", "All")}</option>
          </select>
          <input
            placeholder={t("Rechercher dans la démo", "Search demo")}
            value={term}
            onChange={(e) => find(e.target.value)}
          />
        </div>
        {assets
          .filter(
            (a) =>
              (pick === 6 || a.group === pick) &&
              matches(a.title + " " + a.format, term),
          )
          .map((a) => {
            const used = rows.some((r) => r.id === a.id && !r.evidenceOnly);
            return (
              <label key={a.id} className="media-bar">
                <input
                  type="checkbox"
                  disabled={used}
                  checked={used || selected.includes(a.id)}
                  onChange={(e) =>
                    select(
                      e.target.checked
                        ? [...selected, a.id]
                        : selected.filter((id) => id !== a.id),
                    )
                  }
                />
                <b>{a.title}</b>
                {a.format} · {a.info} {used && t("Déjà liée", "Already linked")}
              </label>
            );
          })}
        <div className="media-bar">
          <button onClick={close}>
            {t("Annuler cet ajout", "Cancel addition")}
          </button>
          <button
            className="primary"
            disabled={!selected.length}
            onClick={() => {
              const added = selected.map((id) => ({
                ...(rows.find((r) => r.id === id) ?? attach(asset(id))),
                evidenceOnly: false,
                source,
              }));
              change([
                ...rows.filter((r) => !selected.includes(r.id)),
                ...added,
              ]);
              reset();
              fold([...open, ...added.map((r) => r.group)]);
              expand(added[0].group + added[0].id);
              close();
            }}
          >
            {t("Ajouter au brouillon", "Add to draft")} ({selected.length})
          </button>
          {internal}
        </div>
      </div>
    );
  if (preview && rows.some((r) => r.id === preview)) {
    const a = asset(preview),
      r = rows.find((r) => r.id === preview)!;
    return (
      <div className="media">
        <div className="media-bar">
          {back}
          <b>{a.title}</b>
          {a.format} · {proofView ? "C" : r.revision}
        </div>
        {libraryView && (
          <div className="media-extra">
            <strong>
              {t("Médiathèque · Simulation", "Library · Simulation")}
            </strong>
            <div>
              {names[a.group]} · {sources[r.source]} · {a.info}
            </div>
            <div>
              {t(
                "Source fictive · Catalogue de démonstration",
                "Fictitious source · Demo catalog",
              )}
            </div>
            {a.id === "manual" && (
              <div>
                {t(
                  "Révisions B et C · Preuve liée à C",
                  "Revisions B and C · Evidence linked to C",
                )}
              </div>
            )}
          </div>
        )}
        <div className="media-view">
          {!a.group ? (
            <Illustration id={a.id} crop={r.crop} />
          ) : (
            <>
              <strong>{a.title}</strong>
              <p>{a.info}</p>
              <p>{a.detail}</p>
            </>
          )}
          {a.group === 3 && (
            <>
              <progress max="270" value={chapter} />
              <div className="media-bar">
                {[0, 40, 130].map((v, i) => (
                  <button
                    key={v}
                    aria-pressed={chapter === v}
                    onClick={() => seek(v)}
                  >
                    {["00:00", "00:40", "02:10"][i]} ·{" "}
                    {
                      [
                        "Intro",
                        t("Installation", "Setup"),
                        t("Utilisation", "Usage"),
                      ][i]
                    }
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div>
          {r.caption} · {t("Aperçu simulé", "Simulated preview")} ·{" "}
          {states[a.status]}
        </div>
      </div>
    );
  }
  function editor(r: Attachment, i: number) {
    const a = asset(r.id);
    return (
      <div className="media-extra">
        <div className="media-bar">
          {a.detail} · {sources[r.source]} · {states[a.status]}{" "}
          <button onClick={() => enter(r.id, -1, i !== r.group, true)}>
            {t("Voir dans la médiathèque", "View in library")}
          </button>
          {r.proof && t(" · Preuve interne", " · Internal evidence")}
        </div>
        {r.caption && <div>{r.caption}</div>}
        {editing && i === r.group && (
          <>
            <div className="media-bar">
              <label>
                {t("Rôle", "Role")}{" "}
                <input
                  value={r.role}
                  placeholder={a.title}
                  onChange={(e) => update(r.id, { role: e.target.value })}
                />
              </label>
              <label>
                {t("Légende", "Caption")}{" "}
                <input
                  value={r.caption}
                  onChange={(e) => update(r.id, { caption: e.target.value })}
                />
              </label>
              {r.id === "manual" && (
                <label>
                  {t("Révision", "Revision")}{" "}
                  <select
                    value={r.revision}
                    onChange={(e) => update(r.id, { revision: e.target.value })}
                  >
                    <option>C</option>
                    <option>B</option>
                  </select>
                </label>
              )}
              {i !== 5 && (
                <label>
                  <input
                    type="checkbox"
                    checked={r.publish}
                    onChange={(e) =>
                      update(r.id, { publish: e.target.checked })
                    }
                  />
                  {publicLabel}
                </label>
              )}
            </div>
            <div className="media-bar">
              {i === 0 && (
                <>
                  <button onClick={() => update(r.id, { main: !r.main })}>
                    {r.main
                      ? t("Retirer l’étoile", "Clear star")
                      : t(
                          "Définir comme visuel principal",
                          "Set as main image",
                        )}
                  </button>
                  <button
                    aria-pressed={r.crop}
                    onClick={() => update(r.id, { crop: !r.crop })}
                  >
                    {t("Recadrer", "Crop")}
                  </button>
                  {[-1, 1].map((n) => (
                    <button
                      key={n}
                      disabled={!images[images.indexOf(r) + n]}
                      onClick={() => move(r.id, n)}
                    >
                      {n < 0
                        ? t("← Avant", "← Earlier")
                        : t("Après →", "Later →")}
                    </button>
                  ))}
                </>
              )}
              {confirm === r.id ? (
                <>
                  {t(
                    "La ressource partagée sera conservée.",
                    "Shared asset will be kept.",
                  )}
                  <button
                    onClick={() => {
                      if (r.proof)
                        update(r.id, { publish: false, evidenceOnly: true });
                      else change(rows.filter((row) => row !== r));
                      remove("");
                      expand("");
                    }}
                  >
                    {t("Confirmer le retrait", "Confirm removal")}
                  </button>
                  {r.proof &&
                    t("La preuve restera liée", "Evidence link retained")}
                  <button onClick={() => remove("")}>
                    {t("Garder", "Keep")}
                  </button>
                </>
              ) : (
                <button onClick={() => remove(r.id)}>
                  {t("Retirer de la fiche", "Unlink from item")}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    );
  }
  return (
    <div className="media">
      <div className="media-bar media-top">
        <strong>
          {visible.length !== allowed.length ? visible.length + " / " : ""}
          {allowed.length}{" "}
          {allowed.length === 1
            ? t("ressource", "resource")
            : t("ressources", "resources")}
        </strong>
        {[1, 2].map((n) => (
          <button
            key={n}
            aria-pressed={status === n}
            onClick={() => limit(status === n ? 0 : n)}
          >
            {allowed.filter((r) => asset(r.id).status === n).length} ·{" "}
            {states[n]}
          </button>
        ))}
        <span />
        {!editing && (
          <button
            aria-pressed={limited}
            onClick={() => {
              restrict(!limited);
              journal(false);
            }}
          >
            {t("Accès limité · démo", "Limited access · demo")}
          </button>
        )}
        <button aria-pressed={log} onClick={() => journal(!log)}>
          {t("Historique", "History")}
        </button>
        {editing && (
          <button className="primary" onClick={() => enter("", 6)}>
            {t("+ Ajouter une ressource", "+ Add resource")}
          </button>
        )}
      </div>
      {log && (
        <div className="media-extra">
          {!history.length &&
            t("Aucune modification enregistrée", "No saved changes")}
          {history
            .filter(
              (h) =>
                !limited ||
                editing ||
                JSON.stringify(h.before.find((r) => r.id === "test")) ===
                  JSON.stringify(h.after.find((r) => r.id === "test")),
            )
            .map((h) => (
              <p key={h.time}>
                {new Date(h.time).toLocaleString()} ·{" "}
                {assets
                  .filter((a) => !limited || editing || a.id !== "test")
                  .filter(
                    (a) =>
                      JSON.stringify(h.before.find((r) => r.id === a.id)) !==
                        JSON.stringify(h.after.find((r) => r.id === a.id)) ||
                      h.before.findIndex((r) => r.id === a.id) !==
                        h.after.findIndex((r) => r.id === a.id),
                  )
                  .map((a) => a.title)
                  .join(", ")}
              </p>
            ))}
        </div>
      )}
      <div className="media-bar">
        <input
          type="search"
          placeholder={t("Rechercher…", "Search…")}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label={t("Type", "Type")}
          value={group}
          onChange={(e) => filter(+e.target.value)}
        >
          <option value="-1">{t("Tous les types", "All types")}</option>
          {names.map((n, i) => (
            <option key={i} value={i}>
              {n}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Langue", "Language")}
          value={lang}
          onChange={(e) => language(e.target.value)}
        >
          <option value="">{t("Langues", "Languages")}</option>
          <option>FR</option>
          <option>EN</option>
        </select>
        <select
          aria-label={t("Diffusion", "Sharing")}
          value={scope}
          onChange={(e) => visibility(e.target.value)}
        >
          <option value="">{t("Diffusion", "Sharing")}</option>
          <option value="public">{publicLabel}</option>
          <option value="internal">{internal}</option>
        </select>
        <span />
        <button
          onClick={() =>
            toggleGroups(allExpanded ? [] : names.map((_, i) => i))
          }
        >
          {allExpanded
            ? t("Tout réduire", "Collapse all")
            : t("Tout développer", "Expand all")}
        </button>
      </div>
      {(query || lang || group >= 0 || scope || status > 0) && (
        <div>
          {!visible.length && t("Aucun résultat · ", "No results · ")}
          <button onClick={reset}>
            {t("Effacer les filtres", "Clear filters")}
          </button>
        </div>
      )}
      {names.map((name, i) => {
        const items = visible.filter((r) => belongs(r, i)),
          expanded = expandedGroups.includes(i);
        if (
          (group >= 0 && group !== i) ||
          (!items.length && (!editing || visible.length !== allowed.length))
        )
          return null;
        const chosen = items.find((r) => detail === i + r.id);
        return (
          <div className="media-group" key={i}>
            <div className="media-bar media-group-title">
              <button
                aria-expanded={expanded}
                onClick={() =>
                  toggleGroups(
                    expandedGroups.includes(i)
                      ? expandedGroups.filter((v) => v !== i)
                      : [...expandedGroups, i],
                  )
                }
              >
                {expanded ? "⌄" : "›"}　{name} ({items.length})
              </button>
              <span />
              {items.some((r) => asset(r.id).status > 0) && (
                <small>
                  ⚠ {items.filter((r) => asset(r.id).status > 0).length}
                </small>
              )}
              {editing && (
                <button onClick={() => enter("", i)}>
                  {t("+ Ajouter", "+ Add")}
                </button>
              )}
            </div>
            {expanded && (
              <>
                <div className={i === 0 ? "media-grid" : ""}>
                  {items.map((r) => {
                    const a = asset(r.id),
                      key = i + r.id,
                      proof = i !== r.group;
                    const toggle = (
                      <button
                        aria-label={t("Détails · ", "Details · ") + label(r)}
                        aria-expanded={detail === key}
                        onClick={() => {
                          expand(detail === key ? "" : key);
                          remove("");
                        }}
                      >
                        {detail === key ? "−" : "+"}
                      </button>
                    );
                    return i === 0 ? (
                      <div
                        key={key}
                        className="media-card"
                        draggable={editing}
                        onDragStart={(e) =>
                          e.dataTransfer.setData(
                            "application/x-gear42-media",
                            r.id,
                          )
                        }
                        onDragOver={(e) => {
                          if (editing) e.preventDefault();
                        }}
                        onDrop={(e) => {
                          if (!editing) return;
                          e.preventDefault();
                          const from = images.findIndex(
                            (x) =>
                              x.id ===
                              e.dataTransfer.getData(
                                "application/x-gear42-media",
                              ),
                          );
                          if (from >= 0) {
                            const ordered = images.slice();
                            ordered.splice(
                              images.indexOf(r),
                              0,
                              ...ordered.splice(from, 1),
                            );
                            change(
                              rows.map((row) =>
                                row.group === 0 ? ordered.shift()! : row,
                              ),
                            );
                          }
                        }}
                      >
                        <button
                          className="media-thumb"
                          aria-label={t("Aperçu · ", "Preview · ") + label(r)}
                          onClick={() => enter(r.id)}
                        >
                          <Illustration id={r.id} crop={r.crop} />
                        </button>
                        <div className="media-bar">
                          <button
                            className="media-star"
                            aria-label={
                              t("Visuel principal · ", "Main image · ") +
                              label(r)
                            }
                            disabled={!editing}
                            aria-pressed={r.main}
                            onClick={() => update(r.id, { main: !r.main })}
                          >
                            {r.main ? "★" : "☆"}
                          </button>
                          <span>{label(r)}</span>
                          {toggle}
                        </div>
                        <small>{r.publish ? publicLabel : internal}</small>
                      </div>
                    ) : (
                      <React.Fragment key={key}>
                        <div className="media-line">
                          <code>{a.format}</code>
                          <button onClick={() => enter(r.id, -1, proof)}>
                            {label(r)}
                          </button>
                          <small>
                            {proof
                              ? t("Poids · p. 7", "Weight · p. 7")
                              : a.info}{" "}
                            · {proof ? "C" : r.revision}
                          </small>
                          <small>
                            {r.publish && !proof ? publicLabel : internal}
                          </small>
                          <small className={a.status ? "media-alert" : ""}>
                            {a.status ? "⚠ " : "✓ "}
                            {states[a.status]}
                          </small>
                          {toggle}
                        </div>
                        {key === detail && editor(r, i)}
                      </React.Fragment>
                    );
                  })}
                </div>
                {i === 0 && chosen && editor(chosen, i)}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
