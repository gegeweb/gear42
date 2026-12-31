import React, { useMemo, useState } from "react";
import type { Snapshot } from "../desktop/service";
import {
  expandComposition,
  resolveRequirements,
  withProvidedAccessories,
  type PlannerProfile,
  type Requirement,
  type CompositionLine,
} from "../desktop/planner";
import type { Translate } from "./identity";

export function PlannerPanel({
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
  const [component, setComponent] = useState("");
  const [componentQty, setComponentQty] = useState("1");
  const [componentRole, setComponentRole] =
    useState<CompositionLine["role"]>("included");
  const [needName, setNeedName] = useState("");
  const [candidate, setCandidate] = useState("");
  const id = () => crypto.randomUUID();
  const titles = (item: Snapshot["articles"][number]) =>
    `${item.code} · ${item.name}`;
  const graph = useMemo(
    () =>
      new Map(
        c.articles.map((item) => [
          item.id,
          item.plannerProfile?.composition ?? [],
        ]),
      ),
    [c],
  );
  graph.set(article.id, profile.composition);
  const expanded = expandComposition(article.id, 1, graph);
  const available = withProvidedAccessories(
    expanded.demand,
    [
      { article: article.id, quantity: 1 },
      ...Object.entries(expanded.demand).map(([id, quantity]) => ({
        article: id,
        quantity,
      })),
    ],
    c.relationships,
  );
  const resolution = resolveRequirements(profile.requirements, available, {
    items: 1,
    batches: 1,
    scopes: 1,
  });
  const updateRequirement = (requirement: Requirement) =>
    onChange({
      ...profile,
      requirements: profile.requirements.map((row) =>
        row.id === requirement.id ? requirement : row,
      ),
    });
  return (
    <section className="planner-panel">
      <h3>{t("Besoins et composition", "Requirements and composition")}</h3>
      {article.identification?.kind === 3 && (
        <>
          <h4>{t("Contenu de l’ensemble", "Set contents")}</h4>
          {profile.composition.map((line, index) => (
            <div className="freight-line" key={index}>
              <span>
                {titles(
                  c.articles.find((item) => item.id === line.article) ??
                    article,
                )}{" "}
                · {line.quantity} · {line.role}
                {editing && (
                  <select
                    aria-label={t("Rôle du contenu", "Composition role")}
                    value={line.role}
                    onChange={(event) =>
                      onChange({
                        ...profile,
                        composition: profile.composition.map((row, i) =>
                          i === index
                            ? {
                                ...row,
                                role: event.target
                                  .value as CompositionLine["role"],
                              }
                            : row,
                        ),
                      })
                    }
                  >
                    <option value="included">{t("Inclus", "Included")}</option>
                    <option value="optional">
                      {t("Facultatif", "Optional")}
                    </option>
                    <option value="capacity">
                      {t("Capacité", "Capacity")}
                    </option>
                  </select>
                )}
                {editing && (
                  <label>
                    <input
                      type="checkbox"
                      checked={line.publish}
                      onChange={(event) =>
                        onChange({
                          ...profile,
                          composition: profile.composition.map((row, i) =>
                            i === index
                              ? { ...row, publish: event.target.checked }
                              : row,
                          ),
                        })
                      }
                    />
                    {t("Publier", "Publish")}
                  </label>
                )}
              </span>
              {editing && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...profile,
                      composition: profile.composition.filter(
                        (_, i) => i !== index,
                      ),
                    })
                  }
                >
                  {t("Retirer", "Remove")}
                </button>
              )}
            </div>
          ))}
          {editing && (
            <div className="freight-line">
              <select
                aria-label={t("Article inclus", "Included item")}
                value={component}
                onChange={(event) => setComponent(event.target.value)}
              >
                <option value="">—</option>
                {c.articles
                  .filter((item) => item.id !== article.id)
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {titles(item)}
                    </option>
                  ))}
              </select>
              <input
                aria-label={t("Quantité incluse", "Included quantity")}
                type="number"
                min="1"
                max="9999"
                value={componentQty}
                onChange={(event) => setComponentQty(event.target.value)}
              />
              <select
                aria-label={t(
                  "Rôle du nouveau contenu",
                  "New composition role",
                )}
                value={componentRole}
                onChange={(event) =>
                  setComponentRole(
                    event.target.value as CompositionLine["role"],
                  )
                }
              >
                <option value="included">{t("Inclus", "Included")}</option>
                <option value="optional">{t("Facultatif", "Optional")}</option>
                <option value="capacity">{t("Capacité", "Capacity")}</option>
              </select>
              <button
                type="button"
                disabled={
                  !component ||
                  !Number.isSafeInteger(Number(componentQty)) ||
                  Number(componentQty) < 1
                }
                onClick={() => {
                  onChange({
                    ...profile,
                    composition: [
                      ...profile.composition,
                      {
                        article: component,
                        quantity: Number(componentQty),
                        role: componentRole,
                        compartment: "",
                        publish: false,
                      },
                    ],
                  });
                  setComponent("");
                }}
              >
                {t("Ajouter", "Add")}
              </button>
            </div>
          )}
          {expanded.cycles.map((cycle, index) => (
            <p role="alert" key={index}>
              {t("Cycle détecté", "Cycle detected")}:{" "}
              {cycle
                .map(
                  (id) => c.articles.find((item) => item.id === id)?.code ?? id,
                )
                .join(" → ")}
            </p>
          ))}
          <p>
            {t("Contenu développé", "Expanded contents")}:{" "}
            {Object.entries(expanded.demand)
              .map(
                ([id, quantity]) =>
                  `${c.articles.find((item) => item.id === id)?.code ?? id} × ${quantity}`,
              )
              .join(" · ") || "—"}
          </p>
        </>
      )}
      <h4>{t("Besoins", "Requirements")}</h4>
      {profile.requirements.map((requirement) => {
        const status = resolution.find((row) => row.id === requirement.id);
        return (
          <article key={requirement.id} className="planner-need">
            {editing ? (
              <>
                <label>
                  {t("Besoin", "Need")}
                  <input
                    value={requirement.name}
                    onChange={(event) =>
                      updateRequirement({
                        ...requirement,
                        name: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  {t("Condition d’usage", "Use condition")}
                  <input
                    value={requirement.condition}
                    onChange={(event) =>
                      updateRequirement({
                        ...requirement,
                        condition: event.target.value,
                      })
                    }
                  />
                </label>
                <label>
                  {t("Quantité", "Quantity")}
                  <input
                    type="number"
                    min="1"
                    max="9999"
                    value={requirement.quantity}
                    onChange={(event) =>
                      updateRequirement({
                        ...requirement,
                        quantity: Number(event.target.value),
                      })
                    }
                  />
                </label>
                <label>
                  {t("Portée", "Scope")}
                  <select
                    value={requirement.per}
                    onChange={(event) =>
                      updateRequirement({
                        ...requirement,
                        per: event.target.value as Requirement["per"],
                      })
                    }
                  >
                    <option value="item">{t("Par unité", "Per item")}</option>
                    <option value="batch">{t("Par lot", "Per batch")}</option>
                    <option value="scope">
                      {t("Par périmètre", "Per scope")}
                    </option>
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={requirement.mandatory}
                    onChange={(event) =>
                      updateRequirement({
                        ...requirement,
                        mandatory: event.target.checked,
                      })
                    }
                  />
                  {t("Obligatoire", "Required")}
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={requirement.publish}
                    onChange={(event) =>
                      updateRequirement({
                        ...requirement,
                        publish: event.target.checked,
                      })
                    }
                  />
                  {t("Publier ce besoin", "Publish this need")}
                </label>
                <label>
                  {t("Candidats admis", "Admitted candidates")}
                  <select
                    value={candidate}
                    onChange={(event) => setCandidate(event.target.value)}
                  >
                    <option value="">—</option>
                    {c.articles
                      .filter((item) => item.id !== article.id)
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {titles(item)}
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  type="button"
                  disabled={
                    !candidate ||
                    requirement.candidates.some(
                      (item) => item.article === candidate,
                    )
                  }
                  onClick={() => {
                    updateRequirement({
                      ...requirement,
                      candidates: [
                        ...requirement.candidates,
                        {
                          article: candidate,
                          capacity: 1,
                          share: false,
                          mode: "default",
                        },
                      ],
                    });
                    setCandidate("");
                  }}
                >
                  {t("Ajouter candidat", "Add candidate")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...profile,
                      requirements: profile.requirements.filter(
                        (item) => item.id !== requirement.id,
                      ),
                    })
                  }
                >
                  {t("Supprimer le besoin", "Remove need")}
                </button>
              </>
            ) : (
              <b>{requirement.name}</b>
            )}
            <ul>
              {requirement.candidates.map((item) => (
                <li key={item.article}>
                  {titles(
                    c.articles.find((row) => row.id === item.article) ??
                      article,
                  )}{" "}
                  ·{" "}
                  {item.capacity === null
                    ? t("capacité inconnue", "unknown capacity")
                    : `${item.capacity} / ${item.mode}`}
                  {editing && (
                    <>
                      <label>
                        {t("Capacité", "Capacity")}
                        <input
                          aria-label={t(
                            "Capacité du candidat",
                            "Candidate capacity",
                          )}
                          type="number"
                          min="1"
                          max="9999"
                          value={item.capacity ?? ""}
                          onChange={(event) =>
                            updateRequirement({
                              ...requirement,
                              candidates: requirement.candidates.map(
                                (candidate) =>
                                  candidate === item
                                    ? {
                                        ...candidate,
                                        capacity: event.target.value
                                          ? Number(event.target.value)
                                          : null,
                                      }
                                    : candidate,
                              ),
                            })
                          }
                        />
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={item.share}
                          onChange={(event) =>
                            updateRequirement({
                              ...requirement,
                              candidates: requirement.candidates.map(
                                (candidate) =>
                                  candidate === item
                                    ? {
                                        ...candidate,
                                        share: event.target.checked,
                                      }
                                    : candidate,
                              ),
                            })
                          }
                        />
                        {t("Mutualisable", "Shareable")}
                      </label>
                      <label>
                        {t("Mode exclusif", "Exclusive mode")}
                        <input
                          aria-label={t("Mode de capacité", "Capacity mode")}
                          value={item.mode}
                          onChange={(event) =>
                            updateRequirement({
                              ...requirement,
                              candidates: requirement.candidates.map(
                                (candidate) =>
                                  candidate === item
                                    ? { ...candidate, mode: event.target.value }
                                    : candidate,
                              ),
                            })
                          }
                        />
                      </label>
                    </>
                  )}
                  {editing && (
                    <button
                      type="button"
                      onClick={() =>
                        updateRequirement({
                          ...requirement,
                          candidates: requirement.candidates.filter(
                            (candidate) => candidate !== item,
                          ),
                        })
                      }
                    >
                      {t("Retirer", "Remove")}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <p role="status">
              {status?.status ?? "clarify"} · {status?.supplied ?? 0}/
              {status?.requested ?? requirement.quantity}
              {status?.searchComplete === false &&
                ` · ${t("recherche interrompue, résultat partiel", "search interrupted, partial result")}`}
            </p>
          </article>
        );
      })}
      {editing && (
        <div className="freight-line">
          <input
            aria-label={t("Nom du besoin", "Need name")}
            value={needName}
            onChange={(event) => setNeedName(event.target.value)}
          />
          <button
            type="button"
            disabled={!needName.trim()}
            onClick={() => {
              onChange({
                ...profile,
                requirements: [
                  ...profile.requirements,
                  {
                    id: id(),
                    name: needName.trim(),
                    condition: "",
                    quantity: 1,
                    per: "item",
                    mandatory: true,
                    group: "default",
                    candidates: [],
                    publish: false,
                  },
                ],
              });
              setNeedName("");
            }}
          >
            {t("Créer un besoin", "Create need")}
          </button>
        </div>
      )}
    </section>
  );
}
