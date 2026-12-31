import type {
  CompatibilityCriterion,
  CompatibilityDeclaration,
  CompatibilityDecision,
} from "./compatibility";
import { assessCompatibility } from "./compatibility";

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const text = (value: unknown, max = 500) =>
  typeof value === "string" && value.length <= max;
const positiveInt = (value: unknown) =>
  Number.isSafeInteger(value) && Number(value) > 0 && Number(value) <= 9999;

export type CompatibilityRule = {
  id: string;
  revision: number;
  domain: string;
  usage: string;
  mode: string;
  criteria: CompatibilityCriterion[];
};

export type CompatibilityAssessment = {
  id: string;
  peer: string;
  scope: string;
  declarations: CompatibilityDeclaration[];
  decision?: CompatibilityDecision;
  ruleRevisions: Record<string, number>;
  leftRevision: number;
  rightRevision: number;
  reviewed: boolean;
  publish: boolean;
  outcome:
    | "Compatible"
    | "Sous conditions"
    | "Incompatible"
    | "Indéterminé"
    | "En conflit";
};

export type NeedCandidate = {
  article: string;
  capacity: number | null;
  share: boolean;
  mode: string;
};

export type Requirement = {
  id: string;
  name: string;
  condition: string;
  quantity: number;
  per: "item" | "batch" | "scope";
  mandatory: boolean;
  group: string;
  candidates: NeedCandidate[];
  publish: boolean;
};

export type CompositionLine = {
  article: string;
  quantity: number;
  role: "included" | "optional" | "capacity";
  compartment: string;
  publish: boolean;
};

export type PlannerProfile = {
  version: 1;
  compatibilityRules: CompatibilityRule[];
  compatibilityAssessments: CompatibilityAssessment[];
  requirements: Requirement[];
  composition: CompositionLine[];
};

export const emptyPlannerProfile = (): PlannerProfile => ({
  version: 1,
  compatibilityRules: [],
  compatibilityAssessments: [],
  requirements: [],
  composition: [],
});

export function validatePlannerProfile(value: unknown): PlannerProfile {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid planner profile");
  const p = value as Record<string, unknown>;
  if (
    p.version !== 1 ||
    !Array.isArray(p.compatibilityRules) ||
    p.compatibilityRules.length > 200 ||
    !Array.isArray(p.compatibilityAssessments) ||
    p.compatibilityAssessments.length > 500 ||
    !Array.isArray(p.requirements) ||
    p.requirements.length > 500 ||
    !Array.isArray(p.composition) ||
    p.composition.length > 500
  )
    throw Error("Invalid planner profile");
  const ruleIds = new Set<string>();
  for (const raw of p.compatibilityRules) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
      throw Error("Invalid compatibility rule");
    const r = raw as CompatibilityRule;
    if (
      !uuid.test(r.id) ||
      ruleIds.has(r.id) ||
      !positiveInt(r.revision) ||
      !text(r.domain, 120) ||
      !text(r.usage, 120) ||
      !text(r.mode, 120) ||
      !Array.isArray(r.criteria) ||
      r.criteria.length > 100
    )
      throw Error("Invalid compatibility rule");
    assessCompatibility({
      left: [],
      right: [],
      criteria: r.criteria,
      declarations: [],
    });
    ruleIds.add(r.id);
  }
  const assessmentIds = new Set<string>();
  for (const raw of p.compatibilityAssessments) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
      throw Error("Invalid compatibility assessment");
    const a = raw as CompatibilityAssessment;
    if (
      !uuid.test(a.id) ||
      assessmentIds.has(a.id) ||
      !uuid.test(a.peer) ||
      !text(a.scope, 120) ||
      !Array.isArray(a.declarations) ||
      a.declarations.length > 100 ||
      !a.ruleRevisions ||
      typeof a.ruleRevisions !== "object" ||
      Object.entries(a.ruleRevisions).some(
        ([id, revision]) => !ruleIds.has(id) || !positiveInt(revision),
      ) ||
      !positiveInt(a.leftRevision) ||
      !positiveInt(a.rightRevision) ||
      typeof a.reviewed !== "boolean" ||
      typeof a.publish !== "boolean" ||
      ![
        "Compatible",
        "Sous conditions",
        "Incompatible",
        "Indéterminé",
        "En conflit",
      ].includes(a.outcome)
    )
      throw Error("Invalid compatibility assessment");
    assessmentIds.add(a.id);
    const applicable = (p.compatibilityRules as CompatibilityRule[]).filter(
      (rule) => a.ruleRevisions[rule.id] === rule.revision,
    );
    assessCompatibility({
      left: [],
      right: [],
      criteria: applicable.flatMap((rule) => rule.criteria),
      declarations: a.declarations,
      decision: a.decision,
    });
  }
  const requirementIds = new Set<string>();
  for (const raw of p.requirements) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
      throw Error("Invalid requirement");
    const r = raw as Requirement;
    if (
      !uuid.test(r.id) ||
      requirementIds.has(r.id) ||
      !text(r.name, 120) ||
      !text(r.condition, 500) ||
      !positiveInt(r.quantity) ||
      !["item", "batch", "scope"].includes(r.per) ||
      typeof r.mandatory !== "boolean" ||
      !text(r.group, 120) ||
      typeof r.publish !== "boolean" ||
      !Array.isArray(r.candidates) ||
      r.candidates.length > 100 ||
      new Set(r.candidates.map((candidate) => candidate?.article)).size !==
        r.candidates.length ||
      r.candidates.some(
        (candidate) =>
          !candidate ||
          !uuid.test(candidate.article) ||
          (candidate.capacity !== null && !positiveInt(candidate.capacity)) ||
          typeof candidate.share !== "boolean" ||
          !text(candidate.mode, 120),
      )
    )
      throw Error("Invalid requirement");
    requirementIds.add(r.id);
  }
  for (const raw of p.composition) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
      throw Error("Invalid composition");
    const line = raw as CompositionLine;
    if (
      !uuid.test(line.article) ||
      !positiveInt(line.quantity) ||
      !["included", "optional", "capacity"].includes(line.role) ||
      !text(line.compartment, 120) ||
      typeof line.publish !== "boolean"
    )
      throw Error("Invalid composition");
  }
  return structuredClone(p) as PlannerProfile;
}

export function expandComposition(
  article: string,
  quantity: number,
  compositions: Map<string, CompositionLine[]>,
) {
  if (!uuid.test(article) || !positiveInt(quantity))
    throw Error("Invalid composition demand");
  const demand = new Map<string, number>();
  const cycles: string[][] = [];
  const walk = (id: string, count: number, path: string[]) => {
    const cycleAt = path.indexOf(id);
    if (cycleAt >= 0) {
      cycles.push([...path.slice(cycleAt), id]);
      return;
    }
    const lines = compositions.get(id);
    if (!lines?.length) {
      demand.set(id, (demand.get(id) ?? 0) + count);
      return;
    }
    for (const line of lines)
      if (line.role === "included")
        walk(line.article, count * line.quantity, [...path, id]);
  };
  walk(article, quantity, []);
  return { demand: Object.fromEntries(demand), cycles };
}

export type RequirementResolution = {
  id: string;
  requested: number;
  supplied: number;
  status: "covered" | "partial" | "missing" | "clarify" | "conflict";
  selected?: string;
  additional: number;
  mandatory: boolean;
  path: string[];
  searchComplete?: boolean;
};

export function withProvidedAccessories(
  available: Record<string, number>,
  owners: { article: string; quantity: number }[],
  relationships: {
    from: string;
    to: string;
    type: number;
    qty: number;
    removed: string;
  }[],
) {
  const result = { ...available };
  for (const owner of owners)
    for (const relation of relationships)
      if (
        relation.from === owner.article &&
        relation.type === 0 &&
        !relation.removed
      )
        result[relation.to] = Math.max(
          result[relation.to] ?? 0,
          relation.qty * owner.quantity,
        );
  return result;
}

export function resolveRequirements(
  requirements: Requirement[],
  available: Record<string, number>,
  scope: { items: number; batches: number; scopes: number },
): RequirementResolution[] {
  const rows = [...requirements].sort(
    (a, b) => Number(b.mandatory) - Number(a.mandatory),
  );
  const requests = rows.map((need) => {
    const multiplier =
      need.per === "item"
        ? scope.items
        : need.per === "batch"
          ? scope.batches
          : scope.scopes;
    if (
      !Number.isSafeInteger(multiplier) ||
      multiplier < 0 ||
      multiplier > 9999
    )
      throw Error("Invalid requirement scope");
    const requested = need.quantity * multiplier;
    return { need, requested: need.quantity * multiplier };
  });
  const shared = new Map<string, number>();
  const dedicated = new Map<string, number>();
  const modes = new Map<string, string>();
  let best: RequirementResolution[] = [];
  let bestScore: [number, number, number] = [-1, -1, -1];
  let nodes = 0;
  let searchComplete = true;
  const score = (result: RequirementResolution[]): [number, number, number] => [
    result.filter((row) => row.mandatory && row.status === "covered").length,
    result.reduce((sum, row) => sum + (row.mandatory ? row.supplied : 0), 0),
    result.reduce((sum, row) => sum + (!row.mandatory ? row.supplied : 0), 0),
  ];
  const visit = (index: number, result: RequirementResolution[]) => {
    if (++nodes > 10_000) {
      searchComplete = false;
      return;
    }
    if (index === requests.length) {
      const current = score(result);
      if (
        current.some(
          (value, i) =>
            value > bestScore[i] &&
            current.slice(0, i).every((before, j) => before === bestScore[j]),
        )
      ) {
        bestScore = current;
        best = result;
      }
      return;
    }
    const { need, requested } = requests[index];
    if (!requested || !need.candidates.length) {
      visit(index + 1, [
        ...result,
        {
          id: need.id,
          requested,
          supplied: 0,
          status: requested ? "clarify" : "covered",
          additional: requested,
          mandatory: need.mandatory,
          path: [],
        },
      ]);
      return;
    }
    let hasUnknown = false;
    let hasModeConflict = false;
    let hasCompatibleMode = false;
    for (const candidate of need.candidates) {
      if (candidate.capacity === null) {
        hasUnknown = true;
        continue;
      }
      const availableUnits = available[candidate.article] ?? 0;
      if (!Number.isSafeInteger(availableUnits) || availableUnits < 0)
        throw Error("Invalid available resource count");
      const currentMode = modes.get(candidate.article);
      if (currentMode && currentMode !== candidate.mode) {
        hasModeConflict = true;
        continue;
      }
      hasCompatibleMode = true;
      const key = candidate.article + "/" + candidate.mode;
      const occupied = dedicated.get(candidate.article) ?? 0;
      const oldShared = shared.get(key) ?? 0;
      const sharedUnits = oldShared
        ? Math.ceil(oldShared / candidate.capacity)
        : 0;
      const freeUnits = Math.max(0, availableUnits - occupied - sharedUnits);
      const possible = candidate.share
        ? Math.max(
            0,
            freeUnits * candidate.capacity +
              sharedUnits * candidate.capacity -
              oldShared,
          )
        : freeUnits * candidate.capacity;
      const supplied = Math.min(requested, possible);
      const useUnits = candidate.share
        ? 0
        : Math.ceil(supplied / candidate.capacity);
      const oldMode = currentMode;
      if (supplied > 0) modes.set(candidate.article, candidate.mode);
      if (candidate.share) shared.set(key, oldShared + supplied);
      else dedicated.set(candidate.article, occupied + useUnits);
      visit(index + 1, [
        ...result,
        {
          id: need.id,
          requested,
          supplied,
          status:
            supplied >= requested
              ? "covered"
              : supplied > 0
                ? "partial"
                : "missing",
          selected: candidate.article,
          additional: requested - supplied,
          mandatory: need.mandatory,
          path: [candidate.article],
        },
      ]);
      if (candidate.share) shared.set(key, oldShared);
      else if (occupied) dedicated.set(candidate.article, occupied);
      else dedicated.delete(candidate.article);
      if (!oldMode && supplied > 0) modes.delete(candidate.article);
    }
    if (hasUnknown)
      visit(index + 1, [
        ...result,
        {
          id: need.id,
          requested,
          supplied: 0,
          status: "clarify",
          additional: requested,
          mandatory: need.mandatory,
          path: [],
        },
      ]);
    else if (hasModeConflict && !hasCompatibleMode)
      visit(index + 1, [
        ...result,
        {
          id: need.id,
          requested,
          supplied: 0,
          status: "conflict",
          additional: requested,
          mandatory: need.mandatory,
          path: [],
        },
      ]);
  };
  visit(0, []);
  if (!searchComplete)
    best = best.map((row) => ({ ...row, searchComplete: false }));
  return best.sort(
    (a, b) =>
      requirements.findIndex((r) => r.id === a.id) -
      requirements.findIndex((r) => r.id === b.id),
  );
}
