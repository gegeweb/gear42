import { ProductPDF } from "./ProductPDF";
import { InternalPDF } from "./InternalPDF";
import { publicValues } from "../desktop/public-values";
import { assess } from "../desktop/calculations";
import { ArticleRules, Preview } from "./Nomenclature";
import { needsRuleReview, type Rule } from "../desktop/nomenclature";
import { formatMeasure, evaluate } from "../desktop/measures";
import { fieldIds } from "../desktop/presentation";
import { Dictionary } from "./Dictionary";
import { HistoryPanel } from "./HistoryPanel";
import {
  selectedAnswers,
  combine,
  equal,
  type Field,
  type Saved,
} from "../desktop/history";
import { pathLabel } from "../desktop/directory";
import { snapshot, receive } from "./session";
import { MainImage } from "./MainImage";
import { incomplete } from "../desktop/search";
import { MediaPanel } from "./MediaPanel";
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
import { Logistics } from "./Logistics";
import { Compatibility } from "./Compatibility";
import { volume, kinds, logisticsError } from "./freight";
import { logisticsProfile } from "../desktop/logistics";
import {
  emptyPlannerProfile,
  validatePlannerProfile,
} from "../desktop/planner";
import type { PlannerProfile } from "../desktop/planner";
import { PlannerPanel } from "./PlannerPanel";
import { Technical } from "./Technical";
import { answerIssues, renderRow, type Answer } from "../desktop/answers";
import { Presentation, Reading } from "./Presentation";
import {
  editorial,
  publicCopy,
  serialize,
  usage,
  type Language,
} from "./editorial";
import { Identification } from "./Identification";
import { identificationMode } from "../desktop/validation";
import {
  identity,
  speakerDemo,
  designation,
  displayTitle,
  commitIdentity,
  issue,
  needsReview,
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
  enrich,
  item,
  catalog: baseCatalog,
  close,
  saved,
}: {
  enrich?: number;
  item: Article;
  catalog: Snapshot;
  close: () => void;
  saved: (s: Snapshot) => void;
}) {
  const [editing, setEditing] = useState(false),
    [tab, choose] = useState("overview"),
    [draft, setDraft] = useState(() => fields(item)),
    [planner, setPlanner] = useState<PlannerProfile>(
      () => item.plannerProfile ?? emptyPlannerProfile(),
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<{
      message: string;
      tab: string;
    } | null>(null);
  const [globalEnrichmentTrigger, setGlobalEnrichmentTrigger] = useState(0);
  const [enrichmentDefinitions, setEnrichmentDefinitions] = useState<
    import("../desktop/dictionary").Definition[]
  >([]);
  const catalog = enrichmentDefinitions.length
    ? {
        ...baseCatalog,
        directory: {
          ...baseCatalog.directory,
          dictionary: [
            ...baseCatalog.directory.dictionary,
            ...enrichmentDefinitions,
          ],
        },
      }
    : baseCatalog;
  const t = (fr: string, en: string) => (catalog.locale === "fr" ? fr : en);
  const [journal, showJournal] = useState(false);
  const [start, setStart] = useState(item);
  const baselineItem = editing ? start : item;
  const original = identity(catalog, baselineItem);
  const [generated, markGenerated] = useState(false);
  const baseRevision = baselineItem.revision;
  const hasTag = (system: string) =>
    catalog.directory.keyword.some(
      (k) => k.system === system && demo.tags.includes(k.id),
    );
  const [demo, update] = useState(() => original);
  const key = catalog.id + "/" + item.id;
  const base: {
    value: string;
    input?: typeof item.impedanceInput;
    meta?: typeof item.impedanceMeta;
  } = {
    value: fields(item).impedance,
    input: item.impedanceInput,
    meta: item.impedanceMeta,
  };
  const [assistance, setAssistance] = useState<import("./Excerpt").Work>({
    decisions: [],
    lines: [],
  });
  const decided = editing && assistance.decisions.length > 0;
  const [tech, setTech] = useState(base),
    [fold, setFold] = useState<Record<string, boolean>>({}),
    [focus, target] = useState("");
  const [draftAnswers, setAnswers] = useState<Answer[]>(item.answers ?? []);
  const answers = editing ? draftAnswers : (item.answers ?? []);
  const techChanged =
    editing &&
    (!equal(tech.meta, baselineItem.impedanceMeta) ||
      !equal(answers, baselineItem.answers ?? []) ||
      tech.value !== fields(baselineItem).impedance);
  const [changes, setChanges] = useState<Record<string, Rule | null>>({});
  const [ruleFocus, focusRule] = useState("");
  const rulesDirty = editing && Object.keys(changes).length > 0;
  const reclassifying = editing && demo.family !== original.family;
  const before = assess(
    catalog.directory,
    baselineItem,
    original.family,
    baselineItem.answers ?? [],
    {},
    baselineItem.impedanceMeta,
  ).rows;
  const { rows, retained, traces } = assess(
    catalog.directory,
    editing
      ? {
          id: item.id,
          impedance: tech.value ? Number(tech.value) : null,
          net_kg: measurement(draft.net_kg),
        }
      : item,
    demo.family,
    answers,
    editing ? changes : {},
    editing ? tech.meta : base.meta,
  );
  function applyRule(id: string, rule: Rule | null) {
    setChanges((prev) => {
      const updated = { ...prev, [id]: rule };
      const old = before.find((r) => r.property.id === id)?.local ?? null;
      if (equal(rule, old)) delete updated[id];
      return updated;
    });
  }
  const imp = rows.find((r) => r.property.id === fieldIds.impedance);
  const impedanceActive =
    imp?.state === "active" && imp.values.requirement !== "na";
  const impUnit = catalog.directory.units.find(
    (u) => u.id === imp?.values.unit,
  );
  const impReference = catalog.directory.units.find(
    (u) => u.code === "ohm" && u.standard,
  );
  function impedanceText() {
    const raw = editing ? tech.value : base.value;
    if (!impUnit || !impReference || !raw) return raw ? raw + " Ω" : "—";
    try {
      return formatMeasure(
        evaluate({ text: raw, unit: impReference, op: "=" }),
        impUnit,
        catalog.locale,
        12,
      );
    } catch {
      return raw ? raw + " Ω" : "—";
    }
  }
  const hasTech = rows.some(
    (r) => r.count && r.property.id !== fieldIds.net_kg,
  );
  const kpis = rows.filter(
    (r) =>
      r.state === "active" &&
      r.values.requirement !== "na" &&
      r.count &&
      (r.values.kpi ||
        (r.property.id === fieldIds.impedance &&
          !r.origins.kpi &&
          speakerDemo(item))) &&
      r.property.id !== fieldIds.net_kg,
  );
  let malformed = false,
    errors: string[] = [],
    warnings: string[] = [];
  try {
    ({ errors, warnings } = answerIssues(
      catalog.directory,
      demo.family,
      rows,
      retained,
    ));
  } catch {
    malformed = true;
  }
  malformed ||= answers.some(
    (a) =>
      catalog.directory.dictionary.find((p) => p.id === a.property)?.policy
        .formula && !a.meta?.overrideReason?.trim(),
  );
  const initial = editorial(baselineItem);
  const library = catalog.library.map(usage);
  const [changeId, setChangeId] = useState("");
  const [copy, setCopy] = useState(() => initial);
  const [lang, setLang] = useState<Language>(catalog.locale);
  const copyChanged = JSON.stringify(copy) !== JSON.stringify(initial);
  const important = publicCopy(initial) !== publicCopy(copy);
  const current = editing ? demo : original;
  const [sim, setSim] = useState({
    qty: speakerDemo(item) ? "8" : "1",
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
  const savedMedia = loadMedia(key, speakerDemo(item));
  const [media, setMedia] = useState(savedMedia.rows);
  const [photoDraft, setPhoto] = useState(item.image);
  const [staged, stage] = useState<{ id: string; src: string }>();
  const photo = editing ? photoDraft : item.image;
  const photoChanged =
    editing && !equal(photo ?? null, baselineItem.image ?? null);
  const src = photo
    ? editing && staged?.id === photo.id
      ? staged.src
      : catalog.thumbnails?.[photo.id]
    : undefined;
  const imagePanel = (
    <MainImage
      en={catalog.locale === "en"}
      photo={photo}
      src={src}
      edit={editing}
      change={(p, thumbnail) => {
        if (p && thumbnail) stage({ id: p.id, src: thumbnail });
        setPhoto(p);
      }}
    />
  );
  const mediaChanged =
    JSON.stringify(media) !== JSON.stringify(savedMedia.rows);
  const latest = relations(catalog);
  const [baseline, setBaseline] = useState(latest);
  const graph = editing ? baseline : latest;
  const [draftLinks, setLinks] = useState(graph.links);
  const links = editing ? draftLinks : latest.links;
  const { changed, affected } = delta(graph, links);
  const activeLinks = links.filter((l) => !l.removed && touches(l, item.id));
  const options = targets(catalog).map((a) =>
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
  const packing = activeLinks
    .filter((link) => link.from === item.id && link.type === 4)
    .flatMap((link, index) => {
      const packaged = catalog.articles.find((a) => a.id === link.to);
      if (!packaged || identity(catalog, packaged).freight.kind !== 2)
        return [];
      const profile = identity(catalog, packaged),
        volumeM3 = volume(
          (packaged.physical?.dimensions ?? [null, null, null]).map(
            (n) => n?.toString() ?? "",
          ),
        );
      return [
        {
          index,
          relation: link.id,
          preferred: link.preferred,
          capacity: link.qty,
          label:
            packaged.code +
            " · " +
            displayTitle(profile, packaged.name, catalog.locale === "en"),
          tare: packaged.net_kg,
          litres: volumeM3 === null ? null : volumeM3 * 1000,
        },
      ];
    });
  function updateLogistics(next: typeof demo) {
    const key = next.freight.accessoryOf,
      currentPreferred =
        activeLinks.find(
          (link) => link.from === item.id && link.type === 4 && link.preferred,
        )?.id ?? "";
    let nextLinks = links;
    if (next.freight.principal && next.freight.principal !== currentPreferred)
      nextLinks = links.map((link) =>
        link.from === item.id && link.type === 4
          ? { ...link, preferred: link.id === next.freight.principal }
          : link,
      );
    if (key !== (shared?.from ?? "")) {
      const previous = nextLinks.map((l) =>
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
      nextLinks = !key
        ? previous
        : existing
          ? previous.map((l) => (l === existing ? { ...l, removed: "" } : l))
          : [...previous, makeLink(crypto.randomUUID(), key, item.id, 0)];
    }
    if (nextLinks !== links) setLinks(nextLinks);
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
    activeLinks.some((link) => link.type === 4 && link.from === item.id) ||
    speakerDemo(item)
  );
  const contentChanged =
    JSON.stringify(draft) !== JSON.stringify(fields(baselineItem));
  const logisticsChanged = !equal(
    logisticsProfile(demo.freight),
    logisticsProfile(identity(catalog, baselineItem).freight),
  );
  const plannerChanged = !equal(
    planner,
    baselineItem.plannerProfile ?? emptyPlannerProfile(),
  );
  const dirty =
    editing &&
    (decided ||
      photoChanged ||
      rulesDirty ||
      mediaChanged ||
      changed.length > 0 ||
      techChanged ||
      copyChanged ||
      contentChanged ||
      plannerChanged ||
      JSON.stringify(original) !== JSON.stringify(demo));
  const review =
    editing &&
    needsReview(
      original,
      demo,
      photoChanged ||
        (rulesDirty && needsRuleReview(before, rows)) ||
        publicMedia(media) !== publicMedia(savedMedia.rows) ||
        contentChanged ||
        important ||
        techChanged ||
        affected.has(item.id),
      catalog.directory.keyword,
    );
  const missingRequired = rows.some((r) => r.issues.length) || !!errors.length;
  const validating = demo.review === 2 && original.review !== 2;
  const exempt = (reason: string) =>
    reason === "none" ||
    (reason === "generic" && hasTag("generic")) ||
    (reason === "internal" && hasTag("in_house"));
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
    reason: t(
      "Justification de la répartition requise",
      "Reason for distribution required",
    ),
    required: t(
      "Dimensions et poids nécessaires pour valider",
      "Dimensions and weight required for validation",
    ),
    "": " ",
  }[freightIssue];
  const warning =
    editing && item.revision !== baseRevision
      ? t(
          "Fiche modifiée ailleurs. Comparez le brouillon.",
          "Item changed elsewhere. Compare the draft.",
        )
      : validating &&
          (identificationMode(demo, hasTag) === "unknown" ||
            identificationMode(demo, hasTag) === "ambiguous" ||
            (identificationMode(demo, hasTag) === "manufacturer" &&
              !demo.sku.trim()))
        ? t(
            "Marque et SKU fabricant, ou identification générique/interne",
            "Manufacturer brand and SKU, or generic/in-house identification",
          )
        : !draft.name.trim()
          ? t("Désignation obligatoire", "Name required")
          : issue(catalog, item.id, demo, t);
  const familyName = pathLabel(
    catalog.directory.family,
    current.family,
    catalog.locale === "en",
  );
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
        {current.brand.trim() && (
          <>
            <dt>{t("Marque", "Brand")}</dt>
            <dd>{current.brand}</dd>
          </>
        )}
        {current.model.trim() && (
          <>
            <dt>{t("Modèle", "Model")}</dt>
            <dd>{current.model}</dd>
          </>
        )}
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
    compatibility: t("Compatibilité", "Compatibility"),
    planning: t("Besoins / Composition", "Requirements / Composition"),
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
        "compatibility",
        "planning",
        "documents",
      ]
    : [
        "overview",
        ...(hasTech && !digital ? ["technical"] : []),
        ...(freightPresent ? ["logistics"] : []),
        ...(activeLinks.length ? ["links"] : []),
        "compatibility",
        ...(item.identification?.kind === 3 ||
        item.plannerProfile?.requirements.length
          ? ["planning"]
          : []),
        ...(savedMedia.rows.length ? ["documents"] : []),
      ];
  const active = tabs.includes(tab) ? tab : "overview";
  const impedance =
      tech.input && draft.impedance === tech.value
        ? Number(draft.impedance)
        : measurement(draft.impedance),
    net_kg = measurement(draft.net_kg);
  const values = digital
    ? { impedance: null, net_kg: null }
    : {
        technical: publicValues(catalog.directory, rows, retained),
        impedance: impedanceActive ? impedance : null,
        net_kg,
      };
  const physical = digital
    ? baselineItem.physical
    : {
        dimensions: demo.freight.transport.map(measurement),
        distributedReason:
          demo.freight.kind === 3 && demo.freight.distributed
            ? demo.freight.distributedReason.trim()
            : "",
      };
  const conflict = editing && item.revision !== baseRevision;
  function localItem(): Saved {
    const { freight, ...values } = demo;
    return {
      ...baselineItem,
      image: photo ?? null,
      answers,
      impedanceMeta: tech.meta,
      impedanceInput: tech.input,
      name: draft.name,
      impedance,
      net_kg,
      physical,
      code: demo.code,
      revision: baseRevision!,
      identification: { ...values, kind: freight.kind },
      logisticsProfile: logisticsChanged
        ? logisticsProfile(freight)
        : baselineItem.logisticsProfile,
      plannerProfile: planner,
      presentation: serialize(copy, baselineItem.presentation),
    };
  }
  function merge(keys: Field[], targets: string[]) {
    const merged = combine(item as Saved, localItem(), keys);
    if (keys.includes("answers") && targets.length)
      merged.answers = selectedAnswers(item, localItem(), targets);
    setPhoto(merged.image);
    setAssistance({
      lines: assistance.lines,
      decisions: assistance.decisions.filter(
        (d) =>
          ["reject", "defer"].includes(d.action) ||
          (d.property === fieldIds.impedance
            ? merged.impedanceMeta
            : merged.answers?.find((a) => a.property === d.property)?.cells[0]
                ?.meta
          )?.proofs?.some((p) => p.id === d.id),
      ),
    });
    setAnswers(merged.answers ?? []);
    setTech({
      value: keys.includes("impedance") ? draft.impedance : base.value,
      input: merged.impedanceInput,
      meta: merged.impedanceMeta,
    });
    const resolved = identity(catalog, merged);
    const fresh = editorial(item);
    const result = fields(merged);
    if (keys.includes("impedance")) result.impedance = draft.impedance;
    if (keys.includes("net_kg")) result.net_kg = draft.net_kg;
    setDraft(result);
    update({
      ...resolved,
      freight: {
        ...demo.freight,
        kind: resolved.freight.kind,
        ...(keys.includes("physical")
          ? {}
          : {
              transport: resolved.freight.transport,
              distributed: resolved.freight.distributed,
              distributedReason: resolved.freight.distributedReason,
            }),
      },
    });
    for (const k of ["short", "detail", "uses", "note"] as const)
      if (keys.includes(k)) Object.assign(fresh, { [k]: copy[k] });
    for (const k of ["short", "detail"] as const)
      if (
        keys.includes(k) &&
        item.presentation[k].revision !== start.presentation[k].revision
      ) {
        fresh[k] = {
          ...fresh[k],
          revision: item.presentation[k].revision,
          sourceRevision: item.presentation[k].sourceRevision,
          source: null,
          confirmed: false,
          bind: !!fresh[k].en,
        };
      }
    setCopy(fresh);
    setStart(item);
    setChangeId(crypto.randomUUID());
    setError(null);
  }
  const editorialError =
    copyChanged && item.presentation.unsupported
      ? t("Format non pris en charge", "Unsupported format")
      : [copy.short, copy.detail, ...copy.uses.map((u) => u.label)].some(
            (c) =>
              c.en.trim() && (!c.fr.trim() || (c.bind && c.source !== c.fr)),
          )
        ? t(
            "Vérifiez la source française et confirmez la traduction modifiée.",
            "Check the French source and confirm the edited translation.",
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
              malformed ||
              (impedance !== null && !Number.isFinite(impedance)))
          ? "technical"
          : freightIssue
            ? freightIssue === "required"
              ? "technical"
              : "logistics"
            : "";
  function startEdit() {
    setAssistance({ decisions: [], lines: [] });
    setEnrichmentDefinitions([]);
    setChangeId(crypto.randomUUID());
    setPhoto(item.image);
    stage(undefined);
    setStart(item);
    markGenerated(false);
    setBaseline(latest);
    setLinks(latest.links);
    setMedia(savedMedia.rows);
    setTech(base);
    setAnswers(item.answers ?? []);

    setDraft(fields(item));
    setPlanner(item.plannerProfile ?? emptyPlannerProfile());
    update(original);
    setCopy(initial);
    choose(active === "overview" ? "identity" : active);
    setChanges({});
    focusRule("");
    setEditing(true);
  }
  useEffect(() => {
    if (!enrich || editing) return;
    const row = incomplete(catalog, item)[0];
    if (!row) return;
    startEdit();
    if (row.property.id === fieldIds.net_kg) {
      choose("logistics");
      requestAnimationFrame(() =>
        document.getElementById("net-weight")?.focus(),
      );
      return;
    }
    target(row.property.id);
    setFold({ [row.values.group]: true });
    choose("technical");
    requestAnimationFrame(() => {
      const el = document.getElementById("tech-" + row.property.id);
      el?.scrollIntoView({ block: "center" });
      const control =
        el?.querySelector<HTMLElement>(
          "input:not(:disabled),select:not(:disabled),textarea:not(:disabled)",
        ) ?? el?.querySelector("button:not(.star)");
      if (control instanceof HTMLElement)
        control.focus({ preventScroll: true });
    });
  }, [enrich]);
  useEffect(() => {
    document.title = heading + " · " + catalog.name + " — Gear42";
  }, [heading, catalog.name]);
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented && !journal)
        close();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [close, journal]);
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

    setDraft(fields(item));
    setPlanner(item.plannerProfile ?? emptyPlannerProfile());
    update(original);
    setCopy(initial);
    setEditing(false);
    setEnrichmentDefinitions([]);
    setError(null);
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
    const clear =
      copyChanged &&
      ((!!initial.short.en && !copy.short.fr.trim()) ||
        (!!initial.detail.en && !copy.detail.fr));
    if (
      clear &&
      !confirm(
        t(
          "Retirer le texte de référence et sa traduction ?",
          "Remove the source text and translation?",
        ),
      )
    )
      return;
    const sharedChanges = copy.uses.filter(
      (u) =>
        u.shared &&
        u.label.revision &&
        JSON.stringify(u) !==
          JSON.stringify(library.find((v) => v.id === u.id)),
    );
    if (copyChanged && sharedChanges.length) {
      const linked = catalog.articles.filter((a) =>
        a.presentation.uses.some((u) =>
          sharedChanges.some((v) => v.id === u.id),
        ),
      );
      if (
        !confirm(
          t(
            "Appliquer à toutes les fiches liées ? Annulez pour personnaliser avec ⧉.",
            "Apply to all linked items? Cancel to customize with ⧉.",
          ) +
            "\n" +
            linked.map((a) => a.code).join(", "),
        )
      )
        return;
    }
    let skuException = "";
    const normalized = (s: string) => s.trim().normalize("NFC");
    const skus = [demo.sku, ...demo.alternatives]
      .map(normalized)
      .filter(Boolean);
    if (
      demo.brandId !== original.brandId ||
      !equal(
        skus,
        [original.sku, ...original.alternatives]
          .map(normalized)
          .filter(Boolean),
      )
    ) {
      const matches = catalog.articles.filter(
        (a) =>
          a.id !== item.id &&
          a.identification?.brandId === demo.brandId &&
          [a.identification.sku, ...a.identification.alternatives].some((v) =>
            skus.includes(normalized(v)),
          ),
      );
      if (matches.length) {
        const msg =
          t("SKU déjà utilisé", "SKU already used") +
          " · " +
          matches.map((a) => a.code).join(", ");
        if (demo.brandId) {
          skuException =
            prompt(
              msg + "\n" + t("Motif de dérogation", "Exception reason"),
            )?.trim() ?? "";
          if (!skuException) return;
        } else if (!confirm(msg)) return;
      }
      if (
        skus.some((v) => original.previous.map(normalized).includes(v)) &&
        !confirm(t("Réutiliser un ancien SKU ?", "Reuse a previous SKU?"))
      )
        return;
    }
    setBusy(true);
    const previous = snapshot();
    try {
      const committed = { ...demo, review: review ? 1 : demo.review };
      const { freight, ...values } = committed;
      const identification = { ...values, kind: freight.kind };
      const relationshipDraft = saveLinks(catalog, item.id, graph, links);
      const data =
        decided ||
        photoChanged ||
        rulesDirty ||
        techChanged ||
        contentChanged ||
        copyChanged ||
        !equal(physical, item.physical) ||
        JSON.stringify(identification) !==
          JSON.stringify(item.identification) ||
        logisticsChanged ||
        plannerChanged ||
        !!relationshipDraft
          ? {
              ...draft,
              enrichment: decided ? assistance.decisions : undefined,
              image: photoChanged ? (photo ?? null) : undefined,
              answers,
              impedanceMeta: tech.meta,
              revision: baseRevision,
              nomenclature:
                rulesDirty || reclassifying || techChanged
                  ? { token: catalog.token, changes }
                  : undefined,
              enrichmentDefinitions: enrichmentDefinitions.length
                ? enrichmentDefinitions
                : undefined,
              physical,
              changeId,
              skuException,
              generated,
              identification,
              logisticsProfile: logisticsChanged
                ? logisticsProfile(freight)
                : undefined,
              plannerProfile: plannerChanged
                ? validatePlannerProfile(planner)
                : undefined,
              description: item.description,
              presentationEdit: copyChanged
                ? {
                    value: serialize(copy, item.presentation),
                    removeTranslated: clear,
                    sharedBase: sharedChanges.length
                      ? Object.fromEntries(
                          sharedChanges.map((u) => [
                            u.id,
                            {
                              label: catalog.library.find((v) => v.id === u.id)!
                                .label,
                              revisions: Object.fromEntries(
                                catalog.articles
                                  .filter((a) =>
                                    a.presentation.uses.some(
                                      (v) => v.id === u.id,
                                    ),
                                  )
                                  .map((a) => [a.id, a.revision!]),
                              ),
                            },
                          ]),
                        )
                      : undefined,
                  }
                : undefined,
              impedance: digital ? item.impedance : impedance,
              impedanceInput: digital ? item.impedanceInput : tech.input,
              net_kg: digital ? item.net_kg : net_kg,
              relationshipDraft,
            }
          : undefined;

      commitIdentity(catalog, item, committed);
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
      const next = await window.gear.commit(
        staged.version,
        staged.demo,
        data,
        previous.demo,
      );
      receive(next);
      update(
        identity(
          next.catalog,
          next.catalog.articles.find((a) => a.id === item.id)!,
        ),
      );

      saved(next.catalog);
      setEditing(false);
      setEnrichmentDefinitions([]);
      setError(null);
      choose(
        active === "identity" || active === "description" ? "overview" : active,
      );
    } catch (failure) {
      const message =
        failure instanceof Error ? failure.message : String(failure);
      setError(
        /stale|revision|modified elsewhere/i.test(message)
          ? {
              message: t(
                "Conflit de révision : la fiche a changé depuis son ouverture. Vos saisies sont conservées; comparez les versions avant de réessayer.",
                "Revision conflict: the item changed since it was opened. Your edits are preserved; compare versions before retrying.",
              ),
              tab: active,
            }
          : /missing identity|physical measurements|invalid dimensions|technical validation/i.test(
                message,
              )
            ? {
                message: t(
                  "La validation de la fiche est refusée. Corrigez les obligations signalées dans Identification, Technique ou Logistique.",
                  "Article validation was refused. Correct the requirements marked in Identification, Technical or Logistics.",
                ),
                tab: /physical|dimensions/i.test(message)
                  ? "technical"
                  : "identity",
              }
            : /reserved code|unknown brand|unknown article|forbidden|duplicate|invalid/i.test(
                  message,
                )
              ? {
                  message: t(
                    "Erreur métier : une règle ou une valeur empêche l’enregistrement. Vos saisies sont conservées; consultez l’onglet concerné.",
                    "Business rule error: a rule or value prevents saving. Your edits are preserved; check the relevant tab.",
                  ),
                  tab: active,
                }
              : {
                  message: t(
                    "Erreur de persistance ou erreur technique inattendue. Vos saisies restent ouvertes dans cette fiche; réessayez ou copiez-les avant de quitter.",
                    "Persistence or unexpected technical error. Your edits remain open in this item; retry or copy them before leaving.",
                  ),
                  tab: active,
                },
      );
    } finally {
      setBusy(false);
    }
  }

  function dictionaryLabel(id: string) {
    const row = catalog.directory.dictionary.find((r) => r.id === id);
    return row && t(row.name, row.en || row.name);
  }
  const weight =
    current.freight.kind === 2
      ? t("Poids à vide", "Tare weight")
      : (dictionaryLabel(fieldIds.net_kg) ?? t("Poids net", "Net weight"));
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
  const articleDimensions = item.physical?.dimensions ?? [null, null, null];
  const displayedDimensions = articleDimensions.map((value) =>
    value === null
      ? "—"
      : (Number(value) / (current.freight.kind === 2 ? 10 : 1)).toLocaleString(
          catalog.locale,
          {
            maximumSignificantDigits: 15,
          },
        ),
  );
  const hasArticleDimensions = articleDimensions.some(
    (value) => value !== null,
  );
  const hasDistinctUseDimensions =
    !current.freight.same &&
    current.freight.use.some((value, index) => {
      if (!value.trim()) return false;
      const use = Number(value.replace(",", "."));
      const transport = Number(
        current.freight.transport[index].replace(",", "."),
      );
      return !Number.isFinite(transport) || use !== transport;
    });
  const hasMeasures =
    !digital &&
    (kpis.length > 0 || item.net_kg !== null || hasArticleDimensions);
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
      {journal && (
        <HistoryPanel
          key={item.revision}
          catalog={catalog}
          current={item as Saved}
          baseline={baselineItem as Saved}
          editing={editing}
          draft={conflict ? localItem() : undefined}
          tab={active}
          close={() => showJournal(false)}
          merge={merge}
        />
      )}
      <header>
        {src ? (
          <img className="main-image" alt="" src={src} />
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
        <button
          disabled={editing && dirty}
          title={
            editing && dirty
              ? t(
                  "Enregistrez ou annulez les modifications avant l’enrichissement",
                  "Save or discard edits before enrichment",
                )
              : undefined
          }
          onClick={() => {
            if (!editing) startEdit();
            choose("technical");
            setGlobalEnrichmentTrigger((value) => value + 1);
          }}
        >
          {t("Enrichir la fiche", "Enrich article")}
        </button>
        <button
          onClick={() => showJournal(true)}
          aria-label={
            conflict
              ? t("Comparer le brouillon", "Compare draft")
              : t("Journal de la fiche", "Item history")
          }
        >
          {conflict ? t("Comparer", "Compare") : t("Journal", "History")} · R
          {item.revision}
        </button>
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
                  {kpis.map((r) => (
                    <button
                      key={r.property.id}
                      className="metric"
                      onClick={() => {
                        target(r.property.id);
                        requestAnimationFrame(() =>
                          document
                            .getElementById("tech-" + r.property.id)
                            ?.scrollIntoView({ block: "center" }),
                        );
                        setFold({ ...fold, [r.values.group]: true });
                        choose("technical");
                      }}
                    >
                      <Icon name="wave" />
                      {dictionaryLabel(r.property.id)}
                      <strong>
                        {r.property.id === fieldIds.impedance
                          ? impedanceText()
                          : retained
                              .filter((a) => a.property === r.property.id)
                              .map((a) =>
                                renderRow(
                                  catalog.directory,
                                  a,
                                  catalog.locale === "en",
                                  r.values.unit,
                                ),
                              )
                              .join(", ")}
                      </strong>
                    </button>
                  ))}
                  {weightMetric()}
                  {hasArticleDimensions && (
                    <button
                      className="metric"
                      onClick={() => choose("technical")}
                    >
                      <Icon name="box" />
                      {t("Dimensions de l’article", "Article dimensions")}
                      <strong>
                        {displayedDimensions.join(" × ")}{" "}
                        {current.freight.kind === 2 ? "cm" : "mm"}
                      </strong>
                    </button>
                  )}
                </div>
              )}
            </div>
            {imagePanel}
            {!editing && (
              <ProductPDF
                key={catalog.token + item.revision}
                catalog={catalog}
                item={item}
                fix={(tab, id) => {
                  startEdit();
                  choose(tab === "image" ? "identity" : tab);
                  const row = rows.find((r) => r.property.id === id);
                  if (row) {
                    target(row.property.id);
                    setFold({ [row.values.group]: true });
                  }
                  requestAnimationFrame(() => {
                    const el = id
                      ? document.getElementById("tech-" + id)
                      : tab === "identity"
                        ? document.getElementById("review-status")
                        : tab === "image"
                          ? document.querySelector(".photo-editor")
                          : null;
                    if (el?.parentElement instanceof HTMLDetailsElement)
                      el.parentElement.open = true;
                    el?.scrollIntoView({ block: "center" });
                  });
                }}
              />
            )}
            {!editing && (
              <InternalPDF key={item.revision} catalog={catalog} item={item} />
            )}
            <Reading
              data={editing ? copy : initial}
              lang={catalog.locale}
              t={t}
              values={values}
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
        {active === "identity" && imagePanel}
        {active === "identity" && (
          <Identification
            preview={
              reclassifying && (
                <Preview
                  c={catalog}
                  before={before}
                  after={rows}
                  oldFamily={original.family}
                  secondary={demo.secondary}
                  keep={(on) =>
                    update({
                      ...demo,
                      secondary: on
                        ? [...demo.secondary, original.family]
                        : demo.secondary.filter((id) => id !== original.family),
                    })
                  }
                  open={(id) => {
                    focusRule(id);
                    choose("technical");
                  }}
                  apply={applyRule}
                />
              )
            }
            directory={catalog.directory}
            markGenerated={markGenerated}
            d={demo}
            update={update}
            name={draft.name}
            rename={(name) => setDraft({ ...draft, name })}
            t={t}
            review={review}
            catalogId={catalog.id}
            token={catalog.token}
            saved={saved}
          />
        )}
        {active === "description" && item.presentation.unsupported && (
          <p role="alert">
            {t(
              "Format de présentation inconnu. Original conservé en lecture seule.",
              "Unknown presentation format. Original preserved as read-only.",
            )}
          </p>
        )}
        {active === "description" && !item.presentation.unsupported && (
          <Presentation
            illustration={
              photo?.rights === "allowed" && src ? (
                <figure>
                  <img style={{ maxWidth: 220 }} src={src} alt="" />
                  <figcaption>{photo.credit}</figcaption>
                </figure>
              ) : null
            }
            library={library}
            data={copy}
            update={setCopy}
            lang={lang}
            setLang={setLang}
            t={t}
            values={values}
            eligible={!review && demo.review === 2 && !demo.archived}
          />
        )}
        {active === "technical" &&
          editing &&
          catalog.directory.dictionary.some(
            (r) => r.category === "list" && r.extensible && !r.archived,
          ) && (
            <details className="registry">
              <summary>
                {t("Ajouter une option commune", "Add shared option")}
              </summary>
              <Dictionary catalog={catalog} saved={saved} sheet />
            </details>
          )}
        {active === "technical" && (
          <details open className="physical-specifications">
            <summary>
              {t("Caractéristiques physiques", "Physical specifications")}
            </summary>
            {current.freight.kind === 4 ? (
              <p>
                {t(
                  "Sans objet pour une référence immatérielle.",
                  "Not applicable to an intangible reference.",
                )}
              </p>
            ) : (
              <>
                <div className="physical-grid">
                  {[
                    t("Largeur (L)", "Width (W)"),
                    t("Hauteur (H)", "Height (H)"),
                    t("Profondeur (P)", "Depth (D)"),
                  ].map((label, index) =>
                    editing ? (
                      <label key={label}>
                        <span>
                          {label} · mm{" "}
                          {current.freight.kind === 0 && <em>*</em>}
                        </span>
                        <input
                          aria-label={label + " (mm)"}
                          inputMode="decimal"
                          value={current.freight.transport[index]}
                          onChange={(event) =>
                            update({
                              ...current,
                              freight: {
                                ...current.freight,
                                transport: current.freight.transport.map(
                                  (value, i) =>
                                    i === index ? event.target.value : value,
                                ) as [string, string, string],
                              },
                            })
                          }
                        />
                      </label>
                    ) : (
                      <div key={label}>
                        <small>
                          {label} · {current.freight.kind === 2 ? "cm" : "mm"}
                        </small>
                        <b>
                          {current.freight.transport[index]
                            ? (
                                Number(current.freight.transport[index]) /
                                (current.freight.kind === 2 ? 10 : 1)
                              ).toLocaleString(catalog.locale, {
                                maximumSignificantDigits: 15,
                              })
                            : "—"}
                        </b>
                      </div>
                    ),
                  )}
                  {editing ? (
                    <label className="physical-weight">
                      <span>
                        {t("Poids net", "Net weight")} · kg{" "}
                        {current.freight.kind === 0 && <em>*</em>}
                      </span>
                      <input
                        id="net-weight"
                        aria-label={t("Poids net (kg)", "Net weight (kg)")}
                        inputMode="decimal"
                        value={draft.net_kg}
                        onChange={(event) =>
                          setDraft({ ...draft, net_kg: event.target.value })
                        }
                      />
                    </label>
                  ) : (
                    <div className="physical-weight">
                      <small>{t("Poids net", "Net weight")} · kg</small>
                      <b>
                        {draft.net_kg
                          ? Number(
                              draft.net_kg.replace(",", "."),
                            ).toLocaleString(catalog.locale, {
                              maximumSignificantDigits: 15,
                            })
                          : "—"}
                      </b>
                    </div>
                  )}
                </div>
                {editing ? (
                  <label className="physical-same">
                    <input
                      type="checkbox"
                      checked={current.freight.same}
                      onChange={(event) =>
                        update({
                          ...current,
                          freight: {
                            ...current.freight,
                            same: event.target.checked,
                          },
                        })
                      }
                    />
                    {t(
                      "Dimensions identiques en utilisation",
                      "Dimensions identical in use",
                    )}
                  </label>
                ) : null}
                {!current.freight.same &&
                  (editing || hasDistinctUseDimensions) && (
                    <section className="physical-use-section">
                      <h3>
                        {t("Dimensions en utilisation", "Dimensions in use")}
                      </h3>
                      {editing && (
                        <p>
                          {t(
                            "À renseigner uniquement si le matériel change de dimensions lorsqu’il est déployé ou utilisé.",
                            "Enter these only when the item changes dimensions when deployed or in use.",
                          )}
                        </p>
                      )}
                      <div className="physical-grid physical-use">
                        {[
                          t("Largeur (L)", "Width (W)"),
                          t("Hauteur (H)", "Height (H)"),
                          t("Profondeur (P)", "Depth (D)"),
                        ].map((label, index) =>
                          editing ? (
                            <label key={label}>
                              {label} · mm
                              <input
                                aria-label={
                                  t("Utilisation", "In use") +
                                  " · " +
                                  label +
                                  " (mm)"
                                }
                                inputMode="decimal"
                                value={current.freight.use[index]}
                                onChange={(event) =>
                                  update({
                                    ...current,
                                    freight: {
                                      ...current.freight,
                                      use: current.freight.use.map(
                                        (value, i) =>
                                          i === index
                                            ? event.target.value
                                            : value,
                                      ) as [string, string, string],
                                    },
                                  })
                                }
                              />
                            </label>
                          ) : (
                            <div key={label}>
                              <small>{label} · mm</small>
                              <b>{current.freight.use[index] || "—"}</b>
                            </div>
                          ),
                        )}
                      </div>
                    </section>
                  )}
              </>
            )}
          </details>
        )}
        {active === "technical" && (
          <ArticleRules
            c={catalog}
            rows={rows}
            editing={editing}
            focus={ruleFocus}
            family={current.family}
            apply={applyRule}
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
          <>
            <Technical
              assist={{
                work: assistance,
                update: setAssistance,
                id: item.id,
                identity: current,
                globalTrigger: globalEnrichmentTrigger,
                physical: {
                  dimensions: current.freight.transport,
                  useDimensions: current.freight.use,
                  same: current.freight.same,
                  netWeightKg: draft.net_kg,
                },
                applyPhysical: (field, values) => {
                  if (field === "net_weight_kg")
                    setDraft({ ...draft, net_kg: String(values[0]) });
                  else if (field === "dimensions_use_mm")
                    update({
                      ...current,
                      freight: {
                        ...current.freight,
                        use: values.map(String) as [string, string, string],
                        same: false,
                      },
                    });
                  else if (field === "dimensions_mm")
                    update({
                      ...current,
                      freight: {
                        ...current.freight,
                        transport: values.map(String) as [
                          string,
                          string,
                          string,
                        ],
                      },
                    });
                  else {
                    const index =
                      field === "width_mm" ? 0 : field === "height_mm" ? 1 : 2;
                    update({
                      ...current,
                      freight: {
                        ...current.freight,
                        transport: current.freight.transport.map((value, i) =>
                          i === index ? String(values[0]) : value,
                        ) as [string, string, string],
                      },
                    });
                  }
                },
              }}
              traces={traces}
              catalog={catalog}
              family={current.family}
              rows={rows}
              answers={answers}
              save={setAnswers}
              display={impedanceText()}
              impedance={editing ? tech : base}
              setRule={(r, settings) =>
                applyRule(r.property.id, {
                  property: r.property.id,
                  mode: "override",
                  ...r.local,
                  settings: { ...r.local?.settings, ...settings },
                })
              }
              addProperty={(definition) => {
                setEnrichmentDefinitions((previous) => [
                  ...previous,
                  definition,
                ]);
                applyRule(definition.id, {
                  property: definition.id,
                  mode: "add",
                  settings: { requirement: "optional" },
                });
              }}
              change={(next) => {
                setTech({ ...next, input: next.input });
                setDraft({ ...draft, impedance: next.value });
              }}
              editing={editing}
              t={t}
              fold={fold}
              setFold={setFold}
              focus={focus}
            />
            {malformed && (
              <small role="alert">
                {t(
                  "Vérifiez les mesures et les motifs de surcharge.",
                  "Check measurements and override reasons.",
                )}
              </small>
            )}
            {!!errors.length && (
              <small role="alert">
                {t(
                  "Validation impossible · option interdite, propriété archivée ou doublon.",
                  "Validation blocked · forbidden option, archived property or duplicate.",
                )}
              </small>
            )}
            {!!warnings.length && (
              <small>{t("Doublon à vérifier", "Check duplicate")}</small>
            )}
          </>
        )}
        {active === "logistics" && (
          <Logistics
            articleId={item.id}
            weightLabel={weight}
            packing={packing}
            d={{
              ...current,
              freight: { ...current.freight, accessoryOf: shared?.from ?? "" },
            }}
            update={updateLogistics}
            t={t}
            weight={editing ? draft.net_kg : fields(item).net_kg}
            editing={editing}
            speaker={speakerDemo(item)}
            identify={() => choose(editing ? "identity" : "overview")}
            sim={sim}
            setSim={setSim}
            articles={catalog.articles
              .filter((article) => article.id !== item.id)
              .map((article) => ({
                id: article.id,
                name: displayTitle(
                  identity(catalog, article),
                  designation(article),
                  catalog.locale === "en",
                ),
                netKg: article.net_kg,
                volumeM3: volume(
                  (article.physical?.dimensions ?? [null, null, null]).map(
                    (value) => value?.toString() ?? "",
                  ),
                ),
                configurations: article.logisticsProfile?.configurations ?? [],
                plannerProfile: article.plannerProfile,
              }))}
            relationships={catalog.relationships}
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
        {active === "compatibility" && (
          <Compatibility
            c={catalog}
            article={{ ...item, answers, plannerProfile: planner }}
            profile={planner}
            onChange={setPlanner}
            editing={editing}
            t={t}
          />
        )}
        {active === "planning" && (
          <PlannerPanel
            c={catalog}
            article={item}
            profile={planner}
            onChange={setPlanner}
            editing={editing}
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
                          "Poids et dimensions de transport enregistrés.",
                          "Weight and transport dimensions are saved.",
                        )
                      : active === "technical"
                        ? t(
                            "Valeurs techniques enregistrées avec la fiche.",
                            "Technical values are saved with the item.",
                          )
                        : active === "description"
                          ? t(
                              "Présentation · Textes et traductions enregistrés localement.",
                              "Presentation · Texts and translations saved locally.",
                            )
                          : t(
                              "Identification · Enregistrement local dans le catalogue.",
                              "Identification · Saved locally in the catalog.",
                            )}
            </small>
          )}
          {error ? (
            <div className="save-error" role="alert" aria-live="assertive">
              <span>{error.message}</span>
              {error.tab !== active && (
                <button onClick={() => choose(error.tab)}>
                  {t("Ouvrir", "Open")} · {labels[error.tab] ?? error.tab}
                </button>
              )}
            </div>
          ) : invalid ? (
            <div className="save-error" role="alert" aria-live="assertive">
              <span>
                {labels[invalid] +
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
                            : invalid === "technical"
                              ? t(
                                  "Vérifiez les nombres, angles et bornes de fréquence",
                                  "Check numbers, angles and frequency limits",
                                )
                              : t(
                                  "Nombre positif ou nul attendu",
                                  "Enter a non-negative number",
                                ))}
              </span>
              {invalid !== active && (
                <button
                  onClick={() => {
                    choose(invalid);
                    if (invalid === "technical")
                      requestAnimationFrame(() =>
                        document
                          .querySelector<HTMLElement>(
                            ".physical-specifications input[aria-invalid='true']",
                          )
                          ?.focus(),
                      );
                  }}
                >
                  {t("Corriger dans", "Fix in")} · {labels[invalid]}
                </button>
              )}
            </div>
          ) : dirty ? (
            <small role="status">
              {review
                ? t(
                    "Non enregistré · Passera à « À vérifier »",
                    "Unsaved · Will need review",
                  )
                : t("Modifications non enregistrées", "Unsaved changes")}
            </small>
          ) : (
            <small role="status">
              {active === "overview" ? (
                <span className="shortcut">
                  <kbd>{t("Échap", "Esc")}</kbd>
                  {t("Fermer", "Close")}
                </span>
              ) : (
                <code>{current.code}</code>
              )}
            </small>
          )}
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
          <button className="primary" onClick={startEdit}>
            <Icon name="edit" />
            {t("Modifier", "Edit")}
          </button>
        )}
      </footer>
    </dialog>
  );
}
