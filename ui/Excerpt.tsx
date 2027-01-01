import React, { useEffect, useState } from "react";
import {
  localLines,
  pendingMeta,
  suggestions,
  type Decision,
  type EvidenceLine,
} from "../desktop/excerpt";
import type { Answer } from "../desktop/answers";
import {
  makeRow,
  numeric,
  interval,
  renderCell,
  scale,
} from "../desktop/answers";
import { referenceNumber } from "../desktop/measures";
import { fieldIds } from "../desktop/presentation";
import { emptyDefinition } from "../desktop/dictionary";
import type { Effective } from "../desktop/nomenclature";
import type { Identification, Snapshot } from "../desktop/service";
import type {
  EnrichmentSourcesResult,
  ExtractionProperty,
  LocalEnrichmentSource,
  StoredPreviewResult,
} from "../desktop/enrichment";
import type { Entry } from "./Technical";

export type Work = { decisions: Decision[]; lines: EvidenceLine[] };
export type Assist = {
  work: Work;
  update: (w: Work) => void;
  id: string;
  identity: Pick<Identification, "brand" | "model" | "sku">;
  physical: {
    dimensions: [string, string, string];
    useDimensions: [string, string, string];
    same: boolean;
    netWeightKg: string;
  };
  applyPhysical: (
    field: NonNullable<
      StoredPreviewResult["discoveredProperties"][number]["physical"]
    >["field"],
    values: number[],
  ) => void;
};
type Props = Assist & {
  catalog: Snapshot;
  rows: Effective[];
  answers: Answer[];
  save: (a: Answer[]) => void;
  en: boolean;
  impedance: Entry;
  change: (e: Entry) => void;
  addProperty: (property: import("../desktop/dictionary").Definition) => void;
  globalTrigger?: number;
};
type FileText = Awaited<ReturnType<typeof window.gear.supplierFile>>;
const key = (e: EvidenceLine) =>
  JSON.stringify([e.method, e.source, e.position, e.line]);
export function actionName(action: Decision["action"], en: boolean) {
  return {
    accept: ["Acceptée", "Accepted"],
    correct: ["Corrigée", "Corrected"],
    reject: ["Refusée", "Rejected"],
    defer: ["Différée", "Deferred"],
  }[action][+en];
}
function evidenceLabel(source: import("../desktop/enrichment").SearchSource) {
  return [source.title, source.location, source.url]
    .filter(Boolean)
    .join(" · ");
}
function evidenceKind(
  source: import("../desktop/enrichment").SearchSource,
  en: boolean,
) {
  if (source.origin === "file") return en ? "Local file" : "Fichier local";
  if (source.origin === "manual")
    return en ? "Manual excerpt" : "Extrait manuel";
  return source.official
    ? en
      ? "Official web document"
      : "Document Web officiel"
    : en
      ? "Secondary web source"
      : "Source Web secondaire";
}
export function Excerpt({
  catalog,
  identity,
  id,
  rows,
  answers,
  save,
  en,
  impedance,
  change,
  addProperty,
  globalTrigger = 0,
  physical,
  applyPhysical,
  work,
  update,
}: Props) {
  const [busy, wait] = useState(false);
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [excerpt, enter] = useState(""),
    [source, reference] = useState(""),
    [file, load] = useState<FileText>(),
    [page, show] = useState(0),
    [message, status] = useState(""),
    [prior, history] = useState<Decision[]>([]),
    [edits, correct] = useState<Record<string, string>>({}),
    [notes, note] = useState<Record<string, string>>({}),
    [date, stamp] = useState(() => new Date().toISOString());
  const [targets, chooseTargets] = useState<string[]>(() =>
    rows
      .filter(
        (row) => row.state === "active" && row.property.id !== fieldIds.net_kg,
      )
      .map((row) => row.property.id),
  );
  const [remote, setRemote] = useState<StoredPreviewResult>();
  const [sourceSearch, setSourceSearch] = useState<EnrichmentSourcesResult>();
  const [selectedSourceIds, setSelectedSourceIds] = useState<number[]>([]);
  const [localSources, setLocalSources] = useState<LocalEnrichmentSource[]>([]);
  const [selectedLocalSourceIds, setSelectedLocalSourceIds] = useState<
    string[]
  >([]);
  const [corrections, setCorrections] = useState<Record<string, string>>({});
  const [correctionReasons, setCorrectionReasons] = useState<
    Record<string, string>
  >({});
  const [selectedProposals, setSelectedProposals] = useState<string[]>([]);
  const [matchConfirmed, setMatchConfirmed] = useState(false);
  const [openaiReady, setOpenaiReady] = useState(false);
  const [searchReady, setSearchReady] = useState(false);
  const [requestId, setRequestId] = useState("");
  const [discoveryMatches, setDiscoveryMatches] = useState<
    Record<string, string>
  >({});
  const [discoveryNames, setDiscoveryNames] = useState<Record<string, string>>(
    {},
  );
  const [createdDiscoveryTargets, setCreatedDiscoveryTargets] = useState<
    Record<string, string>
  >({});
  const availableWebSources = sourceSearch?.sources ?? [];
  const t = (fr: string, english: string) => (en ? english : fr);
  const { lines, decisions } = work,
    dir = catalog.directory;
  const canApplyRemote =
    remote?.itemMatch.status === "exact" ||
    (remote?.itemMatch.status === "ambiguous" && matchConfirmed);
  useEffect(() => {
    window.gear
      .enrichmentCredentialStatus()
      .then((value) => {
        setOpenaiReady(value.available && value.openai);
        setSearchReady(value.available && value.langsearch);
      })
      .catch(() => {
        setOpenaiReady(false);
        setSearchReady(false);
      });
    window.gear
      .history()
      .then((revisions) => {
        const latest = new Map<string, Decision>();
        for (const r of revisions)
          for (const d of r.enrichment ?? [])
            if (!latest.has(d.id)) latest.set(d.id, d);
        history([...latest.values()].filter((d) => d.action === "defer"));
      })
      .catch(() => status(t("Journal indisponible", "History unavailable")));
  }, []);
  const parse = (text: string) =>
    suggestions(dir, rows, answers, text, en, impedance, identity);
  const current = parse(excerpt).map((p) => ({
    source: source.trim(),
    line: p.line,
    date,
    position:
      (file?.pdf ? "p. " + (page + 1) + " · " : "") + "L" + (p.index + 1),
    method: file?.pdf
      ? ("pdf" as const)
      : file
        ? ("file" as const)
        : ("paste" as const),
  }));
  const add = (incoming: EvidenceLine[]) => {
    const merged = new Map(lines.map((e) => [key(e), e]));
    for (const e of incoming) merged.set(key(e), e);
    update({ ...work, lines: [...merged.values()] });
  };
  const unique = new Map(
    [...current, ...lines, ...prior].map((e) => [key(e), e]),
  );
  const candidates = [...unique.values()].flatMap((e) => {
    const p = parse(e.line)[0];
    return p && (!("property" in e) || e.property === p.next.property)
      ? [{ ...p, e, k: key(e) }]
      : [];
  });
  function selectPage(f: NonNullable<FileText>, index: number) {
    show(index);
    enter(f.pages[index]);
    stamp(new Date().toISOString());
    status(
      !f.pages[index].trim()
        ? t(
            "Page sans texte exploitable. Collez un extrait.",
            "No readable text. Paste an excerpt.",
          )
        : f.pages[index].split("\n").length > 500
          ? t(
              "Analyse limitée aux 500 premières lignes.",
              "Only the first 500 lines are analyzed.",
            )
          : "",
    );
  }
  async function pick() {
    wait(true);
    try {
      const f = await window.gear.supplierFile();
      if (!f) return;
      load(f);
      reference(f.name);
      selectPage(f, 0);
    } catch {
      status(
        t(
          "Lecture impossible. Vérifiez le format ou collez le texte.",
          "Cannot read file. Check format or paste text.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  function addDocumentSource() {
    const text = excerpt.trim();
    if (!text) {
      status(
        t(
          "Aucun texte à ajouter au dossier documentaire.",
          "There is no text to add to the source dossier.",
        ),
      );
      return;
    }
    const isFile = !!file;
    const title = isFile
      ? file.name
      : source.trim() ||
        t("Extrait manuel", "Manual excerpt") + ` ${localSources.length + 1}`;
    const location = isFile
      ? file.pdf
        ? `PDF · ${t("page", "page")} ${page + 1}`
        : t("Lignes", "Lines") + ` 1–${Math.max(1, excerpt.split("\n").length)}`
      : t("Extrait manuel", "Manual excerpt");
    const duplicate = localSources.some(
      (candidate) =>
        candidate.origin === (isFile ? "file" : "manual") &&
        candidate.title === title &&
        candidate.location === location &&
        candidate.text === text.slice(0, 8000),
    );
    if (duplicate) {
      status(
        t(
          "Cet extrait est déjà dans le dossier.",
          "This excerpt is already in the dossier.",
        ),
      );
      return;
    }
    const truncated = text.length > 8000;
    const next: LocalEnrichmentSource = {
      id: crypto.randomUUID(),
      title: title.slice(0, 200),
      text: text.slice(0, 8000),
      origin: isFile ? "file" : "manual",
      location,
      method: file ? (file.pdf ? "pdf" : "file") : "paste",
      consultedAt: new Date().toISOString(),
      truncated,
    };
    setLocalSources((current) => [...current, next]);
    setRemote(undefined);
    status(
      truncated
        ? t(
            "Extrait ajouté. Le texte transmis est limité aux 8 000 premiers caractères; réduisez-le dans le champ avant d’en ajouter un autre si nécessaire.",
            "Excerpt added. Text sent is limited to the first 8,000 characters; trim it in the field before adding another if needed.",
          )
        : t(
            "Extrait ajouté au dossier documentaire.",
            "Excerpt added to the source dossier.",
          ),
    );
  }
  function removeDocumentSource(id: string) {
    setLocalSources((current) => current.filter((source) => source.id !== id));
    setSelectedLocalSourceIds((current) =>
      current.filter((sourceId) => sourceId !== id),
    );
    setRemote(undefined);
  }
  async function enrich(
    _forceRefresh = false,
    scope: "official" | "expanded" = "official",
  ) {
    const article = catalog.articles.find((item) => item.id === id);
    if (!article) return;
    if (scope === "official") {
      const approved = confirm(
        t(
          "Gear42 va rechercher des documents d’abord sur le domaine officiel de la marque. L’analyse par IA ne commence qu’après votre sélection explicite des sources. Continuer ?",
          "Gear42 will first search the brand’s official domain. AI analysis starts only after you explicitly select sources. Continue?",
        ),
      );
      if (!approved) return;
    }
    wait(true);
    status(
      scope === "official"
        ? t(
            "Recherche sur le domaine officiel…",
            "Searching the official domain…",
          )
        : t("Recherche élargie en cours…", "Expanded search in progress…"),
    );
    const currentRequestId = crypto.randomUUID();
    setRequestId(currentRequestId);
    try {
      const result = await window.gear.enrichmentSources({
        requestId: currentRequestId,
        articleId: id,
        expectedRevision: article.revision ?? 0,
        propertyIds: targets,
        scope,
        ...(scope === "expanded" && sourceSearch
          ? { priorSearchId: sourceSearch.searchId }
          : {}),
      });
      setSourceSearch(result);
      setSelectedSourceIds([]);
      setRemote(undefined);
      status(
        result.sources.length
          ? t(
              `${result.sources.length} source(s) trouvée(s). Vérifiez les documents et choisissez ceux à analyser.`,
              `${result.sources.length} source(s) found. Review the documents and choose which ones to analyze.`,
            )
          : t(
              "Aucune source exploitable trouvée. Vous pouvez élargir la recherche.",
              "No usable sources found. You can broaden the search.",
            ),
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : "";
      const diagnostics: Record<string, [string, string]> = {
        "Enrichment providers not configured": [
          "Clés fournisseur absentes ou configuration incomplète.",
          "Provider keys are missing or configuration is incomplete.",
        ],
        "No official manufacturer domain configured": [
          "Domaine officiel du fabricant absent ou invalide.",
          "Official manufacturer domain is missing or invalid.",
        ],
        "Manufacturer model is required": [
          "Modèle fabricant nécessaire pour identifier la référence.",
          "Manufacturer model is required to identify this item.",
        ],
        "Stale enrichment article": [
          "La fiche a changé depuis le lancement. Rechargez-la avant de recommencer.",
          "The item changed since this request. Reload it before retrying.",
        ],
        "Enrichment rate limit reached": [
          "Limite temporaire de demandes atteinte. Réessayez plus tard.",
          "Temporary request limit reached. Try again later.",
        ],
        "No official sources found": [
          "Aucune source officielle exploitable n’a été trouvée.",
          "No usable official sources were found.",
        ],
        "No official source text found": [
          "La recherche officielle a réussi, mais aucune source exploitable ne contient de texte. Élargissez la recherche ou vérifiez l’identification.",
          "The official search completed, but no usable source text was returned. Broaden the search or check the item identification.",
        ],
        "Missing structured extraction": [
          "La recherche a abouti, mais le fournisseur n’a renvoyé aucune analyse structurée. Réessayez ou consultez les sources.",
          "Search completed, but the provider returned no structured analysis. Retry or inspect the sources.",
        ],
        "Unverifiable structured extraction": [
          "La réponse d’analyse ne peut pas être vérifiée à partir des sources retenues. Aucune proposition n’a été appliquée.",
          "The analysis response cannot be verified against the selected sources. No proposal was applied.",
        ],
      };
      const known = diagnostics[reason];
      const lower = reason.toLowerCase();
      const http = reason.match(/HTTP\s+(\d{3})/i)?.[1];
      const phase = /(Search|Analysis|Extraction) provider:/i.test(reason)
        ? (/(Search|Analysis|Extraction) provider:/i.exec(reason)?.[1] ?? "")
        : "";
      const localizedPhase =
        phase.toLowerCase() === "search"
          ? t("la recherche", "search")
          : phase
            ? t("l’analyse", "analysis")
            : "";
      let message: [string, string] | undefined = known;
      if (!message && (http === "401" || http === "403"))
        message = [
          `${phase ? (phase.toLowerCase() === "search" ? "Le fournisseur de recherche" : "Le fournisseur d’analyse") : "Le fournisseur"} a refusé l’authentification ou l’accès. Vérifiez la configuration de la clé dans Paramètres.`,
          `${phase ? (phase.toLowerCase() === "search" ? "The search provider" : "The analysis provider") : "The provider"} rejected authentication or access. Check the API key configuration in Settings.`,
        ];
      else if (!message && (http === "429" || lower.includes("rate limit")))
        message = [
          "Le fournisseur limite temporairement les demandes. Attendez avant de réessayer.",
          "The provider is temporarily rate limiting requests. Wait before retrying.",
        ];
      else if (!message && lower.includes("timed out"))
        message = [
          `Délai dépassé${localizedPhase ? ` pendant ${localizedPhase}` : ""}. Vérifiez la connexion puis réessayez.`,
          `The request timed out${localizedPhase ? ` during ${localizedPhase}` : ""}. Check the connection and retry.`,
        ];
      else if (
        !message &&
        /fetch failed|network|socket|connection/i.test(reason)
      )
        message = [
          `Erreur réseau${localizedPhase ? ` pendant ${localizedPhase}` : ""}. Vérifiez la connexion puis réessayez.`,
          `Network error${localizedPhase ? ` during ${localizedPhase}` : ""}. Check the connection and retry.`,
        ];
      else if (!message && http)
        message = [
          `Le fournisseur a répondu avec le statut HTTP ${http}${localizedPhase ? ` pendant ${localizedPhase}` : ""}. Réessayez plus tard ou vérifiez sa disponibilité.`,
          `The provider returned HTTP ${http}${localizedPhase ? ` during ${localizedPhase}` : ""}. Retry later or check provider availability.`,
        ];
      else if (!message && phase)
        message = [
          `Échec pendant ${localizedPhase}. Aucune proposition n’a été appliquée. Réessayez ou consultez les journaux de diagnostic.`,
          `The request failed during ${localizedPhase}. No proposal was applied. Retry or inspect diagnostic logs.`,
        ];
      status(
        (message
          ? t(...message)
          : t(
              "Échec technique de l’enrichissement. La cause n’a pas pu être déterminée; aucune proposition n’a été appliquée.",
              "Enrichment failed for an undetermined reason; no proposal was applied.",
            )) +
          (requestId
            ? ` · ${t("Diagnostic", "Diagnostic")} ${requestId.slice(0, 8)}`
            : ""),
      );
    } finally {
      wait(false);
      setRequestId("");
    }
  }
  async function analyzeSources() {
    const article = catalog.articles.find((item) => item.id === id);
    const selectedLocalSources = localSources.filter((source) =>
      selectedLocalSourceIds.includes(source.id),
    );
    const selectedTotal =
      selectedSourceIds.length + selectedLocalSources.length;
    if (!article || selectedTotal === 0 || !openaiReady || selectedTotal > 5)
      return;
    const model = await window.gear.enrichmentModel();
    const selectedLabels = [
      ...(sourceSearch?.sources
        .filter((source) => selectedSourceIds.includes(source.id))
        .map((source) => source.title || source.url) ?? []),
      ...selectedLocalSources.map(
        (source) => `${source.title} · ${source.location}`,
      ),
    ];
    const selectedCharacters = [
      ...(sourceSearch?.sources
        .filter((source) => selectedSourceIds.includes(source.id))
        .map((source) => source.text.length) ?? []),
      ...selectedLocalSources.map((source) => source.text.length),
    ].reduce((total, length) => total + length, 0);
    if (
      !confirm(
        t(
          `Gear42 transmettra uniquement ces ${selectedTotal} source(s) au modèle OpenAI ${model} (${selectedCharacters.toLocaleString("fr")} caractères de texte) : ${selectedLabels.join(" ; ")}. Les fichiers binaires et chemins locaux ne sont pas transmis. La sortie est plafonnée à 6 000 tokens. Continuer ?`,
          `Gear42 will send only these ${selectedTotal} source(s) to OpenAI model ${model} (${selectedCharacters.toLocaleString("en")} text characters): ${selectedLabels.join("; ")}. Binary files and local paths are not sent. Output is capped at 6,000 tokens. Continue?`,
        ),
      )
    )
      return;
    wait(true);
    status(t("Analyse des sources retenues…", "Analyzing selected sources…"));
    const currentRequestId = crypto.randomUUID();
    setRequestId(currentRequestId);
    try {
      const result = await window.gear.enrichmentPreview({
        requestId: currentRequestId,
        articleId: id,
        expectedRevision: article.revision ?? 0,
        propertyIds: targets,
        ...(selectedSourceIds.length && sourceSearch
          ? { searchId: sourceSearch.searchId, selectedSourceIds }
          : {}),
        localSources: selectedLocalSources,
        forceRefresh: true,
      });
      setRemote(result);
      setSelectedSourceIds([]);
      setSelectedLocalSourceIds([]);
      setMatchConfirmed(false);
      setCorrections({});
      setCorrectionReasons({});
      setSelectedProposals([]);
      setDiscoveryMatches(
        Object.fromEntries(
          result.discoveredProperties
            .filter((candidate) => candidate.existing_target_id)
            .map((candidate) => [candidate.id, candidate.existing_target_id!]),
        ),
      );
      setDiscoveryNames(
        Object.fromEntries(
          result.discoveredProperties.map((candidate) => [
            candidate.id,
            candidate.label,
          ]),
        ),
      );
      status(
        result.cacheHit
          ? t("Analyse mise en cache réutilisée.", "Cached analysis reused.")
          : t(
              "Analyse terminée. Vérifiez chaque proposition et sa source.",
              "Analysis complete. Review every proposal and its source.",
            ),
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : "";
      const code = reason.match(/HTTP\s+(\d{3})/i)?.[1];
      const lower = reason.toLowerCase();
      const message =
        code === "401" || code === "403"
          ? t(
              "Le fournisseur d’analyse a refusé l’accès. Vérifiez sa configuration dans Paramètres.",
              "The analysis provider rejected access. Check its configuration in Settings.",
            )
          : code === "429"
            ? t(
                "Le fournisseur limite temporairement les demandes. Réessayez plus tard.",
                "The provider is temporarily rate limiting requests. Try again later.",
              )
            : lower.includes("timed out")
              ? t(
                  "Délai dépassé pendant l’analyse. Vérifiez la connexion puis réessayez.",
                  "The analysis timed out. Check the connection and retry.",
                )
              : /fetch failed|network|socket|connection/i.test(reason)
                ? t(
                    "Erreur réseau pendant l’analyse. Vérifiez la connexion puis réessayez.",
                    "Network error during analysis. Check the connection and retry.",
                  )
                : code
                  ? t(
                      `Le fournisseur a répondu avec le statut HTTP ${code} pendant l’analyse. Aucune proposition n’a été appliquée.`,
                      `The provider returned HTTP ${code} during analysis. No proposal was applied.`,
                    )
                  : /stale enrichment/i.test(reason)
                    ? t(
                        "La fiche ou la recherche a changé. Relancez la recherche.",
                        "The item or search changed. Run the search again.",
                      )
                    : /invalid|incomplete|structured|response/i.test(reason)
                      ? t(
                          "La réponse d’analyse est invalide ou incomplète. Aucune proposition n’a été appliquée.",
                          "The analysis response is invalid or incomplete. No proposal was applied.",
                        )
                      : t(
                          "Échec pendant l’analyse des sources; la cause n’a pas pu être déterminée. Aucune proposition n’a été appliquée.",
                          "Analysis failed for an undetermined reason. No proposal was applied.",
                        );
      status(
        `${message} · ${t("Diagnostic", "Diagnostic")} ${currentRequestId.slice(0, 8)}`,
      );
    } finally {
      wait(false);
      setRequestId("");
    }
  }
  useEffect(() => {
    if (globalTrigger > 0) setWorkspaceOpen(true);
    // The header opens the workspace; the user starts a provider request there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [globalTrigger]);
  function decideRemote(
    proposal: ExtractionProperty & { id: string },
    action: Decision["action"],
    createdProperty = false,
  ) {
    if (work.decisions.some((decision) => decision.id === proposal.id)) return;
    const target = dir.dictionary.find(
      (item) => item.id === proposal.target_id && item.category === "property",
    );
    const parent =
      (proposal.role_id
        ? dir.dictionary.find(
            (item) =>
              item.category === "property" &&
              item.kind === "compound" &&
              item.policy.roles.some(
                (role) =>
                  role.id === proposal.role_id &&
                  role.property === proposal.target_id,
              ),
          )
        : undefined) ?? target;
    if (!parent || !remote) return;
    const existing = answers.find((row) => row.property === parent.id);
    const old = parent.multiple ? undefined : existing;
    const oldCell = proposal.role_id
      ? old?.cells.find(
          (cell) =>
            cell.role === proposal.role_id &&
            cell.property === proposal.target_id,
        )
      : old?.cells[0];
    const isImpedance = parent.id === fieldIds.impedance;
    const currentMeta = isImpedance ? impedance.meta : oldCell?.meta;
    const previous = isImpedance
      ? impedance.input
        ? `${impedance.input.text} ${dir.units.find((unit) => unit.id === impedance.input?.unitId)?.symbol ?? ""}`.trim()
        : impedance.value
      : parent.multiple
        ? answers
            .filter((row) => row.property === parent.id)
            .flatMap((row) =>
              row.cells
                .filter(
                  (cell) => !proposal.role_id || cell.role === proposal.role_id,
                )
                .map((cell) => renderCell(dir, cell, en)),
            )
            .join("; ")
            .slice(0, 1000)
        : oldCell
          ? renderCell(dir, oldCell, en).slice(0, 1000)
          : "";
    const evidence = remote.sources.find((source) =>
      proposal.source_refs.includes(source.id),
    );
    const now = new Date().toISOString();
    const value = (
      corrections[proposal.id] ??
      proposal.normalized_candidate ??
      proposal.raw_value ??
      proposal.status
    ).slice(0, 1000);
    if (action === "accept" || action === "correct") {
      if (!canApplyRemote || !evidence) return;
      if (currentMeta?.locked) {
        status(
          t(
            "Valeur verrouillée : proposition non appliquée.",
            "Locked value: proposal not applied.",
          ),
        );
        return;
      }
      if (
        currentMeta?.verification === "verified" &&
        !confirm(
          t(
            "Cette valeur est vérifiée. Confirmer son remplacement dans le brouillon ?",
            "This value is verified. Confirm replacing it in the draft?",
          ),
        )
      )
        return;
      if (action === "correct") {
        const reason = correctionReasons[proposal.id]?.trim();
        if (!reason) return;
        const matchReason = matchConfirmed
          ? t(
              "Correspondance de l’article vérifiée manuellement",
              "Item match manually verified",
            )
          : "";
        const decision: Decision = {
          id: proposal.id,
          property: proposal.target_id,
          role: proposal.role_id ?? undefined,
          name: target?.name ?? parent.name,
          source: evidenceLabel(evidence).slice(0, 1000),
          line: (proposal.excerpt ?? proposal.raw_value ?? "").slice(0, 1000),
          position: evidenceKind(evidence, en),
          date: now,
          method: "assisted",
          previous,
          value,
          confidence: proposal.uncertainty === "low" ? 2 : 1,
          action,
          createdProperty,
          reason: [reason.slice(0, 400), matchReason]
            .filter(Boolean)
            .join(" · "),
        };
        applyRemoteValue(parent, proposal, value, decision, old);
        return;
      }
      const decision: Decision = {
        id: proposal.id,
        property: proposal.target_id,
        role: proposal.role_id ?? undefined,
        name: target?.name ?? parent.name,
        source: (evidence.title + " · " + evidence.url).slice(0, 1000),
        line: (proposal.excerpt ?? proposal.raw_value ?? "").slice(0, 1000),
        position: evidence?.official
          ? "Document officiel"
          : "Source secondaire",
        date: now,
        method: "assisted",
        previous,
        value,
        confidence: proposal.uncertainty === "low" ? 2 : 1,
        action,
        createdProperty,
        reason: matchConfirmed
          ? t(
              "Correspondance de l’article vérifiée manuellement",
              "Item match manually verified",
            )
          : "",
      };
      applyRemoteValue(parent, proposal, value, decision, old);
      return;
    }
    const decision: Decision = {
      id: proposal.id,
      property: proposal.target_id,
      role: proposal.role_id ?? undefined,
      name: target?.name ?? parent.name,
      source: (
        evidence?.title +
        (evidence ? " · " + evidence.url : "Source officielle non concordante")
      ).slice(0, 1000),
      line: (
        proposal.excerpt ??
        proposal.ambiguity ??
        proposal.contradiction ??
        proposal.status
      ).slice(0, 1000),
      position: evidence?.official ? "Document officiel" : "Source secondaire",
      date: now,
      method: "assisted",
      previous,
      value,
      confidence: proposal.uncertainty === "low" ? 2 : 1,
      action,
      reason: "",
    };
    update({ ...work, decisions: [...work.decisions, decision] });
  }
  function applyRemoteValue(
    parent: import("../desktop/dictionary").Definition,
    proposal: ExtractionProperty & { id: string },
    value: string,
    decision: Decision,
    old?: Answer,
  ) {
    if (parent.id === fieldIds.impedance) {
      const definition = dir.dictionary.find(
        (item) => item.id === fieldIds.impedance,
      );
      const unitText = (proposal.unit_text ?? "").trim().toLowerCase();
      const unit = dir.units.find(
        (item) =>
          item.quantity === definition?.quantity &&
          [item.code, item.symbol, item.name, item.en].some(
            (candidate) => candidate.trim().toLowerCase() === unitText,
          ),
      );
      if (!definition || !unit || !numeric(definition)) return;
      try {
        const normalized = String(
          referenceNumber(value, scale(dir, definition, unit.id)),
        );
        change({
          value: normalized,
          input: { text: value, unitId: unit.id },
          meta: pendingMeta(impedance.meta, decision),
        });
        update({ ...work, decisions: [...work.decisions, decision] });
      } catch {
        status(
          t(
            "Valeur non normalisable pour cette propriété. Corrigez-la ou refusez-la.",
            "Value cannot be normalized for this property. Correct or reject it.",
          ),
        );
      }
      return;
    }
    const row = old ? structuredClone(old) : makeRow(parent, dir);
    const cell = proposal.role_id
      ? row.cells.find((item) => item.role === proposal.role_id)
      : row.cells[0];
    const definition = dir.dictionary.find(
      (item) => item.id === cell?.property,
    );
    if (!cell || !definition) return;
    try {
      if (numeric(definition)) {
        if (
          definition.form !== "single" ||
          !/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(value)
        )
          throw Error("Unsupported measure shape");
        const unitText = (proposal.unit_text ?? "").trim().toLowerCase();
        const unit = dir.units.find(
          (item) =>
            item.quantity === definition.quantity &&
            [item.code, item.symbol, item.name, item.en].some(
              (candidate) => candidate.trim().toLowerCase() === unitText,
            ),
        );
        if (definition.quantity && !unit) throw Error("Unknown unit");
        cell.text = value;
        cell.unit = unit?.id;
        interval(dir, definition, cell);
      } else if (definition.kind === "boolean") {
        const normalized = value.trim().toLowerCase();
        if (["true", "yes", "oui"].includes(normalized)) cell.text = "true";
        else if (["false", "no", "non"].includes(normalized))
          cell.text = "false";
        else throw Error("Unknown boolean");
      } else if (definition.kind === "choice") {
        const normalized = value.trim().normalize("NFC").toLowerCase();
        const option = dir.dictionary.find(
          (item) =>
            item.category === "option" &&
            item.list === definition.list &&
            [
              item.name,
              item.en,
              item.code,
              ...item.aliases.split(","),
              ...item.aliasesEn.split(","),
            ].some(
              (candidate) =>
                candidate.trim().normalize("NFC").toLowerCase() === normalized,
            ),
        );
        if (!option) throw Error("Unknown choice");
        cell.text = option.id;
      } else if (definition.kind === "text") {
        if (!value.trim()) throw Error("Empty text");
        cell.text = value.trim();
      } else throw Error("Unsupported compound value");
    } catch {
      status(
        t(
          "Valeur non normalisable pour cette propriété. Corrigez-la ou refusez-la.",
          "Value cannot be normalized for this property. Correct or reject it.",
        ),
      );
      return;
    }
    cell.meta = pendingMeta(cell.meta, decision);
    const next = answers.filter((item) => item.id !== row.id);
    next.push(row);
    save(next);
    update({ ...work, decisions: [...work.decisions, decision] });
  }
  function acceptSelectedRemote() {
    if (!remote || !canApplyRemote) return;
    const selected = remote.proposals.filter(
      (proposal) =>
        selectedProposals.includes(proposal.id) &&
        !work.decisions.some((decision) => decision.id === proposal.id),
    );
    const correctionMissing = selected.some(
      (proposal) =>
        corrections[proposal.id]?.trim() &&
        !correctionReasons[proposal.id]?.trim(),
    );
    if (correctionMissing) {
      status(
        t(
          "Saisissez un motif pour chaque correction sélectionnée.",
          "Enter a reason for each selected correction.",
        ),
      );
      return;
    }
    const hasVerified = selected.some((proposal) => {
      const parent = proposal.role_id
        ? dir.dictionary.find(
            (item) =>
              item.kind === "compound" &&
              item.policy.roles.some(
                (role) =>
                  role.id === proposal.role_id &&
                  role.property === proposal.target_id,
              ),
          )
        : dir.dictionary.find((item) => item.id === proposal.target_id);
      const row = answers.find((item) => item.property === parent?.id);
      if (parent?.id === fieldIds.impedance)
        return impedance.meta?.verification === "verified";
      return row?.cells.some((cell) => cell.meta?.verification === "verified");
    });
    if (
      hasVerified &&
      !confirm(
        t(
          "Une ou plusieurs valeurs sont vérifiées. Confirmer leur remplacement dans le brouillon ?",
          "One or more values are verified. Confirm replacing them in the draft?",
        ),
      )
    )
      return;
    const nextAnswers = structuredClone(answers);
    let nextImpedance: Entry | undefined;
    const nextDecisions = [...work.decisions];
    let applied = 0;
    for (const proposal of selected) {
      if (proposal.status !== "found") continue;
      const evidence = remote.sources.find((source) =>
        proposal.source_refs.includes(source.id),
      );
      if (!evidence) continue;
      const target = dir.dictionary.find(
        (item) =>
          item.id === proposal.target_id && item.category === "property",
      );
      const parent = proposal.role_id
        ? dir.dictionary.find(
            (item) =>
              item.kind === "compound" &&
              item.policy.roles.some(
                (role) =>
                  role.id === proposal.role_id &&
                  role.property === proposal.target_id,
              ),
          )
        : target;
      if (!parent || !target) continue;
      const existing = nextAnswers.find((item) => item.property === parent.id);
      const old = parent.multiple ? undefined : existing;
      const oldCell = proposal.role_id
        ? old?.cells.find(
            (cell) =>
              cell.role === proposal.role_id &&
              cell.property === proposal.target_id,
          )
        : old?.cells[0];
      const isImpedance = parent.id === fieldIds.impedance;
      const currentMeta = isImpedance ? impedance.meta : oldCell?.meta;
      if (currentMeta?.locked) continue;
      const value = (
        corrections[proposal.id] ??
        proposal.normalized_candidate ??
        proposal.raw_value ??
        ""
      )
        .trim()
        .slice(0, 1000);
      if (!value) continue;
      const decision: Decision = {
        id: proposal.id,
        property: proposal.target_id,
        role: proposal.role_id ?? undefined,
        name: target.name,
        source: (evidence.title + " · " + evidence.url).slice(0, 1000),
        line: (proposal.excerpt ?? proposal.raw_value ?? "").slice(0, 1000),
        position: evidence?.official
          ? "Document officiel"
          : "Source secondaire",
        date: new Date().toISOString(),
        method: "assisted",
        previous: isImpedance
          ? impedance.input
            ? `${impedance.input.text} ${dir.units.find((unit) => unit.id === impedance.input?.unitId)?.symbol ?? ""}`.trim()
            : impedance.value
          : oldCell
            ? renderCell(dir, oldCell, en).slice(0, 1000)
            : "",
        value,
        confidence: proposal.uncertainty === "low" ? 2 : 1,
        action: corrections[proposal.id]?.trim() ? "correct" : "accept",
        reason: [
          corrections[proposal.id]?.trim()
            ? correctionReasons[proposal.id].trim().slice(0, 400)
            : "",
          matchConfirmed
            ? t(
                "Correspondance de l’article vérifiée manuellement",
                "Item match manually verified",
              )
            : "",
        ]
          .filter(Boolean)
          .join(" · "),
      };
      if (isImpedance) {
        const definition = dir.dictionary.find(
          (item) => item.id === fieldIds.impedance,
        );
        const unitText = (proposal.unit_text ?? "").trim().toLowerCase();
        const unit = dir.units.find(
          (item) =>
            item.quantity === definition?.quantity &&
            [item.code, item.symbol, item.name, item.en].some(
              (candidate) => candidate.trim().toLowerCase() === unitText,
            ),
        );
        if (!definition || !unit || !numeric(definition)) continue;
        try {
          const normalized = String(
            referenceNumber(value, scale(dir, definition, unit.id)),
          );
          nextImpedance = {
            value: normalized,
            input: { text: value, unitId: unit.id },
            meta: pendingMeta(impedance.meta, decision),
          };
        } catch {
          continue;
        }
        nextDecisions.push(decision);
        applied++;
        continue;
      }
      const row = old ?? makeRow(parent, dir);
      const cell = proposal.role_id
        ? row.cells.find((item) => item.role === proposal.role_id)
        : row.cells[0];
      const definition = dir.dictionary.find(
        (item) => item.id === cell?.property,
      );
      if (!cell || !definition) continue;
      try {
        if (numeric(definition)) {
          if (
            definition.form !== "single" ||
            !/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(value)
          )
            continue;
          const unitText = (proposal.unit_text ?? "").trim().toLowerCase();
          const unit = dir.units.find(
            (item) =>
              item.quantity === definition.quantity &&
              [item.code, item.symbol, item.name, item.en].some(
                (candidate) => candidate.trim().toLowerCase() === unitText,
              ),
          );
          if (definition.quantity && !unit) continue;
          cell.text = value;
          cell.unit = unit?.id;
          interval(dir, definition, cell);
        } else if (definition.kind === "boolean") {
          const normalized = value.toLowerCase();
          if (["true", "yes", "oui"].includes(normalized)) cell.text = "true";
          else if (["false", "no", "non"].includes(normalized))
            cell.text = "false";
          else continue;
        } else if (definition.kind === "choice") {
          const normalized = value.normalize("NFC").toLowerCase();
          const option = dir.dictionary.find(
            (item) =>
              item.category === "option" &&
              item.list === definition.list &&
              [
                item.name,
                item.en,
                item.code,
                ...item.aliases.split(","),
                ...item.aliasesEn.split(","),
              ].some(
                (candidate) =>
                  candidate.trim().normalize("NFC").toLowerCase() ===
                  normalized,
              ),
          );
          if (!option) continue;
          cell.text = option.id;
        } else if (definition.kind === "text") cell.text = value;
        else continue;
      } catch {
        continue;
      }
      cell.meta = pendingMeta(cell.meta, decision);
      const index = nextAnswers.findIndex((item) => item.id === row.id);
      if (index >= 0) nextAnswers[index] = row;
      else nextAnswers.push(row);
      nextDecisions.push(decision);
      applied++;
    }
    if (applied) {
      if (
        nextAnswers.some((row, index) => row !== answers[index]) ||
        nextAnswers.length !== answers.length
      )
        save(nextAnswers);
      if (nextImpedance) change(nextImpedance);
      update({ ...work, decisions: nextDecisions });
      setSelectedProposals([]);
      status(
        t(
          `${applied} proposition(s) ajoutée(s) au brouillon.`,
          `${applied} proposal(s) added to the draft.`,
        ),
      );
    }
  }
  async function createDiscoveredProperty(candidate: {
    id: string;
    label: string;
  }) {
    const name = (discoveryNames[candidate.id] ?? candidate.label).trim();
    if (!name || !remote) return;
    try {
      const property = emptyDefinition("property");
      property.id = crypto.randomUUID();
      property.name = name.normalize("NFC");
      property.en = property.name;
      property.code = "enrichment_" + property.id.slice(0, 8);
      addProperty(property);
      setDiscoveryMatches({ ...discoveryMatches, [candidate.id]: property.id });
      setCreatedDiscoveryTargets({
        ...createdDiscoveryTargets,
        [candidate.id]: property.id,
      });
      status(
        t(
          "Propriété texte ajoutée au brouillon de la fiche.",
          "Text property added to the article draft.",
        ),
      );
    } catch {
      status(
        t(
          "La propriété n’a pas pu être créée. Vérifiez son nom et la révision du catalogue.",
          "The property could not be created. Check its name and the catalog revision.",
        ),
      );
    }
  }
  function discoveredProposal(
    candidate: StoredPreviewResult["discoveredProperties"][number],
  ) {
    const targetId = discoveryMatches[candidate.id];
    if (!targetId) return undefined;
    const isCreated = createdDiscoveryTargets[candidate.id] === targetId;
    const rawHasUnit =
      !!candidate.unit_text &&
      candidate.raw_value
        .toLocaleLowerCase()
        .includes(candidate.unit_text.trim().toLocaleLowerCase());
    return {
      id: candidate.id,
      target_id: targetId,
      role_id: null,
      status: "found" as const,
      raw_value: candidate.raw_value,
      unit_text: isCreated ? null : candidate.unit_text,
      normalized_candidate: isCreated
        ? [candidate.raw_value, rawHasUnit ? null : candidate.unit_text]
            .filter(Boolean)
            .join(" ")
        : candidate.raw_value,
      source_refs: candidate.source_refs,
      excerpt: candidate.excerpt,
      uncertainty: candidate.uncertainty,
      ambiguity: null,
      contradiction: null,
      createdProperty: isCreated,
    };
  }
  function decideUnmapped(
    candidate: StoredPreviewResult["discoveredProperties"][number],
    action: Decision["action"],
  ) {
    if (work.decisions.some((decision) => decision.id === candidate.id)) return;
    const evidence = remote?.sources.find((item) =>
      candidate.source_refs.includes(item.id),
    );
    if (!evidence) return;
    update({
      ...work,
      decisions: [
        ...work.decisions,
        {
          id: candidate.id,
          property: "",
          name: candidate.label,
          source: evidenceLabel(evidence).slice(0, 1000),
          line: candidate.excerpt.slice(0, 1000),
          position: evidenceKind(evidence, en),
          date: new Date().toISOString(),
          method: "assisted",
          previous: "",
          value: candidate.raw_value,
          confidence: candidate.uncertainty === "low" ? 2 : 1,
          action,
          discovery: true,
          reason: "",
        },
      ],
    });
  }
  function decidePhysical(
    candidate: StoredPreviewResult["discoveredProperties"][number],
    action: Decision["action"],
  ) {
    const measurement = candidate.physical;
    if (
      !measurement ||
      work.decisions.some((decision) => decision.id === candidate.id)
    )
      return;
    if (action === "reject" || action === "defer") {
      decideUnmapped(candidate, action);
      return;
    }
    if (!canApplyRemote || measurement.field === "unresolved") return;
    let values = measurement.values;
    if (action === "correct") {
      if (
        !corrections[candidate.id]?.trim() ||
        !correctionReasons[candidate.id]?.trim()
      )
        return;
      const parsed = corrections[candidate.id]
        .split(/[x×;]+/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => Number(part.replace(",", ".")));
      if (
        parsed.length !== values.length ||
        parsed.some((value) => !Number.isFinite(value) || value <= 0)
      ) {
        status(
          t(
            "Saisissez des mesures positives dans l’unité indiquée.",
            "Enter positive measurements in the displayed unit.",
          ),
        );
        return;
      }
      values = parsed;
    } else if (measurement.issue) return;
    const evidence = remote?.sources.find((item) =>
      candidate.source_refs.includes(item.id),
    );
    if (!evidence) return;
    applyPhysical(measurement.field, values);
    update({
      ...work,
      decisions: [
        ...work.decisions,
        {
          id: candidate.id,
          property: "",
          physicalField: measurement.field,
          name: candidate.label,
          source: evidenceLabel(evidence).slice(0, 1000),
          line: candidate.excerpt.slice(0, 1000),
          position: evidenceKind(evidence, en),
          date: new Date().toISOString(),
          method: "assisted",
          previous: "",
          value: values.join(" × ") + " " + measurement.unit,
          confidence:
            candidate.uncertainty === "low" && !measurement.issue ? 2 : 1,
          action,
          discovery: true,
          reason:
            action === "correct" ? correctionReasons[candidate.id].trim() : "",
        },
      ],
    });
  }
  return (
    <details
      className={
        "proof assist" + (workspaceOpen ? " enrichment-workspace" : "")
      }
      open={workspaceOpen}
      role={workspaceOpen ? "dialog" : undefined}
      aria-modal={workspaceOpen ? true : undefined}
      aria-labelledby={workspaceOpen ? "enrichment-workspace-title" : undefined}
      onToggle={(event) => {
        if (!event.currentTarget.open) setWorkspaceOpen(false);
      }}
    >
      <summary id={workspaceOpen ? "enrichment-workspace-title" : undefined}>
        {workspaceOpen
          ? `${t("Enrichissement", "Enrichment")} · ${[identity.brand, identity.model].filter(Boolean).join(" ") || identity.sku} — Gear42`
          : t("Proposer depuis un extrait", "Suggest from excerpt")}
        {!workspaceOpen && prior.length
          ? " · " + prior.length + " " + t("à revoir", "to revisit")
          : ""}
      </summary>
      {workspaceOpen && (
        <button
          className="enrichment-workspace-close"
          aria-label={t("Fermer l’enrichissement", "Close enrichment")}
          onClick={() => setWorkspaceOpen(false)}
        >
          {t("Fermer", "Close")}
        </button>
      )}
      <p>
        {[identity.brand, identity.model, identity.sku]
          .filter(Boolean)
          .join(" · ")}{" "}
        —{" "}
        {t(
          "Vérifiez le modèle et le mode de fonctionnement avant de choisir une valeur.",
          "Check model and operating mode before choosing a value.",
        )}
      </p>
      <p>
        {t("À compléter", "Missing")} ·{" "}
        {rows
          .filter(
            (r) =>
              r.state === "active" &&
              !r.count &&
              ["required", "expected"].includes(r.values.requirement),
          )
          .map((r) => (en && r.property.en) || r.property.name)
          .join(", ") || "—"}
      </p>
      <section className="document-enrichment">
        <h3>
          {t("Recherche documentaire officielle", "Official document search")}
        </h3>
        <p>
          {t(
            "Étape 1 · Recherche. Les sources ne sont envoyées au modèle qu’après votre sélection. Les propositions restent dans le brouillon jusqu’à l’enregistrement de la fiche.",
            "Step 1 · Search. Sources are sent to the model only after you select them. Proposals remain in the draft until you save the article.",
          )}
        </p>
        <div>
          {rows
            .filter(
              (row) =>
                row.state === "active" && row.property.id !== fieldIds.net_kg,
            )
            .map((row) => (
              <label key={row.property.id}>
                <input
                  type="checkbox"
                  checked={targets.includes(row.property.id)}
                  disabled={busy}
                  onChange={(event) =>
                    chooseTargets(
                      event.target.checked
                        ? [...targets, row.property.id]
                        : targets.filter((id) => id !== row.property.id),
                    )
                  }
                />
                <span>
                  {(en && row.property.en) || row.property.name}
                  {row.count
                    ? " · " + t("valeur présente", "value present")
                    : ""}
                </span>
              </label>
            ))}
        </div>
        {busy ? (
          <button
            onClick={() => requestId && window.gear.cancelEnrichment(requestId)}
          >
            {t("Annuler l’opération", "Cancel operation")}
          </button>
        ) : (
          <button
            disabled={!searchReady}
            onClick={() => enrich(false, "official")}
          >
            {t("Rechercher sur le domaine officiel", "Search official domain")}
          </button>
        )}
        {(sourceSearch || localSources.length > 0) && (
          <div
            className="enrichment-source-stage"
            aria-label={t("Sources trouvées", "Found sources")}
          >
            <h4>
              {t("Étape 2 · Sélection des sources", "Step 2 · Select sources")}
            </h4>
            {!availableWebSources.length && !localSources.length && (
              <p>{t("Aucune source exploitable.", "No usable sources.")}</p>
            )}
            {availableWebSources.map((candidate) => (
              <article
                className="enrichment-source web-source-card"
                key={candidate.id}
              >
                <label>
                  <input
                    type="checkbox"
                    checked={selectedSourceIds.includes(candidate.id)}
                    disabled={
                      busy ||
                      (!selectedSourceIds.includes(candidate.id) &&
                        selectedSourceIds.length +
                          selectedLocalSourceIds.length >=
                          5)
                    }
                    onChange={(event) =>
                      setSelectedSourceIds((current) =>
                        event.target.checked
                          ? [...current, candidate.id]
                          : current.filter((id) => id !== candidate.id),
                      )
                    }
                  />
                  <span>
                    <strong>{candidate.title || candidate.url}</strong>
                    <small>
                      {candidate.official
                        ? t("Source Web officielle", "Official web source")
                        : t(
                            "Source Web secondaire",
                            "Secondary web source",
                          )}{" "}
                      · {new URL(candidate.url).hostname}
                    </small>
                    <small className="enrichment-source-url">
                      {candidate.url}
                      {candidate.publishedAt
                        ? ` · ${candidate.publishedAt}`
                        : ""}
                    </small>
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    window.gear.openEnrichmentSource(candidate.url)
                  }
                >
                  {t("Consulter", "Open source")}
                </button>
                <p>
                  {candidate.text.slice(0, 700)}
                  {candidate.text.length > 700 ? "…" : ""}
                </p>
              </article>
            ))}
            {localSources.map((candidate) => (
              <article
                className="enrichment-source local-source-card"
                key={candidate.id}
              >
                <label>
                  <input
                    type="checkbox"
                    checked={selectedLocalSourceIds.includes(candidate.id)}
                    disabled={
                      busy ||
                      (!selectedLocalSourceIds.includes(candidate.id) &&
                        selectedSourceIds.length +
                          selectedLocalSourceIds.length >=
                          5)
                    }
                    onChange={(event) =>
                      setSelectedLocalSourceIds((current) =>
                        event.target.checked
                          ? [...current, candidate.id]
                          : current.filter(
                              (sourceId) => sourceId !== candidate.id,
                            ),
                      )
                    }
                  />
                  <span>
                    <strong>{candidate.title}</strong>
                    <small>
                      {candidate.origin === "file"
                        ? t("Fichier local", "Local file")
                        : t("Extrait manuel", "Manual excerpt")}
                      {` · ${candidate.location} · ${candidate.method.toUpperCase()} · ${new Date(candidate.consultedAt).toLocaleString(en ? "en" : "fr")}`}
                    </small>
                    <small>
                      {t(
                        "Origine non vérifiée comme constructeur",
                        "Origin not verified as manufacturer documentation",
                      )}
                      {candidate.truncated
                        ? ` · ${t("Extrait tronqué à 8 000 caractères", "Excerpt truncated to 8,000 characters")}`
                        : ""}
                    </small>
                  </span>
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => removeDocumentSource(candidate.id)}
                >
                  {t("Retirer", "Remove")}
                </button>
                <p>
                  {candidate.text.slice(0, 700)}
                  {candidate.text.length > 700 ? "…" : ""}
                </p>
                <details>
                  <summary>
                    {t(
                      "Examiner et ajuster l’extrait transmis",
                      "Review and adjust the excerpt to send",
                    )}
                  </summary>
                  <textarea
                    aria-label={t(
                      "Texte sélectionné · " + candidate.title,
                      "Selected text · " + candidate.title,
                    )}
                    rows={6}
                    value={candidate.text}
                    disabled={busy}
                    onChange={(event) => {
                      const raw = event.currentTarget.value;
                      const text = raw.slice(0, 8000);
                      setLocalSources((current) =>
                        current.map((source) =>
                          source.id === candidate.id
                            ? {
                                ...source,
                                text,
                                truncated:
                                  source.truncated || raw.length > 8000,
                              }
                            : source,
                        ),
                      );
                      setRemote(undefined);
                    }}
                  />
                </details>
              </article>
            ))}
            <div className="enrichment-source-actions">
              <button
                disabled={
                  busy ||
                  !sourceSearch ||
                  sourceSearch.scope === "expanded" ||
                  !searchReady
                }
                onClick={() => enrich(false, "expanded")}
              >
                {t("Élargir la recherche", "Broaden search")}
              </button>
              <button
                disabled={
                  busy ||
                  !openaiReady ||
                  selectedSourceIds.length + selectedLocalSourceIds.length === 0
                }
                onClick={() => analyzeSources()}
              >
                {t("Analyser les sources retenues", "Analyze selected sources")}
              </button>
            </div>
            <p>
              {t(
                `${selectedSourceIds.length + selectedLocalSourceIds.length} source(s) sélectionnée(s) · ${[...availableWebSources.filter((source) => selectedSourceIds.includes(source.id)).map((source) => source.text.length), ...localSources.filter((source) => selectedLocalSourceIds.includes(source.id)).map((source) => source.text.length)].reduce((total, length) => total + length, 0).toLocaleString("fr")} caractères de texte · maximum 5 sources et 20 000 caractères.`,
                `${selectedSourceIds.length + selectedLocalSourceIds.length} source(s) selected · ${[...availableWebSources.filter((source) => selectedSourceIds.includes(source.id)).map((source) => source.text.length), ...localSources.filter((source) => selectedLocalSourceIds.includes(source.id)).map((source) => source.text.length)].reduce((total, length) => total + length, 0).toLocaleString("en")} text characters · maximum 5 sources and 20,000 characters.`,
              )}
            </p>
            {sourceSearch && (
              <p>
                {sourceSearch.scope === "official"
                  ? t(
                      "Résultats recherchés sur le domaine officiel.",
                      "Results searched on the official domain.",
                    )
                  : t(
                      "Résultats élargis; vérifiez leur origine avant analyse.",
                      "Broadened results; verify their origin before analysis.",
                    )}
              </p>
            )}
          </div>
        )}
        {remote && (
          <div>
            <button disabled={busy} onClick={() => enrich(true)}>
              {t("Rechercher à nouveau", "Search again")}
            </button>
            <p>
              {t("Correspondance article", "Article match")}:{" "}
              {remote.itemMatch.status} · {remote.model}
            </p>
            <p>
              {remote.cacheHit
                ? t(
                    "Cache Gear42 réutilisé · 0 appel fournisseur",
                    "Gear42 cache reused · 0 provider calls",
                  )
                : t("Appels", "Requests") +
                  ` · LangSearch ${remote.usage.requests.langsearch} · OpenAI ${remote.usage.requests.openai}`}
              {` · ${t("Recherche", "Search")} ${remote.usage.searchDurationMs} ms · ${t("Extraction", "Extraction")} ${remote.usage.extractionDurationMs} ms · ${t("Total", "Total")} ${remote.usage.totalDurationMs} ms`}
            </p>
            <p>
              {t("Propositions", "Proposals")}:{" "}
              {remote.proposals.length + remote.discoveredProperties.length}
              {` · ${t("décisions pertinentes", "relevant decisions")}: ${work.decisions.filter((decision) => decision.action === "accept" || decision.action === "correct").length}`}
              {` · ${t("refusées", "rejected")}: ${work.decisions.filter((decision) => decision.action === "reject").length}`}
              {` · ${t("différées", "deferred")}: ${work.decisions.filter((decision) => decision.action === "defer").length}`}
            </p>
            <p>
              {t("Modèle effectif", "Effective model")}:{" "}
              {remote.usage.effectiveModel ??
                t("non communiqué", "not reported")}
              {` · OpenAI ${t("tokens entrants", "input tokens")}: ${remote.usage.openaiInput ?? "—"}; ${t("mis en cache", "cached")}: ${remote.usage.openaiCachedInput ?? "—"}; ${t("sortants", "output")}: ${remote.usage.openaiOutput ?? "—"}; ${t("raisonnement", "reasoning")}: ${remote.usage.openaiReasoning ?? "—"}`}
            </p>
            <p>
              {remote.usage.costEstimateUsd === null
                ? t(
                    "Coût estimé : indisponible. Le montant facturé se vérifie dans le tableau de bord fournisseur.",
                    "Estimated cost: unavailable. The billed amount must be checked in the provider dashboard.",
                  )
                : t("Coût estimé", "Estimated cost") +
                  `: $${remote.usage.costEstimateUsd.toFixed(6)} · ${t("estimation seulement; montant facturé à vérifier chez le fournisseur", "estimate only; verify billed amount with provider")}`}
            </p>
            <dl>
              <dt>{t("Article demandé", "Requested item")}</dt>
              <dd>
                {[identity.brand, identity.model, identity.sku]
                  .filter(Boolean)
                  .join(" · ") || "—"}
              </dd>
              <dt>
                {t("Modèle relevé dans la source", "Model found in source")}
              </dt>
              <dd>{remote.itemMatch.model_text || "—"}</dd>
              <dt>
                {t(
                  "Référence relevée dans la source",
                  "Reference found in source",
                )}
              </dt>
              <dd>{remote.itemMatch.sku_text || "—"}</dd>
            </dl>
            {remote.itemMatch.notes && <p>{remote.itemMatch.notes}</p>}
            {remote.itemMatch.status === "ambiguous" && (
              <label>
                <input
                  type="checkbox"
                  checked={matchConfirmed}
                  onChange={(event) => setMatchConfirmed(event.target.checked)}
                />
                {t(
                  "J’ai vérifié que cette source officielle concerne bien l’article, même si aucun SKU distinct n’y est indiqué.",
                  "I verified that this official source covers this exact item, even though it does not state a separate SKU.",
                )}
              </label>
            )}
            {remote.itemMatch.status === "mismatch" && (
              <p role="alert">
                {t(
                  "La source indique un autre modèle ou une autre référence. Les propositions ne peuvent pas être appliquées.",
                  "The source identifies a different model or reference. These proposals cannot be applied.",
                )}
              </p>
            )}
            {remote.proposals.map((proposal) => {
              const target = dir.dictionary.find(
                (item) => item.id === proposal.target_id,
              );
              const parent =
                (proposal.role_id
                  ? dir.dictionary.find(
                      (item) =>
                        item.kind === "compound" &&
                        item.policy.roles.some(
                          (role) =>
                            role.id === proposal.role_id &&
                            role.property === proposal.target_id,
                        ),
                    )
                  : undefined) ??
                dir.dictionary.find((item) => item.id === proposal.target_id);
              const currentRow = answers.find(
                (item) => item.property === parent?.id,
              );
              const currentCell = proposal.role_id
                ? currentRow?.cells.find(
                    (cell) => cell.role === proposal.role_id,
                  )
                : currentRow?.cells[0];
              const currentValue =
                parent?.id === fieldIds.impedance
                  ? impedance.input
                    ? `${impedance.input.text} ${dir.units.find((unit) => unit.id === impedance.input?.unitId)?.symbol ?? ""}`.trim()
                    : impedance.value || "—"
                  : currentCell
                    ? renderCell(dir, currentCell, en)
                    : "—";
              const propertyStatus = {
                found: t("trouvée", "found"),
                absent: t("absente", "absent"),
                ambiguous: t("ambiguë", "ambiguous"),
                contradictory: t("contradictoire", "contradictory"),
                not_applicable: t("non applicable", "not applicable"),
              }[proposal.status];
              const uncertainty = {
                low: t("faible", "low"),
                medium: t("moyenne", "medium"),
                high: t("élevée", "high"),
              }[proposal.uncertainty];
              const evidence = remote.sources.find((item) =>
                proposal.source_refs.includes(item.id),
              );
              const blocked =
                !canApplyRemote ||
                proposal.status !== "found" ||
                !evidence ||
                (!parent?.multiple &&
                  !!(parent?.id === fieldIds.impedance
                    ? impedance.meta?.locked
                    : currentCell?.meta?.locked));
              return (
                <article key={proposal.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={selectedProposals.includes(proposal.id)}
                      disabled={
                        busy ||
                        blocked ||
                        work.decisions.some(
                          (decision) => decision.id === proposal.id,
                        )
                      }
                      onChange={(event) =>
                        setSelectedProposals(
                          event.target.checked
                            ? [...selectedProposals, proposal.id]
                            : selectedProposals.filter(
                                (id) => id !== proposal.id,
                              ),
                        )
                      }
                    />
                    {t(
                      "Inclure dans la validation groupée",
                      "Include in selected acceptance",
                    )}
                  </label>
                  <h4>
                    {(en && target?.en) || target?.name || proposal.target_id}
                  </h4>
                  <p>
                    {t("Valeur actuelle", "Current value")}: {currentValue}
                  </p>
                  <p>
                    {t("Valeur proposée", "Proposed value")}:{" "}
                    {proposal.normalized_candidate ?? proposal.raw_value ?? "—"}{" "}
                    {proposal.unit_text}
                  </p>
                  <p>
                    {t("État", "Status")}: {propertyStatus} ·{" "}
                    {t("incertitude", "uncertainty")}: {uncertainty}
                  </p>
                  {proposal.ambiguity && (
                    <p role="status">
                      {t("Ambiguïté", "Ambiguity")}: {proposal.ambiguity}
                    </p>
                  )}
                  {proposal.contradiction && (
                    <p role="alert">
                      {t("Contradiction", "Contradiction")}:{" "}
                      {proposal.contradiction}
                    </p>
                  )}
                  {evidence && (
                    <p>
                      {evidence.url ? (
                        <button
                          onClick={() =>
                            window.gear.openEnrichmentSource(evidence.url)
                          }
                        >
                          {evidence.title || evidence.url}
                        </button>
                      ) : (
                        <strong>{evidence.title}</strong>
                      )}
                      {` · ${evidenceKind(evidence, en)}${evidence.location ? ` · ${evidence.location}` : ""}`}
                      {evidence.consultedAt && (
                        <small>
                          {" · "}
                          {t("consulté le", "consulted on")}{" "}
                          {new Date(evidence.consultedAt).toLocaleString(
                            en ? "en-GB" : "fr-FR",
                          )}
                        </small>
                      )}
                    </p>
                  )}
                  <blockquote>
                    {proposal.excerpt ??
                      proposal.ambiguity ??
                      proposal.contradiction ??
                      t("Aucun extrait justificatif", "No supporting excerpt")}
                  </blockquote>
                  {proposal.status === "found" && canApplyRemote && (
                    <>
                      <label>
                        {t("Corriger la valeur", "Correct value")}
                        <input
                          value={
                            corrections[proposal.id] ??
                            proposal.normalized_candidate ??
                            proposal.raw_value ??
                            ""
                          }
                          onChange={(event) =>
                            setCorrections({
                              ...corrections,
                              [proposal.id]: event.target.value,
                            })
                          }
                        />
                      </label>
                      <label>
                        {t("Motif de la correction", "Correction reason")}
                        <input
                          value={correctionReasons[proposal.id] ?? ""}
                          maxLength={400}
                          onChange={(event) =>
                            setCorrectionReasons({
                              ...correctionReasons,
                              [proposal.id]: event.target.value,
                            })
                          }
                        />
                      </label>
                    </>
                  )}
                  <button
                    disabled={
                      busy ||
                      blocked ||
                      work.decisions.some(
                        (decision) => decision.id === proposal.id,
                      )
                    }
                    onClick={() => decideRemote(proposal, "accept")}
                  >
                    {t("Accepter dans le brouillon", "Accept into draft")}
                  </button>
                  <button
                    disabled={
                      busy ||
                      blocked ||
                      !corrections[proposal.id]?.trim() ||
                      !correctionReasons[proposal.id]?.trim() ||
                      work.decisions.some(
                        (decision) => decision.id === proposal.id,
                      )
                    }
                    onClick={() => decideRemote(proposal, "correct")}
                  >
                    {t("Corriger et accepter", "Correct and accept")}
                  </button>
                  <button
                    disabled={
                      busy ||
                      work.decisions.some(
                        (decision) => decision.id === proposal.id,
                      )
                    }
                    onClick={() => decideRemote(proposal, "reject")}
                  >
                    {t("Refuser", "Reject")}
                  </button>
                  <button
                    disabled={
                      busy ||
                      work.decisions.some(
                        (decision) => decision.id === proposal.id,
                      )
                    }
                    onClick={() => decideRemote(proposal, "defer")}
                  >
                    {t("Différer", "Defer")}
                  </button>
                </article>
              );
            })}
            {remote.discoveredProperties.map((candidate) => {
              const selected = discoveryMatches[candidate.id] ?? "";
              const proposal = discoveredProposal(candidate);
              const target = dir.dictionary.find(
                (item) => item.id === selected && item.category === "property",
              );
              const currentRow = answers.find(
                (row) => row.property === selected,
              );
              const currentValue =
                selected === fieldIds.impedance
                  ? impedance.input
                    ? `${impedance.input.text} ${dir.units.find((unit) => unit.id === impedance.input?.unitId)?.symbol ?? ""}`.trim()
                    : impedance.value || "—"
                  : currentRow?.cells[0]
                    ? renderCell(dir, currentRow.cells[0], en)
                    : "—";
              const candidateValue = [
                candidate.raw_value,
                candidate.raw_value
                  .toLocaleLowerCase()
                  .includes(
                    (candidate.unit_text ?? "").trim().toLocaleLowerCase(),
                  )
                  ? null
                  : candidate.unit_text,
              ]
                .filter(Boolean)
                .join(" ");
              const identical =
                currentValue !== "—" &&
                currentValue.trim().toLocaleLowerCase() ===
                  candidateValue.trim().toLocaleLowerCase();
              const evidence = remote.sources.find((item) =>
                candidate.source_refs.includes(item.id),
              );
              const done = work.decisions.some(
                (decision) => decision.id === candidate.id,
              );
              if (candidate.physical) {
                const measure = candidate.physical;
                const fieldName = {
                  width_mm: t("Largeur (L)", "Width (W)"),
                  height_mm: t("Hauteur (H)", "Height (H)"),
                  depth_mm: t("Profondeur (P)", "Depth (D)"),
                  net_weight_kg: t("Poids net", "Net weight"),
                  dimensions_mm: t(
                    "Dimensions L × H × P",
                    "Dimensions W × H × D",
                  ),
                  dimensions_use_mm: t(
                    "Dimensions en utilisation",
                    "Dimensions in use",
                  ),
                  unresolved: t(
                    "Dimensions à vérifier",
                    "Dimensions need review",
                  ),
                }[measure.field];
                const previous =
                  measure.field === "net_weight_kg"
                    ? physical.netWeightKg || "—"
                    : measure.field === "dimensions_mm" ||
                        measure.field === "dimensions_use_mm"
                      ? (measure.field === "dimensions_use_mm" && !physical.same
                          ? physical.useDimensions
                          : physical.dimensions
                        ).join(" × ")
                      : measure.field === "width_mm"
                        ? physical.dimensions[0] || "—"
                        : measure.field === "height_mm"
                          ? physical.dimensions[1] || "—"
                          : measure.field === "depth_mm"
                            ? physical.dimensions[2] || "—"
                            : "—";
                return (
                  <article key={candidate.id} className="physical-proposal">
                    <h4>{fieldName}</h4>
                    <p>
                      {t("Valeur actuelle", "Current value")}: {previous}{" "}
                      {measure.unit}
                    </p>
                    <p>
                      {t("Valeur proposée", "Proposed value")}:{" "}
                      {measure.values.join(" × ")} {measure.unit}
                    </p>
                    <p>
                      {t("Incertitude", "Uncertainty")}: {candidate.uncertainty}
                    </p>
                    {measure.issue && (
                      <p role="alert">
                        {measure.issue.includes("contradictoires")
                          ? t(
                              "Les valeurs métriques et impériales se contredisent.",
                              "Metric and imperial values contradict each other.",
                            )
                          : measure.issue.includes("positive")
                            ? t(
                                "La mesure doit être strictement positive.",
                                "The measurement must be strictly positive.",
                              )
                            : t(
                                "L’ordre ou les unités ne sont pas établis.",
                                "Dimension order or units are not established.",
                              )}{" "}
                        {t(
                          "Vérification humaine requise; aucune valeur n’est présélectionnée.",
                          "Human review required; no value is preselected.",
                        )}
                      </p>
                    )}
                    {evidence && (
                      <p>
                        {evidence.url ? (
                          <button
                            onClick={() =>
                              window.gear.openEnrichmentSource(evidence.url)
                            }
                          >
                            {evidence.title || evidence.url}
                          </button>
                        ) : (
                          <strong>{evidence.title}</strong>
                        )}
                        {` · ${evidenceKind(evidence, en)}${evidence.location ? ` · ${evidence.location}` : ""}`}
                      </p>
                    )}
                    <blockquote>{candidate.excerpt}</blockquote>
                    {measure.field !== "unresolved" && (
                      <>
                        <label>
                          {t("Valeur corrigée", "Corrected value")} ·{" "}
                          {measure.unit}
                          <input
                            value={corrections[candidate.id] ?? ""}
                            disabled={busy || done}
                            onChange={(event) =>
                              setCorrections({
                                ...corrections,
                                [candidate.id]: event.target.value,
                              })
                            }
                          />
                        </label>
                        <label>
                          {t("Motif de correction", "Correction reason")}
                          <input
                            value={correctionReasons[candidate.id] ?? ""}
                            disabled={busy || done}
                            onChange={(event) =>
                              setCorrectionReasons({
                                ...correctionReasons,
                                [candidate.id]: event.target.value,
                              })
                            }
                          />
                        </label>
                        <button
                          disabled={
                            busy || done || !canApplyRemote || !!measure.issue
                          }
                          onClick={() => decidePhysical(candidate, "accept")}
                        >
                          {t(
                            "Accepter dans les champs physiques",
                            "Accept into physical fields",
                          )}
                        </button>
                        <button
                          disabled={
                            busy ||
                            done ||
                            !canApplyRemote ||
                            !corrections[candidate.id]?.trim() ||
                            !correctionReasons[candidate.id]?.trim()
                          }
                          onClick={() => decidePhysical(candidate, "correct")}
                        >
                          {t("Corriger et accepter", "Correct and accept")}
                        </button>
                      </>
                    )}
                    <button
                      disabled={busy || done}
                      onClick={() => decidePhysical(candidate, "reject")}
                    >
                      {t("Refuser", "Reject")}
                    </button>
                    <button
                      disabled={busy || done}
                      onClick={() => decidePhysical(candidate, "defer")}
                    >
                      {t("Différer", "Defer")}
                    </button>
                  </article>
                );
              }
              return (
                <article key={candidate.id}>
                  <h4>{candidate.label}</h4>
                  <p>
                    {t("Valeur actuelle", "Current value")}: {currentValue}
                  </p>
                  <p>
                    {t("Valeur du fabricant", "Manufacturer value")}:{" "}
                    {candidateValue}
                    {selected && currentValue !== "—" && (
                      <strong>
                        {identical
                          ? t(" · identique", " · same")
                          : t(
                              " · différence à examiner",
                              " · difference to review",
                            )}
                      </strong>
                    )}
                  </p>
                  <p>
                    {t("Incertitude d’extraction", "Extraction uncertainty")}:{" "}
                    {candidate.uncertainty}
                  </p>
                  {evidence && (
                    <p>
                      {evidence.url ? (
                        <button
                          onClick={() =>
                            window.gear.openEnrichmentSource(evidence.url)
                          }
                        >
                          {evidence.title || evidence.url}
                        </button>
                      ) : (
                        <strong>{evidence.title}</strong>
                      )}
                      {` · ${evidenceKind(evidence, en)}${evidence.location ? ` · ${evidence.location}` : ""}`}
                    </p>
                  )}
                  <blockquote>{candidate.excerpt}</blockquote>
                  <label>
                    {t(
                      "Associer à une propriété existante",
                      "Map to an existing property",
                    )}
                    <select
                      value={selected}
                      disabled={
                        busy || done || !!createdDiscoveryTargets[candidate.id]
                      }
                      onChange={(event) =>
                        setDiscoveryMatches({
                          ...discoveryMatches,
                          [candidate.id]: event.target.value,
                        })
                      }
                    >
                      <option value="">{t("Choisir…", "Choose…")}</option>
                      {dir.dictionary
                        .filter(
                          (item) =>
                            item.category === "property" &&
                            !item.archived &&
                            item.kind !== "compound",
                        )
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {(en && item.en) || item.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    {t(
                      "Nom de la nouvelle propriété texte",
                      "New text property name",
                    )}
                    <input
                      value={discoveryNames[candidate.id] ?? candidate.label}
                      disabled={
                        busy || done || !!createdDiscoveryTargets[candidate.id]
                      }
                      maxLength={160}
                      onChange={(event) =>
                        setDiscoveryNames({
                          ...discoveryNames,
                          [candidate.id]: event.target.value,
                        })
                      }
                    />
                  </label>
                  <button
                    disabled={
                      busy ||
                      done ||
                      !canApplyRemote ||
                      !discoveryNames[candidate.id]?.trim()
                    }
                    onClick={() => void createDiscoveredProperty(candidate)}
                  >
                    {t(
                      "Créer cette propriété texte",
                      "Create this text property",
                    )}
                  </button>
                  {proposal && (
                    <>
                      <label>
                        {t("Corriger la valeur", "Correct value")}
                        <input
                          value={
                            corrections[candidate.id] ??
                            proposal.normalized_candidate ??
                            ""
                          }
                          disabled={busy || done}
                          onChange={(event) =>
                            setCorrections({
                              ...corrections,
                              [candidate.id]: event.target.value,
                            })
                          }
                        />
                      </label>
                      <label>
                        {t("Motif de la correction", "Correction reason")}
                        <input
                          value={correctionReasons[candidate.id] ?? ""}
                          disabled={busy || done}
                          maxLength={400}
                          onChange={(event) =>
                            setCorrectionReasons({
                              ...correctionReasons,
                              [candidate.id]: event.target.value,
                            })
                          }
                        />
                      </label>
                      <button
                        disabled={busy || done || !canApplyRemote}
                        onClick={() =>
                          decideRemote(
                            proposal,
                            "accept",
                            proposal.createdProperty,
                          )
                        }
                      >
                        {t("Ajouter au brouillon", "Add to draft")}
                      </button>
                      <button
                        disabled={
                          busy ||
                          done ||
                          !canApplyRemote ||
                          !corrections[candidate.id]?.trim() ||
                          !correctionReasons[candidate.id]?.trim()
                        }
                        onClick={() =>
                          decideRemote(
                            proposal,
                            "correct",
                            proposal.createdProperty,
                          )
                        }
                      >
                        {t("Corriger et ajouter", "Correct and add")}
                      </button>
                    </>
                  )}
                  <button
                    disabled={
                      busy || done || !!createdDiscoveryTargets[candidate.id]
                    }
                    onClick={() => decideUnmapped(candidate, "reject")}
                  >
                    {t("Refuser", "Reject")}
                  </button>
                  <button
                    disabled={
                      busy || done || !!createdDiscoveryTargets[candidate.id]
                    }
                    onClick={() => decideUnmapped(candidate, "defer")}
                  >
                    {t("Différer", "Defer")}
                  </button>
                </article>
              );
            })}
            <button
              disabled={busy || !selectedProposals.length || !canApplyRemote}
              onClick={acceptSelectedRemote}
            >
              {t(
                "Accepter les propositions sélectionnées dans le brouillon",
                "Accept selected proposals into draft",
              )}
            </button>
          </div>
        )}
      </section>
      <button
        onClick={() => {
          const local = localLines(catalog, id, identity).filter(
            (l) => parse(l.line).length,
          );
          add(local);
          status(
            local.length
              ? t("Mesures locales ajoutées", "Local measurements added")
              : t(
                  "Aucune autre fiche validée de même marque, modèle et SKU.",
                  "No other validated item with matching brand, model and SKU.",
                ),
          );
        }}
      >
        {t("Chercher dans le catalogue", "Search catalog")}
      </button>{" "}
      <button disabled={busy} onClick={pick}>
        {busy ? "… " : ""}
        {t("Lire un fichier fournisseur", "Read supplier file")}
      </button>
      {file?.pdf && (
        <select
          aria-label="Page"
          value={page}
          onChange={(ev) => selectPage(file, +ev.target.value)}
        >
          {file.pages.map((_, i) => (
            <option key={i} value={i}>
              Page {i + 1}
            </option>
          ))}
        </select>
      )}
      {message && <p role="status">{message}</p>}
      <fieldset>
        <label>
          {t("Source de l’extrait", "Excerpt source")}
          <input
            value={source}
            maxLength={300}
            onChange={(ev) => reference(ev.target.value)}
          />
        </label>
        <label>
          {t("Extrait fournisseur", "Supplier excerpt")}
          <textarea
            rows={4}
            value={excerpt}
            maxLength={50000}
            placeholder="SPL maximal : 127 dB SPL"
            onChange={(ev) => {
              load(undefined);
              enter(ev.target.value);
              stamp(new Date().toISOString());
              status("");
            }}
          />
        </label>
      </fieldset>
      <button disabled={!excerpt.trim() || busy} onClick={addDocumentSource}>
        {file
          ? t(
              "Ajouter cet extrait de fichier au dossier",
              "Add this file excerpt to dossier",
            )
          : t(
              "Ajouter cet extrait manuel au dossier",
              "Add this manual excerpt to dossier",
            )}
      </button>
      <small>
        {t(
          "Une mesure par ligne · libellé : valeur unité ou modèle ; libellé ; valeur ; unité. Chaque décision sera conservée à l’enregistrement.",
          "One measurement per line · label: value unit or model ; label ; value ; unit. Save the item to keep decisions.",
        )}
      </small>
      {excerpt && !current.length && (
        <p>
          {t(
            "Aucune mesure reconnue. Vérifiez modèle, libellé et unité.",
            "No match. Check model, label and unit.",
          )}
        </p>
      )}
      {current.length > 0 && (
        <button
          disabled={!source.trim()}
          onClick={() => {
            add(current);
            enter("");
            reference("");
            load(undefined);
            status("");
          }}
        >
          {t(
            "Extraire localement dans le brouillon",
            "Extract locally into draft",
          )}
        </button>
      )}
      {candidates.map(({ e, k, ...p }) => {
        const done = decisions.find((d) => key(d) === k);
        const alternatives = candidates
          .filter(
            (q) =>
              q.next.property === p.next.property &&
              q.exact !== p.exact &&
              q.e.source,
          )
          .map(({ e }) => ({
            line: e.line,
            source: e.source,
            method: e.method,
            date: e.date,
            position: e.position,
          }));
        const conflict = alternatives.length > 0;
        const reason = notes[k]?.trim() ?? "";
        const correction = edits[k]?.trim();
        const proposal = correction ? parse(p.name + ": " + correction)[0] : p;
        const invalid = !proposal || proposal.next.property !== p.next.property;
        const accepted = decisions.some(
          (d) =>
            d.property === p.next.property &&
            ["accept", "correct"].includes(d.action),
        );
        function decide(action: Decision["action"]) {
          const selected = action === "correct" ? proposal : p;
          const deferred = prior.find((d) => key(d) === k);
          const d: Decision = {
            alternatives:
              conflict && ["accept", "correct"].includes(action)
                ? alternatives
                : undefined,
            source: e.source,
            line: e.line,
            method: e.method,
            date: e.date,
            position: e.position,
            id: deferred?.id ?? crypto.randomUUID(),
            property: p.next.property,
            name: p.name,
            previous: p.previous,
            value: selected.value,
            confidence: p.confidence,
            action,
            reason,
          };
          if (action === "accept" || action === "correct") {
            const next = selected.next,
              cell = next.cells[0];
            if (p.imp)
              change({
                value: String(selected.number),
                input: { text: cell.text, unitId: cell.unit! },
                meta: pendingMeta(impedance.meta, d),
              });
            else {
              cell.meta = pendingMeta(cell.meta, d);
              save(
                [
                  ...answers.filter((a) => a.property !== next.property),
                  next,
                ].sort((a, b) => a.property.localeCompare(b.property)),
              );
            }
          }
          update({
            lines: [...unique.values()].filter((l) => l.source),
            decisions: [...decisions, d],
          });
        }
        return (
          <section key={k}>
            <div>
              <strong>{p.name}</strong> · {p.previous || "—"} → <b>{p.value}</b>{" "}
              {p.same
                ? t("Équivalente", "Equivalent")
                : p.previous
                  ? t("Écart", "Difference")
                  : ""}
              {p.locked && <b> · {t("Verrouillée", "Locked")}</b>}
              {conflict && (
                <b>
                  {" "}
                  ·{" "}
                  {t(
                    "Sources divergentes, arbitrage motivé requis",
                    "Conflicting sources, explain your choice",
                  )}
                </b>
              )}
              <p>
                {e.source || "—"} · {e.position} ·{" "}
                {new Date(e.date).toLocaleDateString(en ? "en" : "fr")} ·{" "}
                {
                  {
                    paste: t("Collage", "Paste"),
                    catalog: t("Catalogue", "Catalog"),
                    file: t("Fichier", "File"),
                    pdf: "PDF",
                    assisted: t("Extraction assistée", "Assisted extraction"),
                  }[e.method]
                }{" "}
                · {t("Confiance", "Confidence")} {p.confidence}/3
              </p>
              <q>{e.line}</q>
            </div>
            {done ? (
              <strong>
                {actionName(done.action, en)} · {done.value}
              </strong>
            ) : (
              <div>
                {!accepted && !p.locked && (
                  <label>
                    {t("Correction avec unité", "Correction with unit")}
                    <input
                      value={edits[k] ?? ""}
                      maxLength={120}
                      onChange={(ev) =>
                        correct({ ...edits, [k]: ev.target.value })
                      }
                    />
                  </label>
                )}
                <label>
                  {t("Motif", "Reason")}
                  <input
                    value={notes[k] ?? ""}
                    maxLength={500}
                    onChange={(ev) => note({ ...notes, [k]: ev.target.value })}
                  />
                </label>
                {!accepted && !p.locked && (
                  <button
                    disabled={
                      !e.source ||
                      invalid ||
                      ((conflict || !!correction) && !reason)
                    }
                    onClick={() => decide(correction ? "correct" : "accept")}
                  >
                    {correction
                      ? t("Corriger dans le brouillon", "Correct in draft")
                      : t("Accepter dans le brouillon", "Accept in draft")}
                  </button>
                )}
                <button disabled={!e.source} onClick={() => decide("reject")}>
                  {t("Refuser", "Reject")}
                </button>
                <button disabled={!e.source} onClick={() => decide("defer")}>
                  {t("Différer", "Defer")}
                </button>
              </div>
            )}
          </section>
        );
      })}
    </details>
  );
}
