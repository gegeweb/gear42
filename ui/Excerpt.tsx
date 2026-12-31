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
  ExtractionProperty,
  StoredPreviewResult,
} from "../desktop/enrichment";
import type { Entry } from "./Technical";

export type Work = { decisions: Decision[]; lines: EvidenceLine[] };
export type Assist = {
  work: Work;
  update: (w: Work) => void;
  id: string;
  identity: Pick<Identification, "brand" | "model" | "sku">;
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
  work,
  update,
}: Props) {
  const [busy, wait] = useState(false);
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
  const [corrections, setCorrections] = useState<Record<string, string>>({});
  const [correctionReasons, setCorrectionReasons] = useState<
    Record<string, string>
  >({});
  const [selectedProposals, setSelectedProposals] = useState<string[]>([]);
  const [matchConfirmed, setMatchConfirmed] = useState(false);
  const [providerReady, setProviderReady] = useState(false);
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
  const t = (fr: string, english: string) => (en ? english : fr);
  const { lines, decisions } = work,
    dir = catalog.directory;
  const canApplyRemote =
    remote?.itemMatch.status === "exact" ||
    (remote?.itemMatch.status === "ambiguous" && matchConfirmed);
  useEffect(() => {
    window.gear
      .enrichmentCredentialStatus()
      .then((value) =>
        setProviderReady(value.available && value.langsearch && value.openai),
      )
      .catch(() => setProviderReady(false));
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
  async function enrich(forceRefresh = false) {
    const article = catalog.articles.find((item) => item.id === id);
    if (!article || !targets.length) return;
    const model = await window.gear.enrichmentModel();
    const approved = confirm(
      t(
        `Cette opération couvrira ${targets.length} propriétés définies et pourra transmettre jusqu’à 7 500 caractères de sources au modèle OpenAI ${model}. La sortie est plafonnée à 6 000 tokens. OpenAI facture les tokens réels. Une recherche identique peut réutiliser le cache. Aucun lot ne sera lancé. Continuer ?`,
        `This operation will cover ${targets.length} defined properties and may send up to 7,500 source characters to OpenAI model ${model}. Output is capped at 6,000 tokens. OpenAI bills actual token usage. An identical search may reuse the cache. No batch will run. Continue?`,
      ),
    );
    if (!approved) return;
    wait(true);
    status("");
    const currentRequestId = crypto.randomUUID();
    setRequestId(currentRequestId);
    try {
      const result = await window.gear.enrichmentPreview({
        requestId: currentRequestId,
        articleId: id,
        expectedRevision: article.revision ?? 0,
        propertyIds: targets,
        forceRefresh,
      });
      setRemote(result);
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
          ? t(
              "Résultat mis en cache réutilisé. Vérifiez son âge et les sources.",
              "Cached result reused. Check its age and sources.",
            )
          : t(
              "Sources officielles récupérées. Vérifiez le modèle et chaque extrait.",
              "Official sources retrieved. Check the model and every excerpt.",
            ),
      );
    } catch {
      status(
        t(
          "Enrichissement indisponible : vérifiez la configuration, le domaine fabricant, la connexion et la révision de la fiche.",
          "Enrichment unavailable: check configuration, manufacturer domain, connection and article revision.",
        ),
      );
    } finally {
      wait(false);
      setRequestId("");
    }
  }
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
          source: (evidence.title + " · " + evidence.url).slice(0, 1000),
          line: (proposal.excerpt ?? proposal.raw_value ?? "").slice(0, 1000),
          position: "Document officiel",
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
        position: "Document officiel",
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
      position: "Document officiel",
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
        position: "Document officiel",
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
          source: (evidence.title + " · " + evidence.url).slice(0, 1000),
          line: candidate.excerpt.slice(0, 1000),
          position: "Document officiel",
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
  return (
    <details className="proof assist">
      <summary>
        {t("Proposer depuis un extrait", "Suggest from excerpt")}
        {prior.length
          ? " · " + prior.length + " " + t("à revoir", "to revisit")
          : ""}
      </summary>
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
            "Une recherche et une extraction couvrent les propriétés actives de la fiche. Les sources officielles peuvent aussi faire remonter des caractéristiques absentes du référentiel. Les extraits sont envoyés au modèle sélectionné. Rien n’est enregistré avant la validation de la fiche.",
            "One search and extraction cover the article’s active properties. Official sources may also reveal specifications missing from the catalog. Excerpts are sent to the selected model. Nothing is saved until you save the article.",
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
                {(en && row.property.en) || row.property.name}
                {row.count ? " · " + t("valeur présente", "value present") : ""}
              </label>
            ))}
        </div>
        {busy ? (
          <button
            onClick={() => requestId && window.gear.cancelEnrichment(requestId)}
          >
            {t("Annuler la recherche", "Cancel search")}
          </button>
        ) : (
          <button
            disabled={!providerReady || !targets.length}
            onClick={() => enrich()}
          >
            {t("Enrichir la fiche", "Enrich article")}
          </button>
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
                      <button
                        onClick={() =>
                          window.gear.openEnrichmentSource(evidence.url)
                        }
                      >
                        {evidence.title || evidence.url}
                      </button>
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
                      <button
                        onClick={() =>
                          window.gear.openEnrichmentSource(evidence.url)
                        }
                      >
                        {evidence.title || evidence.url}
                      </button>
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
          {t("Comparer avec une autre source", "Compare another source")}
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
