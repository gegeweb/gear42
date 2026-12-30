import { snapshot, receive } from "./session";
import { Illustration, MediaPanel } from "./MediaPanel";
import { loadMedia, mediaStore, publicMedia } from "./media";
import { Associations } from "./Associations";
import {
  relations,
  targets,
  delta,
  saveLinks,
  makeLink,
  touches,
  checkLink,
} from "./relations";
import { packages } from "./freight";
import { Logistics } from "./Logistics";
import { kinds, logisticsError } from "./freight";
import { Technical } from "./Technical";
import {
  technical,
  storeTechnical,
  formatted,
  applicable,
  effective,
  invalidTech,
} from "./technicalDemo";
import { Presentation, Reading } from "./Presentation";
import {
  editorial,
  publicCopy,
  storeEditorial,
  plain,
  resolve,
  type Language,
} from "./editorial";
import { Identification } from "./Identification";
import {
  identity,
  designation,
  displayTitle,
  commitIdentity,
  issue,
  needsReview,
  families,
  reviews,
} from "./identity";
import React, { useEffect, useState } from "react";
import type { Snapshot } from "../desktop/service";
type Article = Snapshot["articles"][number];
function fields(article: Article) {
  return {
    name: designation(article),
    description: article.description,
    impedance: article.impedance?.toString() ?? "",
    net_kg: article.net_kg?.toString() ?? "",
  };
}
function measurement(value: string) {
  if (!value.trim()) return null;
  return /^\d+([.,]\d+)?$/.test(value.trim())
    ? Number(value.replace(",", "."))
    : NaN;
}
const icons = {
  box: "M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5v4",
  edit: "M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4",
  eye: "M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  check: "M4 12l5 5L20 6",
  close: "M6 6l12 12M18 6L6 18",
  wave: "M2 12h4l3-9 5 18 3-9h5",
  weight: "M6 9h12l3 12H3z M15 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
};
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}
export function ArticleDialog({
  item,
  catalog,
  close,
  saved,
}: {
  item: Article;
  catalog: Snapshot;
  close: () => void;
  saved: (s: Snapshot) => void;
}) {
  const [editing, setEditing] = useState(false),
    [tab, choose] = useState("overview"),
    [draft, setDraft] = useState(() => fields(item)),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const t = (fr: string, en: string) => (catalog.locale === "fr" ? fr : en);
  const original = identity(catalog, item);
  const [demo, update] = useState(() => original);
  const key = catalog.id + "/" + item.id;
  const revisions = technical(
    key,
    item.code === "DEMO-001",
    fields(item).impedance,
  );
  const base = revisions.at(-1)!.sheet;
  const [tech, setTech] = useState(base),
    [fold, setFold] = useState<Record<number, boolean>>({}),
    [focus, target] = useState(""),
    [note, setNote] = useState("");
  const techChanged = JSON.stringify(tech) !== JSON.stringify(base);
  const hasTech = Object.keys(base).some((id) => effective(id, base));
  const kpis = Object.entries(base).filter(
    ([id, e]) =>
      e.pinned && e.level !== 3 && applicable(e) && effective(id, base),
  );
  const initial = editorial(key, item);
  const [copy, setCopy] = useState(() => initial);
  const [lang, setLang] = useState<Language>(catalog.locale);
  const copyChanged = JSON.stringify(copy) !== JSON.stringify(initial);
  const important = publicCopy(initial) !== publicCopy(copy);
  const current = editing ? demo : original;
  const [sim, setSim] = useState({
    qty: item.code === "DEMO-001" ? "8" : "1",
    choice: -1,
    advanced: false,
  });
  const digital = current.freight.kind === 4;
  const linked = catalog.articles
    .filter((a) => a.id !== item.id)
    .map((a) => ({
      id: a.id,
      name: displayTitle(
        identity(catalog, a),
        designation(a),
        catalog.locale === "en",
      ),
    }));
  const savedMedia = loadMedia(key, item.code === "DEMO-001");
  const [media, setMedia] = useState(savedMedia.rows);
  const mainImage = (editing ? media : savedMedia.rows).find((r) => r.main);
  const mediaChanged =
    JSON.stringify(media) !== JSON.stringify(savedMedia.rows);
  const latest = relations(catalog);
  const [baseline, setBaseline] = useState(latest);
  const graph = editing ? baseline : latest;
  const [draftLinks, setLinks] = useState(graph.links);
  const links = editing ? draftLinks : latest.links;
  const { changed, affected } = delta(graph, links);
  const activeLinks = links.filter((l) => !l.removed && touches(l, item.id));
  const options = targets(catalog, t).map((a) =>
    a.id === item.id
      ? {
          ...a,
          name: displayTitle(current, draft.name, catalog.locale === "en"),
          kind: current.freight.kind,
          code: current.code,
        }
      : a,
  );
  const shared = activeLinks.find(
    (l) =>
      l.type === 0 && l.to === item.id && linked.some((a) => a.id === l.from),
  );
  const accessories = catalog.articles.filter(
    (a) =>
      identity(catalog, a).freight.kind === 4 &&
      activeLinks.some(
        (l) => l.type === 0 && l.from === item.id && l.to === a.id,
      ),
  );
  const packing = packages.flatMap((p, index) => {
    const link = activeLinks.find(
      (l) => l.from === item.id && l.type === 4 && l.to === "BOX-" + index,
    );
    return link && Number.isSafeInteger(link.qty) && link.qty > 0
      ? [{ ...p, index, capacity: link.qty }]
      : [];
  });
  function updateLogistics(next: typeof demo) {
    const key = next.freight.accessoryOf;
    if (key !== (shared?.from ?? "")) {
      const previous = links.map((l) =>
        l === shared
          ? {
              ...l,
              removed: t(
                "Lien modifié dans Logistique",
                "Changed in Logistics",
              ),
            }
          : l,
      );
      const existing = previous.find(
        (l) => l.type === 0 && l.from === key && l.to === item.id,
      );
      setLinks(
        !key
          ? previous
          : existing
            ? previous.map((l) => (l === existing ? { ...l, removed: "" } : l))
            : [...previous, makeLink(crypto.randomUUID(), key, item.id, 0)],
      );
    }
    update({ ...next, freight: { ...next.freight, accessoryOf: "" } });
  }
  const freightPresent = !!(
    digital ||
    current.freight.kind ||
    current.freight.amount ||
    current.freight.origin ||
    current.freight.tariff ||
    current.freight.transport.some(Boolean) ||
    item.net_kg !== null ||
    item.code === "DEMO-001"
  );
  const contentChanged = JSON.stringify(draft) !== JSON.stringify(fields(item));
  const dirty =
    editing &&
    (mediaChanged ||
      changed.length > 0 ||
      techChanged ||
      copyChanged ||
      contentChanged ||
      JSON.stringify(original) !== JSON.stringify(demo));
  const review =
    editing &&
    needsReview(
      original,
      demo,
      publicMedia(media) !== publicMedia(savedMedia.rows) ||
        contentChanged ||
        important ||
        techChanged ||
        affected.has(item.id),
    );
  const missingRequired = Object.entries(tech).some(
    ([id, e]) => applicable(e) && !e.level && !effective(id, tech),
  );
  const validating = demo.review === 2 && original.review !== 2;
  const exempt = (reason: string) =>
    reason === "none" ||
    (reason === "generic" && demo.tags.includes(0)) ||
    (reason === "internal" && demo.tags.includes(1));
  const freightIssue = logisticsError(
    current.freight,
    draft.net_kg,
    validating,
  );
  const freightMessage = {
    amount: t(
      "Valeur positive ou nulle, deux décimales maximum",
      "Non-negative value, up to two decimals",
    ),
    tariff: t(
      "Code attendu en 6, 8 ou 10 chiffres selon la nomenclature",
      "Enter 6, 8 or 10 digits for this classification",
    ),
    size: t("Dimensions strictement positives", "Dimensions must be positive"),
    inside: t(
      "Vérifiez les dimensions intérieures",
      "Check internal dimensions",
    ),
    weight: t("Poids positif ou nul attendu", "Enter a non-negative weight"),
    required: t(
      "Dimensions et poids nécessaires pour valider",
      "Dimensions and weight required for validation",
    ),
    "": " ",
  }[freightIssue];
  const warning =
    validating &&
    ((!demo.brand.trim() && !exempt(demo.brandReason)) ||
      (!demo.sku.trim() && !exempt(demo.skuReason)))
      ? t("Marque et SKU ou motifs requis", "Brand and SKU or reasons required")
      : !draft.name.trim()
        ? t("Désignation obligatoire", "Name required")
        : issue(catalog, item.id, demo, t);
  const familyName = families[current.family][catalog.locale === "fr" ? 1 : 2];
  const heading = displayTitle(
    current,
    editing ? draft.name : designation(item),
    catalog.locale === "en",
  );
  const localized =
    (catalog.locale === "en" && current.translation.trim()) ||
    designation(item);
  const identification = (
    <div>
      <h3>Identification</h3>
      <dl>
        {localized !== heading && (
          <>
            <dt>{t("Désignation", "Name")}</dt>
            <dd>{localized}</dd>
          </>
        )}
        <dt>{t("Nature", "Type")}</dt>
        <dd>
          {t(kinds[current.freight.kind][0], kinds[current.freight.kind][1])}
        </dd>
        {accessories.length > 0 && (
          <>
            <dt>{t("Accessoires", "Accessories")}</dt>
            <dd>{accessories.map((a) => designation(a)).join(", ")}</dd>
          </>
        )}
        <dt>Code</dt>
        <dd>
          <code>{current.code}</code>
        </dd>
        <dt>{t("Catalogue", "Catalog")}</dt>
        <dd>{catalog.name}</dd>
        <dt>{t("Famille", "Family")}</dt>
        <dd>{familyName}</dd>
        <dt>{t("Référence", "Reference")}</dt>
        <dd>{current.reference}</dd>
        {current.sku && (
          <>
            <dt>SKU</dt>
            <dd>{current.sku}</dd>
          </>
        )}
        <dt>{t("Statut", "Status")}</dt>
        <dd>
          {reviews[current.review][catalog.locale === "fr" ? 0 : 1]}
          {current.archived ? t(" · Archivé", " · Archived") : ""}
        </dd>
      </dl>
    </div>
  );
  const labels: Record<string, string> = {
    overview: t("Vue d’ensemble", "Overview"),
    identity: "Identification",
    description: t("Présentation", "Presentation"),
    technical: t("Technique", "Technical"),
    logistics: t("Logistique", "Logistics"),
    links: "Associations",
    documents: editing
      ? t("Médias et documents", "Media and documents")
      : "Documentation",
  };
  const tabs = editing
    ? [
        "identity",
        "description",
        "technical",
        "logistics",
        "links",
        "documents",
      ]
    : [
        "overview",
        ...(hasTech && !digital ? ["technical"] : []),
        ...(freightPresent ? ["logistics"] : []),
        ...(activeLinks.length ? ["links"] : []),
        ...(savedMedia.rows.length ? ["documents"] : []),
      ];
  const active = tabs.includes(tab) ? tab : "overview";
  const impedance = measurement(draft.impedance),
    net_kg = measurement(draft.net_kg);
  const values = digital
    ? { impedance: null, net_kg: null }
    : { impedance, net_kg };
  const detailText =
    copy.detail.fr === initial.detail.fr
      ? item.description
      : plain(resolve(copy.detail.fr, "fr", values).html);
  const editorialError =
    detailText.length > 4000
      ? t(
          "Texte FR limité à 4 000 caractères dans la démo",
          "French text limited to 4,000 characters in demo",
        )
      : copy.uses.some((u) => !u.label.fr.trim())
        ? t("Usage FR obligatoire", "French use required")
        : "";
  const linkError = activeLinks
    .map((r) => checkLink(r, links, t))
    .find(Boolean);
  const invalid = linkError
    ? "links"
    : warning
      ? "identity"
      : editorialError
        ? "description"
        : !digital &&
            ((missingRequired && demo.review === 2 && !review) ||
              (tech.span?.value && !tech.span.reason?.trim()) ||
              invalidTech(tech) ||
              (impedance !== null && !Number.isFinite(impedance)))
          ? "technical"
          : freightIssue
            ? "logistics"
            : "";
  useEffect(() => {
    document.title = heading + " · " + catalog.name + " — Gear42";
  }, [heading, catalog.name]);
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) close();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [close]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    if (dirty) window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function leave(exit: boolean) {
    if (exit) {
      if (!busy) close();
      return;
    }
    if (
      busy ||
      (dirty &&
        !confirm(t("Abandonner les modifications ?", "Discard changes?")))
    )
      return;
    setMedia(savedMedia.rows);
    setLinks(graph.links);
    setTech(base);
    setNote("");
    setDraft(fields(item));
    update(original);
    setCopy(initial);
    setEditing(false);
    setError(false);
    choose(
      active === "identity" || active === "description" ? "overview" : active,
    );
  }
  async function save() {
    if (invalid || busy) return;
    if (
      JSON.stringify(baseline) !== JSON.stringify(latest) &&
      (changed.length || delta(baseline, latest.links).affected.has(item.id))
    ) {
      alert(
        t(
          "Associations modifiées ailleurs. Reprenez la modification depuis la version enregistrée.",
          "Links changed elsewhere. Restart from the saved version.",
        ),
      );
      return;
    }
    setBusy(true);
    const previous = snapshot();
    try {
      const data =
        contentChanged || detailText !== item.description
          ? {
              ...draft,
              description: detailText,
              name: draft.name === designation(item) ? item.name : draft.name,
              impedance: digital ? item.impedance : impedance,
              net_kg: digital ? item.net_kg : net_kg,
            }
          : undefined;
      const committed = { ...demo, review: review ? 1 : demo.review };
      if (!digital) storeTechnical(key, revisions, tech, note);
      storeEditorial(key, copy);
      saveLinks(catalog, item.id, graph, links);
      commitIdentity(catalog, item, original, committed);
      if (mediaChanged)
        mediaStore.set(key, {
          rows: media,
          history: [
            { time: Date.now(), before: savedMedia.rows, after: media },
            ...savedMedia.history,
          ],
        });
      const staged = snapshot();
      receive(previous);
      const next = await window.gear.commit(staged.version, staged.demo, data);
      receive(next);
      update(identity(next.catalog, item));
      setNote("");
      saved(next.catalog);
      setEditing(false);
      setError(false);
      choose(
        active === "identity" || active === "description" ? "overview" : active,
      );
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  const weight =
    current.freight.kind === 2
      ? t("Poids à vide", "Tare weight")
      : t("Poids net", "Net weight");
  function weightMetric() {
    if (item.net_kg === null) return null;
    return (
      <button className="metric" onClick={() => choose("logistics")}>
        <Icon name="weight" />
        {weight}
        <strong>
          {item.net_kg.toLocaleString(catalog.locale, {
            maximumSignificantDigits: 15,
          })}{" "}
          kg
        </strong>
      </button>
    );
  }
  const hasMeasures = !digital && (kpis.length > 0 || item.net_kg !== null);
  return (
    <dialog
      className="sheet article-sheet"
      open
      aria-labelledby="article-title"
      onCancel={(e) => {
        e.preventDefault();
        leave(true);
      }}
    >
      <header>
        {mainImage ? (
          <button
            className="main-image"
            aria-label={t("Voir les illustrations", "View illustrations")}
            onClick={() => choose("documents")}
          >
            <Illustration id={mainImage.id} crop={mainImage.crop} />
          </button>
        ) : (
          <div className="symbol">
            <Icon name="box" />
          </div>
        )}
        <div className="heading">
          <small>
            {t("Fiche article", "Product details")}
            {"  ›  "}
            {familyName.split(" › ").at(-1)}
          </small>
          <h2 id="article-title" title={heading}>
            {heading || "—"}
          </h2>
        </div>
        <div className="mode">
          <Icon name={editing ? "edit" : "eye"} />
          {editing
            ? t("Modification", "Editing")
            : t("Consultation", "Viewing")}
        </div>
        <button aria-label={t("Fermer", "Close")} onClick={() => leave(true)}>
          <Icon name="close" />
        </button>
      </header>
      <div role="tablist" aria-label={t("Fiche article", "Product details")}>
        {tabs.map((key, i) => (
          <button
            key={key}
            role="tab"
            id={"tab-" + key}
            aria-controls="details"
            aria-selected={active === key}
            tabIndex={active === key ? 0 : -1}
            onClick={() => choose(key)}
            onKeyDown={(e) => {
              const target: Record<string, number> = {
                ArrowRight: (i + 1) % tabs.length,
                ArrowLeft: (i + tabs.length - 1) % tabs.length,
                Home: 0,
                End: tabs.length - 1,
              };
              if (Object.hasOwn(target, e.key)) {
                e.preventDefault();
                const next = tabs[target[e.key]];
                choose(next);
                document.getElementById("tab-" + next)?.focus();
              }
            }}
          >
            {labels[key]}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="details"
        aria-labelledby={"tab-" + active}
        tabIndex={0}
        key={active}
      >
        {active === "overview" && (
          <>
            <div className="summary">
              {identification}
              {hasMeasures && (
                <div>
                  <h3>{t("Caractéristiques", "Specifications")}</h3>
                  {kpis.map(([id, e]) => (
                    <button
                      className="metric"
                      key={id}
                      onClick={() => {
                        target(id);
                        setFold({ ...fold, [e.group]: true });
                        choose("technical");
                      }}
                    >
                      <Icon name="wave" />
                      {t(...e.name)}
                      <strong>{formatted(id, base, t)}</strong>
                    </button>
                  ))}
                  {weightMetric()}
                </div>
              )}
            </div>
            <Reading
              data={initial}
              lang={catalog.locale}
              t={t}
              values={
                digital
                  ? { net_kg: null, impedance: null }
                  : { net_kg: item.net_kg, impedance: item.impedance }
              }
            />
          </>
        )}
        {editing &&
          active !== "identity" &&
          active !== "description" &&
          active !== "logistics" &&
          active !== "technical" &&
          active !== "links" &&
          active !== "documents" && <h3>{labels[active]}</h3>}
        {active === "identity" && (
          <Identification
            d={demo}
            update={update}
            name={draft.name}
            rename={(name) => setDraft({ ...draft, name })}
            t={t}
            review={review}
          />
        )}
        {active === "description" && (
          <Presentation
            data={copy}
            update={setCopy}
            lang={lang}
            setLang={setLang}
            t={t}
            values={values}
            eligible={!review && demo.review === 2 && !demo.archived}
          />
        )}
        {active === "technical" && digital && (
          <p>
            {t(
              "Immatériel · les mesures physiques ne s’appliquent pas.",
              "Physical measurements do not apply to intangible items.",
            )}
          </p>
        )}{" "}
        {active === "technical" && !digital && (
          <Technical
            sheet={editing ? tech : base}
            change={(next) => {
              setTech(next);
              setDraft({ ...draft, impedance: next.impedance.value });
            }}
            editing={editing}
            t={t}
            family={familyName}
            revisions={revisions}
            fold={fold}
            setFold={setFold}
            focus={focus}
            restored={setNote}
          />
        )}
        {active === "logistics" && (
          <Logistics
            packing={packing}
            d={{
              ...current,
              freight: { ...current.freight, accessoryOf: shared?.from ?? "" },
            }}
            update={updateLogistics}
            t={t}
            weight={editing ? draft.net_kg : fields(item).net_kg}
            weigh={(net_kg) => setDraft({ ...draft, net_kg })}
            editing={editing}
            speaker={item.code === "DEMO-001"}
            identify={() => choose(editing ? "identity" : "overview")}
            sim={sim}
            setSim={setSim}
            articles={linked}
          />
        )}
        {active === "links" && (
          <Associations
            key={String(editing)}
            id={item.id}
            items={options.map((a) =>
              a.id === item.id
                ? {
                    ...a,
                    status: review ? 1 : current.review,
                    archived: current.archived,
                  }
                : a,
            )}
            base={graph}
            links={links}
            change={setLinks}
            editing={editing}
            t={t}
            principal={current.freight.principal}
            pin={(principal) => {
              update({ ...demo, freight: { ...demo.freight, principal } });
              setSim({ ...sim, choice: -1 });
            }}
          />
        )}
        {active === "documents" && (
          <MediaPanel
            rows={editing ? media : savedMedia.rows}
            history={savedMedia.history}
            editing={editing}
            change={setMedia}
            t={t}
          />
        )}
      </div>
      <footer>
        <div className="feedback">
          {editing && (
            <small className="demo-note">
              {active === "documents"
                ? t(
                    "Démo · Médias en mémoire, fichiers simulés.",
                    "Demo · In-memory media, simulated files.",
                  )
                : active === "links"
                  ? t(
                      "Démo · Associations conservées en mémoire.",
                      "Demo · Links stored in memory.",
                    )
                  : active === "logistics" && digital
                    ? t(
                        "Démo · Valeur et lien conservés en mémoire.",
                        "Demo · Value and link kept in memory.",
                      )
                    : active === "logistics"
                      ? t(
                          "Démo · Seul le poids est conservé sur disque.",
                          "Demo · Only weight is saved to disk.",
                        )
                      : active === "technical"
                        ? t(
                            "Démo · Seule l’impédance est conservée sur disque.",
                            "Demo · Only impedance is saved to disk.",
                          )
                        : active === "description"
                          ? t(
                              "Démo · Seul le texte détaillé FR est conservé sur disque.",
                              "Demo · Only French detail text is saved to disk.",
                            )
                          : t(
                              "Identification · Seule la désignation FR est enregistrée sur disque.",
                              "Identification · Only the French name is saved to disk.",
                            )}
            </small>
          )}
          <small role="status">
            {error ? (
              t("Échec de l’enregistrement", "Save failed")
            ) : invalid ? (
              labels[invalid] +
              " · " +
              (invalid === "links"
                ? linkError
                : invalid === "logistics"
                  ? freightMessage
                  : invalid === "identity"
                    ? warning
                    : invalid === "description"
                      ? editorialError
                      : invalid === "technical" &&
                          missingRequired &&
                          demo.review === 2 &&
                          !review
                        ? t(
                            "Complétez les obligations ou choisissez Brouillon",
                            "Complete required fields or choose Draft",
                          )
                        : invalid === "technical" &&
                            tech.span?.value &&
                            !tech.span.reason?.trim()
                          ? t(
                              "Motif de surcharge obligatoire",
                              "Override reason required",
                            )
                          : invalid === "technical"
                            ? t(
                                "Vérifiez les nombres, angles et bornes de fréquence",
                                "Check numbers, angles and frequency limits",
                              )
                            : t(
                                "Nombre positif ou nul attendu",
                                "Enter a non-negative number",
                              ))
            ) : dirty ? (
              review ? (
                t(
                  "Non enregistré · Passera à « À vérifier »",
                  "Unsaved · Will need review",
                )
              ) : (
                t("Modifications non enregistrées", "Unsaved changes")
              )
            ) : active === "overview" ? (
              <span className="shortcut">
                <kbd>{t("Échap", "Esc")}</kbd>
                {t("Fermer", "Close")}
              </span>
            ) : (
              <code>{current.code}</code>
            )}
          </small>
        </div>
        <span />
        {editing ? (
          <>
            <button disabled={busy} onClick={() => leave(false)}>
              {t("Annuler", "Cancel")}
            </button>
            <button
              className="primary"
              disabled={busy || !!invalid || !dirty}
              onClick={save}
            >
              <Icon name="check" />
              {t("Enregistrer", "Save")}
            </button>
          </>
        ) : (
          <button
            className="primary"
            onClick={() => {
              setBaseline(latest);
              setLinks(latest.links);
              setMedia(savedMedia.rows);
              setTech(base);
              setNote("");
              setDraft(fields(item));
              update(original);
              setCopy(initial);
              choose(active === "overview" ? "identity" : active);
              setEditing(true);
            }}
          >
            <Icon name="edit" />
            {t("Modifier", "Edit")}
          </button>
        )}
      </footer>
    </dialog>
  );
}
