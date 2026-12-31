import React, { useMemo, useState } from "react";
import type { Snapshot } from "../desktop/service";
import {
  assessCompatibility,
  type CompatibilityObservation,
} from "../desktop/compatibility";
import { interval, scale } from "../desktop/answers";
import type { Translate } from "./identity";
import type { PlannerProfile } from "../desktop/planner";
import { emptyPlannerProfile } from "../desktop/planner";

function observations(c: Snapshot, article: Snapshot["articles"][number]) {
  const output: CompatibilityObservation[] = [];
  for (const answer of article.answers ?? []) {
    const definition = c.directory.dictionary.find(
      (row) => row.id === answer.property,
    );
    if (!definition || definition.kind === "compound") continue;
    for (const [index, cell] of answer.cells.entries()) {
      const text = cell.text.trim();
      if (!text) continue;
      const occurrence = cell.role || String(index + 1);
      try {
        if (definition.kind === "integer" || definition.kind === "decimal") {
          const unit = scale(c.directory, definition, cell.unit),
            measured = interval(c.directory, definition, cell),
            reference = c.directory.units.find(
              (row) => row.quantity === definition.quantity && row.reference,
            );
          if (!definition.quantity || !unit.quantity) continue;
          if (!reference) continue;
          const value = (ratio: { n: bigint; d: bigint } | undefined) =>
            ratio ? Number(ratio.n) / Number(ratio.d) : null;
          output.push({
            property: definition.id,
            occurrence,
            value:
              measured.low || measured.high
                ? {
                    min: value(measured.low),
                    max: value(measured.high),
                    minInclusive: !measured.openLow,
                    maxInclusive: !measured.openHigh,
                  }
                : Number(text.replace(",", ".")),
            unit: {
              id: reference.id,
              quantity: unit.quantity,
              factor: 1,
              offset: 0,
            },
            source: cell.meta?.source || cell.meta?.origin || "",
          });
        } else if (definition.kind === "boolean") {
          output.push({
            property: definition.id,
            occurrence,
            value: text === "true",
            source: cell.meta?.source || cell.meta?.origin || "",
          });
        } else {
          output.push({
            property: definition.id,
            occurrence,
            value: text,
            source: cell.meta?.source || cell.meta?.origin || "",
          });
        }
      } catch {
        // An invalid or unavailable unit is shown as missing evidence.
      }
    }
  }
  return output;
}

export function Compatibility({
  c,
  article,
  profile,
  onChange,
  editing,
  t,
}: {
  c: Snapshot;
  article: Snapshot["articles"][number];
  profile: PlannerProfile;
  onChange: (profile: PlannerProfile) => void;
  editing: boolean;
  t: Translate;
}) {
  const [otherId, setOther] = useState("");
  const [domain, setDomain] = useState("technical");
  const [usage, setUsage] = useState("");
  const [mode, setMode] = useState("direct");
  const [decision, setDecision] = useState<
    "compatible" | "conditional" | "incompatible"
  >("compatible");
  const [reason, setReason] = useState("");
  const [publish, setPublish] = useState(false);
  const [declarationOutcome, setDeclarationOutcome] = useState<
    "" | "allow" | "exclude"
  >("");
  const [declarationSource, setDeclarationSource] = useState("");
  const [safety, setSafety] = useState(false);
  const options = c.articles.filter(
    (item) => item.id !== article.id && !item.identification?.archived,
  );
  const other = options.find((item) => item.id === otherId);
  const localAssessment = profile.compatibilityAssessments.find(
    (item) => item.peer === otherId,
  );
  const remoteAssessment = other?.plannerProfile?.compatibilityAssessments.find(
    (item) => item.peer === article.id,
  );
  const assessment = localAssessment ?? remoteAssessment;
  const assessmentOwnerProfile = localAssessment
    ? profile
    : other?.plannerProfile;
  const editableRule = profile.compatibilityRules.find(
    (rule) =>
      rule.domain === domain && rule.usage === usage && rule.mode === mode,
  );
  const fresh =
    !!assessment &&
    assessment.reviewed &&
    (localAssessment
      ? assessment.leftRevision === article.revision &&
        assessment.rightRevision === other?.revision
      : assessment.leftRevision === other?.revision &&
        assessment.rightRevision === article.revision);
  const result = useMemo(() => {
    if (!other) return null;
    const left = observations(c, article),
      right = observations(c, other);
    const suggested = [...left, ...right].flatMap((item, index, all) => {
      if (
        all.findIndex(
          (row) =>
            row.property === item.property &&
            row.occurrence === item.occurrence,
        ) !== index
      )
        return [];
      const definition = c.directory.dictionary.find(
        (row) => row.id === item.property,
      )!;
      const operation =
        definition.kind === "boolean"
          ? "sameBoolean"
          : definition.kind === "integer" || definition.kind === "decimal"
            ? ["range", "tolerance", "approx"].includes(definition.form)
              ? "overlap"
              : "equal"
            : "sameOption";
      return [
        {
          id: item.property,
          property: item.property,
          occurrence: item.occurrence,
          operation,
        } as const,
      ];
    });
    const savedRules = assessment?.ruleRevisions
      ? (assessmentOwnerProfile?.compatibilityRules ?? []).filter(
          (rule) => assessment.ruleRevisions[rule.id] === rule.revision,
        )
      : [];
    const criteria = savedRules.flatMap((rule) => rule.criteria);
    return assessCompatibility({
      left,
      right,
      criteria: criteria.length ? criteria : suggested,
      declarations: [
        ...(assessment?.declarations ?? []),
        ...(declarationOutcome && declarationSource.trim()
          ? [
              {
                scope: [domain, usage, mode].join("/"),
                outcome: declarationOutcome,
                source: declarationSource.trim(),
                safety,
              },
            ]
          : []),
      ],
      decision: fresh ? assessment?.decision : undefined,
    });
  }, [c, article, other, profile, assessment, assessmentOwnerProfile, fresh]);
  function persistAssessment() {
    if (!other || !reason.trim()) return;
    const left = observations(c, article),
      right = observations(c, other);
    const criteria = [...left, ...right].flatMap((item, index, all) => {
      if (
        all.findIndex(
          (row) =>
            row.property === item.property &&
            row.occurrence === item.occurrence,
        ) !== index
      )
        return [];
      const definition = c.directory.dictionary.find(
        (row) => row.id === item.property,
      );
      if (!definition) return [];
      return [
        {
          id: item.property,
          property: item.property,
          occurrence: item.occurrence,
          operation:
            definition.kind === "boolean"
              ? "sameBoolean"
              : definition.kind === "integer" || definition.kind === "decimal"
                ? ["range", "tolerance", "approx"].includes(definition.form)
                  ? "overlap"
                  : "equal"
                : "sameOption",
        } as const,
      ];
    });
    const currentRule = profile.compatibilityRules.find(
      (rule) =>
        rule.domain === domain &&
        rule.usage === usage &&
        rule.mode === mode &&
        JSON.stringify(rule.criteria) === JSON.stringify(criteria),
    );
    const rule = currentRule ?? {
      id: crypto.randomUUID(),
      revision: 1,
      domain,
      usage,
      mode,
      criteria,
    };
    const newDeclaration =
      declarationOutcome && declarationSource.trim()
        ? {
            scope: [domain, usage, mode].join("/"),
            outcome: declarationOutcome,
            source: declarationSource.trim(),
            safety,
          }
        : undefined;
    const declarations = [...(assessment?.declarations ?? [])];
    if (
      newDeclaration &&
      !declarations.some(
        (item) => JSON.stringify(item) === JSON.stringify(newDeclaration),
      )
    )
      declarations.push(newDeclaration);
    const evaluated = assessCompatibility({
      left,
      right,
      criteria: rule.criteria,
      declarations,
      decision: { outcome: decision, reason: reason.trim() },
    });
    const nextAssessment = {
      id: assessment?.id ?? crypto.randomUUID(),
      peer: other.id,
      scope: [domain, usage, mode].join("/"),
      declarations,
      decision: { outcome: decision, reason: reason.trim() },
      ruleRevisions: { [rule.id]: rule.revision },
      leftRevision: (article.revision ?? 0) + 1,
      rightRevision: other.revision ?? 0,
      reviewed: true,
      publish,
      outcome: evaluated.outcome,
    };
    onChange({
      ...profile,
      compatibilityRules: currentRule
        ? profile.compatibilityRules
        : [...profile.compatibilityRules, rule],
      compatibilityAssessments: [
        ...profile.compatibilityAssessments.filter(
          (item) => item.peer !== other.id,
        ),
        nextAssessment,
      ],
    });
  }
  const title = (item: Snapshot["articles"][number]) =>
    `${item.code} · ${item.name}`;
  return (
    <section className="compatibility">
      <h3>{t("Comparer des caractéristiques", "Compare specifications")}</h3>
      <p>
        {t(
          "Comparaison en lecture seule des caractéristiques communes. Une concordance de valeurs ne suffit pas à établir la compatibilité d’usage ou de sécurité.",
          "Read-only comparison of shared specifications. Matching values alone do not establish operational or safety compatibility.",
        )}
      </p>
      <label>
        {t("Comparer avec", "Compare with")}
        <select
          value={otherId}
          onChange={(event) => setOther(event.target.value)}
        >
          <option value="">—</option>
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {title(item)}
            </option>
          ))}
        </select>
      </label>
      {result && (
        <div
          role="status"
          aria-label={t("Résultat de compatibilité", "Compatibility result")}
        >
          <b>
            {result.criteria.some((criterion) => criterion.state === "fail")
              ? t("Valeurs différentes", "Values differ")
              : !result.criteria.length ||
                  result.criteria.some(
                    (criterion) => criterion.state === "unknown",
                  )
                ? t("Données insuffisantes", "Insufficient data")
                : t("Valeurs concordantes", "Values match")}
          </b>
          <p>
            {t(
              result.reason === "All criteria passed"
                ? "Tous les critères comparés correspondent."
                : result.reason === "A required criterion failed"
                  ? "Au moins un critère comparé ne correspond pas."
                  : "Les données comparables sont insuffisantes.",
              result.reason === "All criteria passed"
                ? "All compared criteria match."
                : result.reason === "A required criterion failed"
                  ? "At least one compared criterion does not match."
                  : "There is not enough comparable data.",
            )}
          </p>
          <ul>
            {result.criteria.map((criterion) => {
              const property = c.directory.dictionary.find(
                (row) => row.id === criterion.property,
              );
              const outcome = (
                {
                  pass: t("Correspond", "Matches"),
                  fail: t("Diffère", "Differs"),
                  unknown: t("À vérifier", "Needs review"),
                } as const
              )[criterion.state];
              return (
                <li key={criterion.property + "/" + criterion.occurrence}>
                  {(c.locale === "en" && property?.en) ||
                    property?.name ||
                    criterion.property}
                  : {outcome}
                  {(criterion.leftSource || criterion.rightSource) && (
                    <small>
                      {" "}
                      · {criterion.leftSource || "—"} /{" "}
                      {criterion.rightSource || "—"}
                    </small>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {other && (
        <fieldset>
          <legend>
            {t(
              "Enregistrer l’avis contextualisé",
              "Save contextual assessment",
            )}
          </legend>
          {assessment && !fresh && (
            <p role="status">
              {t(
                "Données modifiées · avis à réexaminer",
                "Data changed · assessment needs review",
              )}
            </p>
          )}
          <label>
            {t("Domaine", "Domain")}
            <input
              value={domain}
              onChange={(event) => setDomain(event.target.value)}
            />
          </label>
          <label>
            {t("Usage", "Use")}
            <input
              value={usage}
              onChange={(event) => setUsage(event.target.value)}
            />
          </label>
          <label>
            {t("Mode", "Mode")}
            <input
              value={mode}
              onChange={(event) => setMode(event.target.value)}
            />
          </label>
          {editableRule && (
            <fieldset>
              <legend>
                {t("Critères réutilisables", "Reusable criteria")}
              </legend>
              {editableRule.criteria.map((criterion, index) => (
                <div className="freight-line" key={criterion.id}>
                  <span>
                    {c.directory.dictionary.find(
                      (row) => row.id === criterion.property,
                    )?.name ?? criterion.property}{" "}
                    · {criterion.occurrence}
                  </span>
                  {editing && (
                    <>
                      <select
                        aria-label={t(
                          "Opération du critère",
                          "Criterion operation",
                        )}
                        value={criterion.operation}
                        onChange={(event) =>
                          onChange({
                            ...profile,
                            compatibilityRules: profile.compatibilityRules.map(
                              (rule) =>
                                rule.id !== editableRule.id
                                  ? rule
                                  : {
                                      ...rule,
                                      revision: rule.revision + 1,
                                      criteria: rule.criteria.map((item, i) =>
                                        i === index
                                          ? {
                                              ...item,
                                              operation: event.target
                                                .value as typeof item.operation,
                                            }
                                          : item,
                                      ),
                                    },
                            ),
                          })
                        }
                      >
                        <option value="overlap">
                          {t("Plages compatibles", "Overlapping ranges")}
                        </option>
                        <option value="equal">{t("Égalité", "Equal")}</option>
                        <option value="minimum">
                          {t("Minimum", "Minimum")}
                        </option>
                        <option value="maximum">
                          {t("Maximum", "Maximum")}
                        </option>
                        <option value="sameBoolean">
                          {t("Même booléen", "Same boolean")}
                        </option>
                        <option value="sameOption">
                          {t("Même option", "Same option")}
                        </option>
                        <option value="sharedOption">
                          {t("Option commune", "Shared option")}
                        </option>
                      </select>
                      <label>
                        <input
                          type="checkbox"
                          checked={criterion.required ?? true}
                          onChange={(event) =>
                            onChange({
                              ...profile,
                              compatibilityRules:
                                profile.compatibilityRules.map((rule) =>
                                  rule.id !== editableRule.id
                                    ? rule
                                    : {
                                        ...rule,
                                        revision: rule.revision + 1,
                                        criteria: rule.criteria.map(
                                          (item, i) =>
                                            i === index
                                              ? {
                                                  ...item,
                                                  required:
                                                    event.target.checked,
                                                }
                                              : item,
                                        ),
                                      },
                                ),
                            })
                          }
                        />
                        {t("Requis", "Required")}
                      </label>
                      <label>
                        {t("Groupe", "Group")}
                        <input
                          value={criterion.group ?? criterion.id}
                          onChange={(event) =>
                            onChange({
                              ...profile,
                              compatibilityRules:
                                profile.compatibilityRules.map((rule) =>
                                  rule.id !== editableRule.id
                                    ? rule
                                    : {
                                        ...rule,
                                        revision: rule.revision + 1,
                                        criteria: rule.criteria.map(
                                          (item, i) =>
                                            i === index
                                              ? {
                                                  ...item,
                                                  group: event.target.value,
                                                }
                                              : item,
                                        ),
                                      },
                                ),
                            })
                          }
                        />
                      </label>
                      <select
                        aria-label={t("Logique du groupe", "Group logic")}
                        value={criterion.logic ?? "and"}
                        onChange={(event) =>
                          onChange({
                            ...profile,
                            compatibilityRules: profile.compatibilityRules.map(
                              (rule) =>
                                rule.id !== editableRule.id
                                  ? rule
                                  : {
                                      ...rule,
                                      revision: rule.revision + 1,
                                      criteria: rule.criteria.map((item, i) =>
                                        i === index
                                          ? {
                                              ...item,
                                              logic: event.target.value as
                                                "and" | "or",
                                            }
                                          : item,
                                      ),
                                    },
                            ),
                          })
                        }
                      >
                        <option value="and">AND</option>
                        <option value="or">OR</option>
                      </select>
                    </>
                  )}
                </div>
              ))}
            </fieldset>
          )}
          <label>
            {t("Décision humaine", "Human decision")}
            <select
              value={decision}
              onChange={(event) =>
                setDecision(event.target.value as typeof decision)
              }
            >
              <option value="compatible">
                {t("Compatible", "Compatible")}
              </option>
              <option value="conditional">
                {t("Sous conditions", "Conditional")}
              </option>
              <option value="incompatible">
                {t("Incompatible", "Incompatible")}
              </option>
            </select>
          </label>
          <label>
            {t("Motif", "Reason")}
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <label>
            {t("Déclaration", "Declaration")}
            <select
              value={declarationOutcome}
              onChange={(event) =>
                setDeclarationOutcome(
                  event.target.value as typeof declarationOutcome,
                )
              }
            >
              <option value="">—</option>
              <option value="allow">{t("Autorise", "Allows")}</option>
              <option value="exclude">{t("Exclut", "Excludes")}</option>
            </select>
          </label>
          {declarationOutcome && (
            <>
              <label>
                {t("Source de la déclaration", "Declaration source")}
                <input
                  value={declarationSource}
                  onChange={(event) => setDeclarationSource(event.target.value)}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={safety}
                  onChange={(event) => setSafety(event.target.checked)}
                />
                {t("Exclusion de sécurité", "Safety exclusion")}
              </label>
            </>
          )}
          <label>
            <input
              type="checkbox"
              checked={publish}
              onChange={(event) => setPublish(event.target.checked)}
            />
            {t(
              "Autoriser la publication de cet avis",
              "Allow publishing this assessment",
            )}
          </label>
          <button
            type="button"
            disabled={!editing || !reason.trim()}
            onClick={persistAssessment}
          >
            {t("Enregistrer avec la fiche", "Save with item")}
          </button>
        </fieldset>
      )}
    </section>
  );
}
