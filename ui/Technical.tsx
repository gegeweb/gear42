import React, { useState } from "react";
import {
  applicable,
  effective,
  formatted,
  span,
  type Entry,
  type Sheet,
  type Revision,
} from "./technicalDemo";
import type { Translate } from "./identity";
import "./technical.css";

export function Technical({
  sheet: s,
  change,
  editing,
  t,
  family,
  revisions,
  fold,
  setFold,
  focus,
  restored,
}: {
  sheet: Sheet;
  change: (sheet: Sheet) => void;
  editing: boolean;
  t: Translate;
  family: string;
  revisions: Revision[];
  fold: Record<number, boolean>;
  setFold: (v: Record<number, boolean>) => void;
  focus: string;
  restored: (note: string) => void;
}) {
  const [query, search] = useState(""),
    [filter, select] = useState(""),
    [detail, show] = useState(focus),
    [kilo, scale] = useState(false);
  const [filteredFold, setFilteredFold] = useState<Record<number, boolean>>({});
  const filtering = !!query || !!filter;
  const [history, compare] = useState(false),
    [from, setFrom] = useState(Math.max(0, revisions.length - 2)),
    [to, setTo] = useState(revisions.length - 1),
    [reason, setReason] = useState("");
  const groups = [
    t("Acoustique", "Acoustics"),
    t("Électricité", "Electrical"),
    "Installation",
    t("Connectique", "Connectors"),
    t("Construction", "Construction"),
    "Exceptions",
  ];
  const levels = [
    t("Obligatoire", "Required"),
    t("Attendu", "Expected"),
    t("Facultatif", "Optional"),
    t("Sans objet", "Not applicable"),
  ];
  const entries = Object.entries(s),
    name = (e: Entry) => t(...e.name);
  const missing = (id: string) => !effective(id, s);
  const counted = entries.filter(
    ([id, e]) =>
      applicable(e) && e.level < 2 && (e.group !== 3 || id === "port"),
  );
  const complete = (id: string) =>
    !missing(id) &&
    (id !== "port" ||
      entries.every(
        ([key, e]) => e.group !== 3 || !applicable(e) || !missing(key),
      ));
  function score(rows: typeof entries) {
    const done = rows.filter(([id]) => complete(id)).length;
    return rows.length ? done + "/" + rows.length : "—";
  }
  const required = counted.filter(([, e]) => !e.level),
    expected = counted.filter(([, e]) => e.level);
  const normalize = (text: string) =>
    text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const matches = ([id, e]: [string, Entry]) =>
    (editing || !missing(id)) &&
    normalize(name(e) + " " + e.unit).includes(normalize(query.trim())) &&
    (!filter ||
      (filter === "missing" && applicable(e) && missing(id) && e.level < 2) ||
      (filter === "required" && applicable(e) && missing(id) && !e.level) ||
      (filter === "pinned" && applicable(e) && e.pinned) ||
      (filter === "exceptions" && !applicable(e)) ||
      (filter === "locked" && e.locked) ||
      (filter === "review" && !e.verified));
  function patch(id: string, part: Partial<Entry>) {
    const next = { ...s, [id]: { ...s[id], ...part } };
    if (
      (id === "low" || id === "high") &&
      ("value" in part || "excluded" in part)
    )
      next.span = { ...s.span, verified: false };
    change(next);
  }
  function edit(id: string, value: string) {
    patch(id, {
      value: id === "impedance" ? value.replace(",", ".") : value,
      verified: false,
    });
  }
  function toggleAll(value: boolean) {
    (filtering ? setFilteredFold : setFold)(
      Object.fromEntries(groups.map((_, i) => [i, value])),
    );
  }
  function addPort() {
    const id = crypto.randomUUID();
    change({
      ...s,
      [id]: {
        ...s.port,
        value: "1",
        locked: false,
        verified: false,
        pinned: false,
        excluded: false,
        source: "",
        confidence: 0,
      },
    });
    setFold({ ...fold, 3: true });
    search("");
    select("");
  }
  const missingRequired = required.filter(([id]) => !complete(id)).length;
  const left = revisions[from].sheet,
    right = revisions[to].sheet;
  const differences = Object.keys(left).filter(
    (id) =>
      right[id] &&
      (left[id].value !== right[id].value || left[id].unit !== right[id].unit),
  );
  React.useEffect(() => {
    if (focus)
      document
        .getElementById("tech-" + focus)
        ?.scrollIntoView({ block: "center" });
  }, [focus]);
  return (
    <div className="tech">
      <div className="tech-head">
        <b>{family}</b>
        <button
          aria-label={t("Historique", "History")}
          aria-pressed={history}
          onClick={() => compare(!history)}
        >
          ↶ {t("Historique", "History")}
        </button>
      </div>
      {history && (
        <div className="tech-panel">
          <div className="tech-tools">
            {[from, to].map((v, i) => (
              <label key={i}>
                {i
                  ? t("Comparer à", "Compare to")
                  : t("Révision source", "Source revision")}{" "}
                <select
                  value={v}
                  onChange={(ev) => (i ? setTo : setFrom)(+ev.target.value)}
                >
                  {revisions.map((r, j) => (
                    <option value={j} key={j}>
                      #{j + 1} · {r.note || t("Modification", "Edit")}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {!differences.length && (
            <p>
              {t(
                "Aucune différence de valeur sur les propriétés communes.",
                "No value differences for shared properties.",
              )}
            </p>
          )}
          {differences.map((id) => (
            <div className="tech-tools" key={id}>
              <b>{name(left[id])}</b> {formatted(id, left, t)} →{" "}
              {formatted(id, right, t)}
              {s[id] && JSON.stringify(s[id]) !== JSON.stringify(right[id]) && (
                <small>
                  {t(
                    "Modification ultérieure · valeur actuelle",
                    "Later change · current value",
                  )}{" "}
                  {formatted(id, s, t)}
                </small>
              )}
              {editing && s[id] && (
                <button
                  disabled={
                    !!s[id].locked ||
                    !reason.trim() ||
                    !applicable(s[id]) ||
                    id === "span"
                  }
                  onClick={() => {
                    if (
                      JSON.stringify(s[id]) !== JSON.stringify(right[id]) &&
                      !confirm(
                        t(
                          "Remplacer la modification ultérieure du brouillon ?",
                          "Replace the later change in the draft?",
                        ),
                      )
                    )
                      return;
                    patch(id, {
                      value: left[id].value,
                      unit: left[id].unit,
                      source: left[id].source,
                      verified: false,
                    });
                    restored("#" + (from + 1) + " · " + reason);
                    show(id);
                    compare(false);
                    select("");
                    search("");
                    setFold({ ...fold, [s[id].group]: true });
                  }}
                >
                  {t("Reprendre", "Use")} #{from + 1}
                </button>
              )}
            </div>
          ))}
          {editing && (
            <>
              <input
                aria-label={t("Motif de restauration", "Restore reason")}
                placeholder={t(
                  "Motif de restauration obligatoire",
                  "Restore reason required",
                )}
                value={reason}
                onChange={(ev) => setReason(ev.target.value)}
              />
              <small>
                {t(
                  "La reprise remplace la valeur du brouillon. Vérifiez les changements avant d’enregistrer.",
                  "Restoring replaces the draft value. Check changes before saving.",
                )}
              </small>
            </>
          )}
        </div>
      )}
      <div className="tech-stats">
        <div>
          <small>{t("Complétude", "Completeness")}</small>
          <b>
            {counted.length
              ? Math.round(
                  (100 * counted.filter(([id]) => complete(id)).length) /
                    counted.length,
                ) + " %"
              : "—"}
          </b>
          <progress
            value={counted.filter(([id]) => complete(id)).length}
            max={counted.length || 1}
          />
        </div>
        {[required, expected].map((list, i) => (
          <div key={i}>
            <small>{levels[i]}</small>
            <b>{score(list)}</b>
            <progress
              value={list.filter(([id]) => complete(id)).length}
              max={list.length || 1}
            />
          </div>
        ))}
        <button
          onClick={() => select(filter === "pinned" ? "" : "pinned")}
          aria-pressed={filter === "pinned"}
        >
          ★ {entries.filter(([, e]) => applicable(e) && e.pinned).length} KPI
        </button>
      </div>
      <div className="tech-tools">
        <input
          type="search"
          aria-label={t("Rechercher une propriété", "Find a property")}
          placeholder={t("Rechercher une propriété…", "Find a property…")}
          value={query}
          onChange={(ev) => {
            setFilteredFold({});
            search(ev.target.value);
          }}
        />
        <select
          aria-label={t("Filtrer", "Filter")}
          value={filter}
          onChange={(ev) => {
            setFilteredFold({});
            select(ev.target.value);
          }}
        >
          <option value="">
            {t("Toutes les propriétés", "All properties")}
          </option>
          <option value="pinned">★ KPI</option>
          {editing && (
            <>
              <option value="required">
                {t("Obligatoires manquantes", "Missing required")}
              </option>
              <option value="missing">{t("À compléter", "Incomplete")}</option>
            </>
          )}
          <option value="review">{t("Non vérifiées", "Unverified")}</option>
          <option value="locked">{t("Verrouillées", "Locked")}</option>
          <option value="exceptions">Exceptions</option>
        </select>
        <button onClick={() => toggleAll(true)}>
          {t("Tout déplier", "Expand all")}
        </button>
        <button onClick={() => toggleAll(false)}>
          {t("Tout replier", "Collapse all")}
        </button>
      </div>
      {editing && missingRequired > 0 && (
        <button
          className="tech-alert"
          onClick={() => {
            search("");
            select("required");
            setFilteredFold({});
          }}
        >
          {t("Obligatoires manquantes", "Missing required")} · {missingRequired}
        </button>
      )}
      {!entries.some(matches) && <p>{t("Aucun résultat", "No results")}</p>}
      {groups.map((label, i) => {
        const rows = entries.filter(
          ([, e]) => (applicable(e) ? e.group : 5) === i,
        );
        const visible = rows.filter(matches);
        if (!visible.length) return null;
        const open = filtering
          ? (filteredFold[i] ?? true)
          : (fold[i] ??
            (i !== 5 && rows.some(([id, e]) => !missing(id) || !e.level)));
        return (
          <div className="tech-group" key={i}>
            <button
              className="tech-title"
              aria-expanded={open}
              onClick={() => {
                if (filtering) setFilteredFold({ ...filteredFold, [i]: !open });
                else setFold({ ...fold, [i]: !open });
              }}
            >
              {open ? "⌄" : "›"} {label}
              <small>{score(counted.filter(([, e]) => e.group === i))}</small>
            </button>
            {open &&
              visible.map(([id, e]) => {
                const disabled = e.locked || !applicable(e) || e.level === 3;
                const field = name(e);
                const manual = id === "span";
                return (
                  <React.Fragment key={id}>
                    <div className="tech-line" id={"tech-" + id}>
                      <button
                        className="star"
                        aria-label={"KPI · " + field}
                        aria-pressed={!!e.pinned}
                        disabled={!editing || !applicable(e) || e.level === 3}
                        onClick={() => patch(id, { pinned: !e.pinned })}
                      >
                        {e.pinned ? "★" : "☆"}
                      </button>
                      <button
                        className="tech-label"
                        aria-expanded={detail === id}
                        onClick={() => show(detail === id ? "" : id)}
                      >
                        {field}
                        {manual ? " ƒx" : ""}
                        {e.locked ? " 🔒" : e.verified ? " ✓" : ""}
                      </button>
                      <div className="tech-value">
                        {!editing || disabled || manual ? (
                          <b>{formatted(id, s, t, kilo)}</b>
                        ) : id === "active" ? (
                          <select
                            aria-label={field}
                            value={e.value}
                            onChange={(ev) => edit(id, ev.target.value)}
                          >
                            <option value="">—</option>
                            <option value="yes">{t("Oui", "Yes")}</option>
                            <option value="no">{t("Non", "No")}</option>
                          </select>
                        ) : (
                          <>
                            <input
                              aria-label={
                                field + (e.unit ? " (" + e.unit + ")" : "")
                              }
                              type={
                                id === "impedance" || !e.unit
                                  ? "text"
                                  : "number"
                              }
                              min="0"
                              value={e.value}
                              onChange={(ev) => edit(id, ev.target.value)}
                            />
                            {i === 3 ? (
                              <select
                                aria-label={t(
                                  "Type de connecteur",
                                  "Connector type",
                                )}
                                value={e.unit}
                                onChange={(ev) =>
                                  patch(id, {
                                    unit: ev.target.value,
                                    verified: false,
                                  })
                                }
                              >
                                <option>SpeakON</option>
                                <option>XLR</option>
                                <option>Jack</option>
                              </select>
                            ) : (
                              e.unit
                            )}
                          </>
                        )}
                      </div>
                      <small>
                        {!applicable(e)
                          ? e.excluded
                            ? t("Exclue", "Excluded")
                            : t("Hors nomenclature", "Unlisted")
                          : levels[e.level]}
                      </small>
                      <button
                        aria-label={t("Détail", "Details") + " · " + field}
                        aria-expanded={detail === id}
                        onClick={() => show(detail === id ? "" : id)}
                      >
                        {detail === id ? "−" : "+"}
                      </button>
                    </div>
                    {detail === id && (
                      <div className="tech-panel">
                        <b>
                          {t(
                            "Sources et vérification",
                            "Sources and verification",
                          )}
                        </b>
                        <small>
                          {e.direct
                            ? t("Ajout à l’article", "Article addition")
                            : family}{" "}
                          ·{" "}
                          {e.verified
                            ? t("Vérifiée", "Verified")
                            : t("Non vérifiée", "Unverified")}
                        </small>
                        {editing && e.locked && (
                          <input
                            placeholder={t(
                              "Motif de déverrouillage obligatoire",
                              "Unlock reason required",
                            )}
                            aria-label={t(
                              "Motif de déverrouillage",
                              "Unlock reason",
                            )}
                            value={e.unlockReason || ""}
                            onChange={(ev) =>
                              patch(id, { unlockReason: ev.target.value })
                            }
                          />
                        )}
                        {manual && (
                          <div>
                            {t(
                              "Fréquence haute − fréquence basse",
                              "Upper − lower frequency",
                            )}{" "}
                            = {span(s) || "—"} Hz{" "}
                            {editing && (
                              <label>
                                {t(
                                  "Surcharge manuelle (Hz)",
                                  "Manual override (Hz)",
                                )}
                                <input
                                  type="number"
                                  disabled={disabled}
                                  value={e.value}
                                  onChange={(ev) => edit(id, ev.target.value)}
                                />
                              </label>
                            )}
                          </div>
                        )}
                        {manual && editing && e.value && (
                          <div className="tech-tools">
                            <input
                              aria-label={t(
                                "Motif de surcharge",
                                "Override reason",
                              )}
                              value={e.reason || ""}
                              placeholder={t(
                                "Motif de surcharge obligatoire",
                                "Override reason required",
                              )}
                              onChange={(ev) =>
                                patch(id, { reason: ev.target.value })
                              }
                            />
                            <button
                              disabled={disabled}
                              onClick={() => edit(id, "")}
                            >
                              {t("Revenir au calcul", "Use calculation")}
                            </button>
                          </div>
                        )}
                        <div className="tech-tools">
                          <input
                            aria-label={t("Justificatif", "Evidence")}
                            readOnly={!editing}
                            placeholder={t(
                              "Document, page ou URL",
                              "Document, page or URL",
                            )}
                            value={e.source || ""}
                            onChange={(ev) =>
                              patch(id, {
                                source: ev.target.value,
                                verified: false,
                              })
                            }
                          />
                          <select
                            aria-label={t("Confiance", "Confidence")}
                            disabled={!editing}
                            value={e.confidence || 0}
                            onChange={(ev) =>
                              patch(id, { confidence: +ev.target.value })
                            }
                          >
                            {[
                              t("Non évaluée", "Unrated"),
                              t("Faible", "Low"),
                              t("Moyenne", "Medium"),
                              t("Élevée", "High"),
                            ].map((x, j) => (
                              <option key={j} value={j}>
                                {x}
                              </option>
                            ))}
                          </select>
                          {editing && (
                            <>
                              <button
                                disabled={missing(id) || !applicable(e)}
                                onClick={() =>
                                  patch(id, { verified: !e.verified })
                                }
                              >
                                {e.verified
                                  ? t("À revoir", "Review")
                                  : t("Vérifier", "Verify")}
                              </button>
                              <button
                                disabled={e.locked && !e.unlockReason?.trim()}
                                onClick={() =>
                                  patch(id, {
                                    locked: !e.locked,
                                    unlockReason: e.locked
                                      ? e.unlockReason
                                      : "",
                                  })
                                }
                              >
                                {e.locked
                                  ? t("Déverrouiller", "Unlock")
                                  : t("Verrouiller", "Lock")}
                              </button>
                            </>
                          )}
                        </div>
                        {editing && (
                          <div className="tech-tools">
                            {i !== 5 && (
                              <select
                                aria-label={t("Exigence", "Requirement")}
                                disabled={e.locked}
                                value={e.level}
                                onChange={(ev) =>
                                  patch(id, { level: +ev.target.value })
                                }
                              >
                                {levels.map((x, j) => (
                                  <option key={j} value={j}>
                                    {x}
                                  </option>
                                ))}
                              </select>
                            )}
                            {id !== "impedance" && (
                              <button
                                disabled={e.locked}
                                onClick={() =>
                                  patch(
                                    id,
                                    e.group === 5
                                      ? { direct: true, group: 2 }
                                      : { excluded: !e.excluded },
                                  )
                                }
                              >
                                {e.group === 5
                                  ? t("Ajouter à l’article", "Add to article")
                                  : e.excluded
                                    ? t("Réintégrer", "Reinstate")
                                    : t("Exclure", "Exclude")}
                              </button>
                            )}
                            {i === 3 && id !== "port" && (
                              <button
                                disabled={disabled}
                                onClick={() => {
                                  const next = { ...s };
                                  delete next[id];
                                  change(next);
                                }}
                              >
                                {t("Retirer", "Remove")}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            {open && i === 0 && !editing && (
              <button onClick={() => scale(!kilo)}>Hz ⇄ kHz</button>
            )}
            {open && i === 3 && editing && (
              <button onClick={addPort}>
                + {t("Ajouter un connecteur", "Add connector")}
              </button>
            )}
          </div>
        );
      })}
      {editing && !s.color && (
        <button
          onClick={() => {
            change({
              ...s,
              color: {
                group: 4,
                name: ["Couleur", "Colour"],
                value: "",
                unit: "",
                level: 2,
                direct: true,
              },
            });
            setFold({ ...fold, 4: true });
            select("");
            search("");
          }}
        >
          + {t("Ajouter une propriété", "Add property")} ·{" "}
          {t("Couleur", "Colour")}
        </button>
      )}
    </div>
  );
}
