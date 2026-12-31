import React, { useState } from "react";
import {
  checkLink,
  delta,
  makeLink,
  other,
  symmetric,
  touches,
  type Relation,
  type Target,
  type relations,
} from "./relations";
import type { Translate } from "./identity";
import { kinds } from "./freight";
import "./associations.css";

const clean = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function Associations({
  id,
  items,
  base,
  links,
  change,
  editing,
  t,
}: {
  id: string;
  items: Target[];
  base: ReturnType<typeof relations>;
  links: Relation[];
  change: (rows: Relation[]) => void;
  editing: boolean;
  t: Translate;
}) {
  const scroll = React.useRef(0);
  const [replacement, replace] = useState<Relation | null>(null);
  const [filteredFold, fold] = useState<Record<number, boolean>>({});
  const [query, search] = useState(""),
    [type, filter] = useState(""),
    [direction, orient] = useState(""),
    [state, status] = useState("");
  const [expanded, expand] = useState<Record<number, boolean>>({}),
    [detail, show] = useState(""),
    [journal, history] = useState(false),
    [preview, visit] = useState("");
  const [adding, add] = useState(""),
    [term, find] = useState(""),
    [target, pick] = useState(""),
    [archives, include] = useState(false),
    [reason, explain] = useState("");
  const groups = [
    t("Accessoires", "Accessories"),
    t("Dépendances", "Dependencies"),
    t("Compatibilités", "Compatibility"),
    "Composition",
    t("Conditionnements", "Packaging"),
    t(
      "Variantes, alternatives et remplacements",
      "Variants, alternatives and replacements",
    ),
  ];
  const roles = [
    [
      t("A pour accessoire", "Has accessory"),
      t("Est un accessoire de", "Accessory of"),
    ],
    [t("Nécessite", "Requires"), t("Est requis par", "Required by")],
    [t("Compatible avec", "Compatible with")],
    [t("Est composé de", "Composed of"), t("Fait partie de", "Part of")],
    [t("Se transporte dans", "Packed in"), t("Peut transporter", "Can carry")],
    [t("Variante de", "Variant of"), t("A pour variante", "Has variant")],
    [t("Alternative à", "Alternative to")],
    [t("Remplace", "Replaces"), t("Est remplacé par", "Replaced by")],
  ];
  const options = [
    [
      t("Facultatif", "Optional"),
      t("Recommandé", "Recommended"),
      t("Fourni", "Included"),
    ],
    [
      t("Permanent", "Always"),
      t("Conditionnel", "Conditional"),
      t("Au moins un parmi", "One of"),
    ],
    [
      t("Compatible", "Compatible"),
      t("Sous conditions", "Conditional"),
      t("Indéterminé", "Unknown"),
      t("Incompatible", "Incompatible"),
      t("En conflit", "Conflict"),
    ],
    [
      t("Fixe", "Fixed"),
      t("Optionnel", "Optional"),
      t("Alternatif", "Alternative"),
    ],
    [],
    [t("Finition", "Finish"), t("Longueur", "Length"), t("Édition", "Edition")],
    [
      t("Équivalente", "Equivalent"),
      t("Partielle", "Partial"),
      t("Sous conditions", "Conditional"),
    ],
    [t("Annoncé", "Announced"), t("Effectif", "Effective")],
  ];
  const item = (key: string) => items.find((a) => a.id === key)!;
  const role = (r: Relation, key = id) =>
    roles[r.type][r.from === key || symmetric(r.type) ? 0 : 1];
  const linked = (r: Relation) => item(other(r, id));
  const relevant = links.filter((l) => touches(l, id)),
    rows = relevant.filter((l) => !l.removed);
  const { changed, affected } = delta(base, links);
  const pending = (r: Relation) => changed.some((e) => e.after.id === r.id);
  const alert = (r: Relation) =>
    linked(r).archived || (r.type === 2 && r.option >= 2);
  const visible = (r: Relation) => (r.from === id ? r.publish : r.inverse);
  const publishable = (r: Relation) =>
    visible(r) &&
    !(r.type === 2 && r.option === 4) &&
    [item(id), linked(r)].every(
      (a) => a.status === 2 && !a.archived && !(editing && affected.has(a.id)),
    );
  const test = (a: Target, s: string) =>
    clean([a.code, a.name, a.search].join(" ")).includes(clean(s.trim()));
  const matches = (r: Relation) =>
    test(linked(r), query) &&
    (!type || +type === r.type) &&
    (!direction ||
      direction ===
        (symmetric(r.type) ? "both" : r.from === id ? "out" : "in")) &&
    (!state ||
      (
        {
          alert: alert(r),
          public: publishable(r),
          internal: !visible(r),
          draft: pending(r),
        } as Record<string, boolean>
      )[state]);
  const reset = () => {
    search("");
    filter("");
    orient("");
    status("");
  };
  function patch(r: Relation, part: Partial<Relation>) {
    change(links.map((l) => (l.id === r.id ? { ...l, ...part } : l)));
  }
  function begin(code: string, previous: Relation | null = null) {
    replace(previous);
    add(code);
    find("");
    pick("");
    history(false);
    show("");
    explain("");
    document.getElementById("details")?.scrollTo(0, 0);
  }
  const kind = Number(adding.split("-")[0]),
    rev = adding.endsWith("-1");
  const candidates = items.filter(
    (a) =>
      a.id !== id &&
      (!a.archived || archives) &&
      test(a, term) &&
      (kind !== 0 ||
        (rev
          ? item(id).kind === 1 && a.kind === 0
          : item(id).kind === 0 && a.kind === 1)) &&
      (kind !== 4 ||
        (rev
          ? item(id).kind === 2 && a.kind === 0
          : item(id).kind === 0 && a.kind === 2)) &&
      (kind !== 3 || (rev ? a : item(id)).kind === 3),
  );
  const candidate = makeLink("", rev ? target : id, rev ? id : target, kind);
  const unchanged =
    replacement &&
    replacement.type === kind &&
    other(replacement, id) === target &&
    (symmetric(kind) || candidate.from === replacement.from);
  const remaining = links.filter((l) => l.id !== replacement?.id);
  const problem = unchanged
    ? t("Lien inchangé", "Link unchanged")
    : target
      ? checkLink(candidate, remaining, t)
      : "";
  const original = relevant.find(
    (l) =>
      l.removed &&
      l.type === kind &&
      ((l.from === candidate.from && l.to === candidate.to) ||
        (symmetric(kind) && other(l, id) === target)),
  );
  const message = (r: Relation) =>
    r.type === 4
      ? t("Capacité", "Capacity") + " " + r.qty
      : [0, 1, 3].includes(r.type)
        ? "× " + r.qty + " · " + options[r.type][r.option]
        : options[r.type][r.option];
  const tools = (open: boolean) =>
    (isFiltering ? fold : expand)(
      Object.fromEntries(groups.map((_, i) => [i, open])),
    );
  const isFiltering = !!(query || direction || type || state);
  React.useEffect(() => fold({}), [query, direction, type, state]);
  const field = (
    r: Relation,
    key: "condition" | "note" | "proof",
    text: string,
  ) =>
    editing || r[key] ? (
      <label>
        {text}
        <input
          readOnly={!editing}
          value={r[key]}
          onChange={(ev) => patch(r, { [key]: ev.target.value })}
        />
      </label>
    ) : null;
  const log = base.journal.filter((e) => touches(e.after, id));
  const controls = (r: Relation) => {
    return (
      <div className="assoc-detail">
        <div className="assoc-fields">
          {[0, 1, 3, 4].includes(r.type) && (
            <label>
              {r.type === 4
                ? t("Capacité", "Capacity")
                : t("Quantité", "Quantity")}
              <input
                type="number"
                min="1"
                readOnly={!editing}
                value={r.qty || ""}
                onChange={(ev) => patch(r, { qty: +ev.target.value })}
              />
            </label>
          )}
          {options[r.type].length > 0 && (
            <label>
              {t("Paramètre", "Setting")}
              <select
                disabled={!editing}
                value={r.option}
                onChange={(ev) => patch(r, { option: +ev.target.value })}
              >
                {options[r.type].map((x, i) => (
                  <option value={i} key={x}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
          )}
          {r.type === 4 && r.from === id && (
            <button
              disabled={!editing}
              aria-pressed={r.preferred}
              onClick={() =>
                change(
                  links.map((link) =>
                    link.id === r.id
                      ? { ...link, preferred: !r.preferred }
                      : link.type === 4 && link.from === id
                        ? { ...link, preferred: false }
                        : link,
                  ),
                )
              }
            >
              ★ {t("Conditionnement préféré", "Preferred packaging")}
            </button>
          )}
          {field(r, "condition", t("Conditions ou usage", "Conditions or use"))}
          {field(r, "proof", t("Source ou justificatif", "Source or evidence"))}
          {field(r, "note", t("Note interne", "Internal note"))}
        </div>
        <div className="assoc-tools">
          {(["publish", "inverse"] as const).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                disabled={!editing}
                checked={r[key]}
                onChange={(ev) => patch(r, { [key]: ev.target.checked })}
              />
              {t("Publier depuis", "Publish from")}{" "}
              {item(key === "publish" ? r.from : r.to).code}
            </label>
          ))}
        </div>
        {editing && !adding && (
          <div className="assoc-tools">
            <button
              disabled={r.preferred}
              onClick={() =>
                begin(
                  r.type + "-" + (r.from === id || symmetric(r.type) ? 0 : 1),
                  r,
                )
              }
            >
              {t("Remplacer", "Replace")}
            </button>
            <input
              aria-label={t("Motif du retrait", "Removal reason")}
              placeholder={t("Motif du retrait", "Removal reason")}
              value={reason}
              onChange={(ev) => explain(ev.target.value)}
            />
            <button
              disabled={!reason.trim() || r.preferred}
              onClick={() => {
                if (base.links.some((l) => l.id === r.id))
                  patch(r, { removed: reason.trim(), reason: reason.trim() });
                else change(links.filter((l) => l.id !== r.id));
                show("");
                explain("");
                history(true);
              }}
            >
              {t("Retirer l’association", "Remove link")}
            </button>
            {r.preferred && (
              <small>
                {t(
                  "Choisir un autre conditionnement préféré avant retrait.",
                  "Select another preferred package before removal.",
                )}
              </small>
            )}
          </div>
        )}
      </div>
    );
  };
  if (preview) {
    const a = item(preview);
    return (
      <div className="assoc">
        <button
          onClick={() => {
            visit("");
            requestAnimationFrame(() =>
              document.getElementById("details")?.scrollTo(0, scroll.current),
            );
          }}
        >
          ← {t("Retour aux associations", "Back to associations")}
        </button>
        <div className="assoc-detail">
          <small>
            {a.code} · {t(...(kinds[a.kind] as [string, string]))}
          </small>
          <h2>{a.name}</h2>
          <small>
            {t("Fiche liée · consultation", "Associated item · view")}
          </small>
          {links
            .filter((r) => !r.removed && touches(r, a.id))
            .map((r) => (
              <p key={r.id}>
                {role(r, a.id)} · {item(other(r, a.id)).name} · {message(r)}
              </p>
            ))}
        </div>
      </div>
    );
  }
  return (
    <div className="assoc">
      <div className="assoc-tools top">
        <b>
          {rows.length} {rows.length === 1 ? "association" : "associations"}
        </b>
        <span>
          {rows.filter(alert).length} {t("à examiner", "to review")}
        </span>
        <span>
          {rows.filter(publishable).length}{" "}
          {t(
            rows.filter(publishable).length === 1 ? "publiable" : "publiables",
            "publishable",
          )}
        </span>
        <button
          onClick={() => {
            history(!journal);
            add("");
            explain("");
          }}
        >
          {t("Historique", "History")}
        </button>
        {editing && (
          <button className="primary" onClick={() => begin("0-0")}>
            + Association
          </button>
        )}
      </div>
      {editing && changed.length > 0 && (
        <details className="assoc-detail">
          <summary>
            {changed.length}{" "}
            {t("modification(s) · voir les impacts", "change(s) · view impact")}
          </summary>
          {[...affected].map((key) => (
            <p key={key}>
              {item(key).code} · {item(key).name}{" "}
              {item(key).status === 2
                ? t("→ À vérifier", "→ Pending review")
                : ""}
            </p>
          ))}
        </details>
      )}
      {journal && (
        <div className="assoc-detail">
          <b>{t("Historique des associations", "Relationship history")}</b>
          {!log.length && (
            <small>
              {t("Aucune modification enregistrée.", "No saved changes.")}
            </small>
          )}
          {log.map(({ after: r, before, date }, i) => (
            <p key={i}>
              {new Date(date).toLocaleString(t("fr", "en"))} · {linked(r).code}{" "}
              · {role(r)} ·{" "}
              {r.removed
                ? t("Retrait", "Removed") + " · " + r.removed
                : before?.removed
                  ? t("Restauration", "Restored") + " · " + r.reason
                  : before
                    ? message(before) !== message(r)
                      ? message(before) + " → " + message(r)
                      : t("Paramètres modifiés", "Updated settings")
                    : t("Ajout", "Added")}
            </p>
          ))}
          {editing &&
            relevant
              .filter((r) => r.removed)
              .map((r) => (
                <div key={r.id} className="assoc-tools">
                  <b>{linked(r).name}</b>
                  <input
                    placeholder={t("Motif de restauration", "Restore reason")}
                    value={reason}
                    onChange={(ev) => explain(ev.target.value)}
                  />
                  <button
                    disabled={!reason.trim() || !!checkLink(r, links, t)}
                    onClick={() => {
                      patch(r, { removed: "", reason });
                      history(false);
                      reset();
                    }}
                  >
                    {t("Rétablir", "Restore")}
                  </button>
                </div>
              ))}
        </div>
      )}
      {editing && adding && (
        <div className="assoc-detail">
          <b>
            {replacement
              ? t("Remplacer", "Replace") +
                " · " +
                role(replacement) +
                " " +
                linked(replacement).name
              : t("Nouvelle association", "New association")}
          </b>
          <div className="assoc-tools">
            <select
              aria-label={t("Relation", "Relationship")}
              value={adding}
              onChange={(ev) => begin(ev.target.value, replacement)}
            >
              {[0, 4].flatMap((i) =>
                roles[i].map((text, j) => (
                  <option key={text} value={i + "-" + j}>
                    {text}
                  </option>
                )),
              )}
            </select>
            <input
              type="search"
              aria-label={t("Rechercher un article", "Find an item")}
              value={term}
              placeholder={t("Code, titre ou SKU…", "Code, title or SKU…")}
              onChange={(ev) => {
                find(ev.target.value);
                pick("");
              }}
            />
            <label>
              <input
                type="checkbox"
                checked={archives}
                onChange={(ev) => {
                  include(ev.target.checked);
                  pick("");
                }}
              />
              Archives
            </label>
          </div>
          <select
            aria-label={t("Article cible", "Target item")}
            value={target}
            onChange={(ev) => pick(ev.target.value)}
          >
            <option value="">
              {t("Sélectionner un article", "Choose an item")} (
              {candidates.length})
            </option>
            {candidates.map((a) => (
              <option key={a.id} value={a.id}>
                {a.code} · {a.name}
                {a.archived ? " · " + t("Archivé", "Archived") : ""}
              </option>
            ))}
          </select>
          {target && (
            <p>
              {item(id).name} · {role(candidate)} · {item(target).name}
            </p>
          )}
          {problem && <small>{problem}</small>}
          {(original || replacement) && (
            <input
              aria-label={
                replacement
                  ? t("Motif du remplacement", "Replacement reason")
                  : t("Motif de restauration", "Restore reason")
              }
              placeholder={
                replacement
                  ? t("Motif du remplacement", "Replacement reason")
                  : t("Motif de restauration", "Restore reason")
              }
              value={reason}
              onChange={(ev) => explain(ev.target.value)}
            />
          )}
          <div className="assoc-tools">
            <button onClick={() => add("")}>
              {t("Annuler cet ajout", "Cancel addition")}
            </button>
            <button
              className="primary"
              disabled={
                !target ||
                !!problem ||
                ((!!original || !!replacement) && !reason.trim())
              }
              onClick={() => {
                const row = original
                  ? { ...original, removed: "", reason }
                  : { ...candidate, id: crypto.randomUUID() };
                const updated = replacement
                  ? base.links.some((l) => l.id === replacement.id)
                    ? links.map((l) =>
                        l.id === replacement.id
                          ? { ...l, removed: reason, reason }
                          : l,
                      )
                    : remaining
                  : links;
                change(
                  original
                    ? updated.map((r) => (r.id === row.id ? row : r))
                    : [...updated, row],
                );
                reset();
                show(row.id);
                explain("");
                add("");
                expand({ ...expanded, [Math.min(kind, 5)]: true });
                requestAnimationFrame(() =>
                  document
                    .getElementById(row.id)
                    ?.scrollIntoView({ block: "center" }),
                );
              }}
            >
              {replacement
                ? t("Confirmer le remplacement", "Confirm replacement")
                : original
                  ? t("Rétablir", "Restore")
                  : t("Ajouter au brouillon", "Add to draft")}
            </button>
          </div>
        </div>
      )}
      <div className="assoc-tools">
        <input
          type="search"
          aria-label={t("Rechercher une association", "Find a link")}
          placeholder={t("Rechercher une association…", "Find a link…")}
          value={query}
          onChange={(ev) => search(ev.target.value)}
        />
        <select
          aria-label={t("Type", "Type")}
          value={type}
          onChange={(ev) => filter(ev.target.value)}
        >
          <option value="">{t("Tous les types", "All types")}</option>
          {roles.map((p, i) => (
            <option key={i} value={i}>
              {p[0]}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Sens", "Direction")}
          value={direction}
          onChange={(ev) => orient(ev.target.value)}
        >
          <option value="">{t("Tous les sens", "All directions")}</option>
          <option value="in">{t("Inverse", "Incoming")}</option>
          <option value="out">{t("Direct", "Outgoing")}</option>
          <option value="both">{t("Symétrique", "Symmetric")}</option>
        </select>
        <select
          aria-label={t("État", "State")}
          value={state}
          onChange={(ev) => status(ev.target.value)}
        >
          <option value="">{t("Tous les états", "All states")}</option>
          <option value="alert">{t("À examiner", "Review")}</option>
          <option value="public">{t("Publiables", "Publishable")}</option>
          <option value="internal">{t("Internes", "Internal")}</option>
          <option value="draft">{t("Modifiés", "Changed")}</option>
        </select>
      </div>
      <div className="assoc-tools">
        {isFiltering && (
          <button onClick={reset}>
            {t("Effacer les filtres", "Clear filters")}
          </button>
        )}
        <button onClick={() => tools(true)}>
          {t("Tout déplier", "Expand all")}
        </button>
        <button onClick={() => tools(false)}>
          {t("Tout replier", "Collapse all")}
        </button>
      </div>
      {isFiltering && !rows.some(matches) && (
        <p>{t("Aucun résultat", "No results")}</p>
      )}
      {groups.map((label, i) => {
        const list = rows.filter(
          (l) => Math.min(l.type, 5) === i && matches(l),
        );
        if (!list.length && (!editing || isFiltering)) return null;
        const open = isFiltering
          ? (filteredFold[i] ?? true)
          : (expanded[i] ?? i < 2);
        return (
          <div className="assoc-group" key={i}>
            <button
              className="assoc-title"
              aria-expanded={open}
              onClick={() =>
                isFiltering
                  ? fold({ ...filteredFold, [i]: !open })
                  : expand({ ...expanded, [i]: !open })
              }
            >
              {open ? "⌄" : "›"} {label}
              <small>{list.length}</small>
            </button>
            {open &&
              list.map((r) => {
                const a = linked(r);
                return (
                  <React.Fragment key={r.id}>
                    <div className="assoc-row" id={r.id}>
                      <code>{a.code}</code>
                      <button
                        className="assoc-name"
                        onClick={() => {
                          const panel = document.getElementById("details");
                          scroll.current = panel?.scrollTop ?? 0;
                          visit(a.id);
                          panel?.scrollTo(0, 0);
                        }}
                      >
                        {a.name} ↗
                      </button>
                      <small>{role(r)}</small>
                      <span>
                        {r.type === 4 && r.preferred ? "★ " : ""}
                        {message(r)}
                        {a.archived ? t(" · Archivé", " · Archived") : ""}
                      </span>
                      <button
                        aria-expanded={detail === r.id}
                        aria-label={
                          t("Détail", "Details") +
                          " · " +
                          a.code +
                          " · " +
                          role(r)
                        }
                        onClick={() => {
                          show(detail === r.id ? "" : r.id);
                          explain("");
                        }}
                      >
                        {detail === r.id ? "−" : "+"}
                      </button>
                    </div>
                    {detail === r.id && controls(r)}
                  </React.Fragment>
                );
              })}
            {open && editing && (
              <button
                onClick={() =>
                  begin(
                    i +
                      ((i === 3 && item(id).kind !== 3) ||
                      (i === 4 && item(id).kind === 2)
                        ? "-1"
                        : "-0"),
                  )
                }
              >
                + {label}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
