export type NumericInterval = {
  min: number | null;
  max: number | null;
  minInclusive: boolean;
  maxInclusive: boolean;
};

export type CompatibilityObservation = {
  property: string;
  occurrence: string;
  value: number | boolean | string | string[] | NumericInterval;
  unit?: { id: string; quantity: string; factor: number; offset: number };
  source?: string;
  required?: boolean;
  group?: string;
  logic?: "and" | "or";
};

export type CompatibilityCriterion = {
  id: string;
  property: string;
  occurrence: string;
  operation:
    | "overlap"
    | "equal"
    | "minimum"
    | "maximum"
    | "sameBoolean"
    | "sameOption"
    | "sharedOption";
  expected?: number;
  unit?: { id: string; quantity: string; factor: number; offset: number };
  source?: string;
  required?: boolean;
  group?: string;
  logic?: "and" | "or";
};

export type CompatibilityDeclaration = {
  scope: string;
  outcome: "allow" | "exclude";
  source: string;
  safety: boolean;
};

export type CompatibilityDecision = {
  outcome: "compatible" | "conditional" | "incompatible";
  reason: string;
};

export type CompatibilityResult = {
  outcome:
    | "Compatible"
    | "Sous conditions"
    | "Incompatible"
    | "Indéterminé"
    | "En conflit";
  recommendationBlocked: boolean;
  criteria: {
    id: string;
    property: string;
    occurrence: string;
    state: "pass" | "fail" | "unknown";
    leftSource: string;
    rightSource: string;
    required: boolean;
    group: string;
  }[];
  declarations: CompatibilityDeclaration[];
  reason: string;
};

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

function number(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function validUnit(unit: {
  id: string;
  quantity: string;
  factor: number;
  offset: number;
}) {
  return (
    uuid.test(unit.id) &&
    uuid.test(unit.quantity) &&
    number(unit.factor) &&
    unit.factor > 0 &&
    number(unit.offset)
  );
}

function interval(
  value: CompatibilityObservation["value"],
): NumericInterval | null {
  if (number(value))
    return { min: value, max: value, minInclusive: true, maxInclusive: true };
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    (value.min === null || number(value.min)) &&
    (value.max === null || number(value.max)) &&
    typeof value.minInclusive === "boolean" &&
    typeof value.maxInclusive === "boolean" &&
    (value.min === null || value.max === null || value.min <= value.max) &&
    !(value.min === value.max && !(value.minInclusive && value.maxInclusive))
  )
    return value;
  return null;
}

function convertRange(
  value: NumericInterval,
  unit: CompatibilityObservation["unit"],
): NumericInterval | null {
  if (!unit) return value;
  if (!validUnit(unit)) return null;
  return {
    min: value.min === null ? null : value.min * unit.factor + unit.offset,
    max: value.max === null ? null : value.max * unit.factor + unit.offset,
    minInclusive: value.minInclusive,
    maxInclusive: value.maxInclusive,
  };
}

function overlaps(a: NumericInterval, b: NumericInterval) {
  if (a.max !== null && b.min !== null) {
    if (a.max < b.min) return false;
    if (a.max === b.min && !(a.maxInclusive && b.minInclusive)) return false;
  }
  if (b.max !== null && a.min !== null) {
    if (b.max < a.min) return false;
    if (b.max === a.min && !(b.maxInclusive && a.minInclusive)) return false;
  }
  return true;
}

function matches(
  criterion: CompatibilityCriterion,
  left: CompatibilityObservation,
  right: CompatibilityObservation,
): "pass" | "fail" | "unknown" {
  if (criterion.operation === "sameBoolean")
    return typeof left.value === "boolean" && typeof right.value === "boolean"
      ? left.value === right.value
        ? "pass"
        : "fail"
      : "unknown";
  if (criterion.operation === "sameOption")
    return typeof left.value === "string" && typeof right.value === "string"
      ? left.value === right.value
        ? "pass"
        : "fail"
      : "unknown";
  if (criterion.operation === "sharedOption") {
    const options = (value: CompatibilityObservation["value"]) =>
      typeof value === "string"
        ? [value]
        : Array.isArray(value) &&
            value.every((item) => typeof item === "string")
          ? value
          : null;
    const leftValues = options(left.value),
      rightValues = options(right.value);
    if (!leftValues || !rightValues) return "unknown";
    return leftValues.some((value) => rightValues.includes(value))
      ? "pass"
      : "fail";
  }
  const leftRange = interval(left.value),
    rightRange = interval(right.value);
  if (!leftRange || !rightRange) return "unknown";
  if (!!left.unit !== !!right.unit) return "unknown";
  const a = convertRange(leftRange, left.unit),
    b = convertRange(rightRange, right.unit);
  if (!a || !b) return "unknown";
  if (left.unit && right.unit && left.unit.quantity !== right.unit.quantity)
    return "unknown";
  if (criterion.operation === "overlap")
    return overlaps(a, b) ? "pass" : "fail";
  if (criterion.operation === "equal") {
    if (a.min === null || a.max === null || b.min === null || b.max === null)
      return "unknown";
    return Math.abs(a.min - b.min) <= 1e-9 &&
      Math.abs(a.max - b.max) <= 1e-9 &&
      a.minInclusive === b.minInclusive &&
      a.maxInclusive === b.maxInclusive
      ? "pass"
      : "fail";
  }
  if (
    !number(criterion.expected) ||
    !criterion.unit ||
    !validUnit(criterion.unit)
  )
    return "unknown";
  if (
    !left.unit ||
    !right.unit ||
    left.unit.quantity !== criterion.unit.quantity ||
    right.unit.quantity !== criterion.unit.quantity
  )
    return "unknown";
  const expected =
    criterion.expected * criterion.unit.factor + criterion.unit.offset;
  if (criterion.operation === "minimum") {
    if (a.min === null || b.min === null) return "unknown";
    return a.min >= expected && b.min >= expected ? "pass" : "fail";
  }
  if (a.max === null || b.max === null) return "unknown";
  return a.max <= expected && b.max <= expected ? "pass" : "fail";
}

export function assessCompatibility(input: {
  left: CompatibilityObservation[];
  right: CompatibilityObservation[];
  criteria: CompatibilityCriterion[];
  declarations?: CompatibilityDeclaration[];
  decision?: CompatibilityDecision;
}): CompatibilityResult {
  const declarations = input.declarations ?? [];
  if (
    !Array.isArray(input.left) ||
    !Array.isArray(input.right) ||
    input.left.length > 500 ||
    input.right.length > 500 ||
    !Array.isArray(input.criteria) ||
    input.criteria.length > 100 ||
    declarations.length > 100
  )
    throw Error("Invalid compatibility input");
  const validateObservation = (item: CompatibilityObservation) => {
    if (
      !item ||
      !uuid.test(item.property) ||
      !item.occurrence ||
      item.occurrence.length > 120 ||
      (item.unit && !validUnit(item.unit)) ||
      (typeof item.value === "string" && item.value.length > 1000) ||
      (Array.isArray(item.value) &&
        (item.value.length > 100 ||
          !item.value.every(
            (value) => typeof value === "string" && value.length <= 200,
          ))) ||
      (item.source !== undefined &&
        (typeof item.source !== "string" || item.source.length > 500))
    )
      throw Error("Invalid compatibility observation");
  };
  [...input.left, ...input.right].forEach(validateObservation);
  if (
    input.criteria.some(
      (criterion) =>
        !criterion ||
        ![
          "overlap",
          "equal",
          "minimum",
          "maximum",
          "sameBoolean",
          "sameOption",
          "sharedOption",
        ].includes(criterion.operation) ||
        !uuid.test(criterion.id) ||
        !uuid.test(criterion.property) ||
        !criterion.occurrence ||
        criterion.occurrence.length > 120 ||
        (criterion.required !== undefined &&
          typeof criterion.required !== "boolean") ||
        (criterion.group !== undefined &&
          (typeof criterion.group !== "string" ||
            !criterion.group ||
            criterion.group.length > 120)) ||
        (criterion.logic !== undefined &&
          !["and", "or"].includes(criterion.logic)) ||
        (criterion.unit && !validUnit(criterion.unit)) ||
        (criterion.source !== undefined &&
          (typeof criterion.source !== "string" ||
            criterion.source.length > 500)),
    ) ||
    declarations.some(
      (declaration) =>
        !declaration ||
        !declaration.scope ||
        declaration.scope.length > 120 ||
        !["allow", "exclude"].includes(declaration.outcome) ||
        typeof declaration.source !== "string" ||
        !declaration.source.trim() ||
        declaration.source.length > 500 ||
        typeof declaration.safety !== "boolean",
    )
  )
    throw Error("Invalid compatibility rule");
  if (
    input.decision &&
    (typeof input.decision.reason !== "string" ||
      !input.decision.reason.trim() ||
      input.decision.reason.length > 1000 ||
      !["compatible", "conditional", "incompatible"].includes(
        input.decision.outcome,
      ))
  )
    throw Error("Invalid compatibility decision");

  const find = (
    observations: CompatibilityObservation[],
    property: string,
    occurrence: string,
  ) =>
    observations.filter(
      (observation) =>
        observation.property === property &&
        observation.occurrence === occurrence,
    );
  const criteria = input.criteria.map((criterion) => {
    const left = find(input.left, criterion.property, criterion.occurrence),
      right = find(input.right, criterion.property, criterion.occurrence);
    const state =
      left.length !== 1 || right.length !== 1
        ? "unknown"
        : matches(criterion, left[0], right[0]);
    return {
      id: criterion.id,
      property: criterion.property,
      occurrence: criterion.occurrence,
      state,
      leftSource: left[0]?.source ?? criterion.source ?? "",
      rightSource: right[0]?.source ?? criterion.source ?? "",
      required: criterion.required ?? true,
      group: criterion.group || criterion.id,
      logic: criterion.logic ?? "and",
    } as const;
  });
  const grouped = new Map<string, typeof criteria>();
  for (const criterion of criteria)
    grouped.set(criterion.group, [
      ...(grouped.get(criterion.group) ?? []),
      criterion,
    ]);
  for (const group of grouped.values())
    if (new Set(group.map((item) => `${item.logic}/${item.required}`)).size > 1)
      throw Error("Inconsistent compatibility group");
  const groupStates = [...grouped.values()].map((group) => {
    const logic = group[0].logic;
    const state =
      logic === "or"
        ? group.some((item) => item.state === "pass")
          ? "pass"
          : group.every((item) => item.state === "fail")
            ? "fail"
            : "unknown"
        : group.some((item) => item.state === "fail")
          ? "fail"
          : group.some((item) => item.state === "unknown")
            ? "unknown"
            : "pass";
    return { state, required: group[0].required } as const;
  });
  const scopes = new Map<string, CompatibilityDeclaration[]>();
  for (const declaration of declarations)
    scopes.set(declaration.scope, [
      ...(scopes.get(declaration.scope) ?? []),
      declaration,
    ]);
  const contradictions = [...scopes.values()].filter(
    (group) => new Set(group.map((item) => item.outcome)).size > 1,
  );
  const safetyBlocked = declarations.some(
    (declaration) => declaration.safety && declaration.outcome === "exclude",
  );
  const blocked = safetyBlocked || contradictions.length > 0;
  const failed = groupStates.some(
    (item) => item.required && item.state === "fail",
  );
  const unknown =
    !groupStates.some((item) => item.required) ||
    groupStates.some((item) => item.required && item.state === "unknown");
  if (safetyBlocked)
    return {
      outcome: contradictions.length ? "En conflit" : "Incompatible",
      recommendationBlocked: true,
      criteria,
      declarations,
      reason: "Safety exclusion",
    };
  if (contradictions.length && !input.decision)
    return {
      outcome: "En conflit",
      recommendationBlocked: true,
      criteria,
      declarations,
      reason: "Conflicting declarations require a human decision",
    };
  if (contradictions.length && input.decision) {
    return {
      outcome:
        failed || input.decision.outcome === "incompatible"
          ? "Incompatible"
          : input.decision.outcome === "conditional"
            ? "Sous conditions"
            : unknown
              ? "Indéterminé"
              : "Compatible",
      recommendationBlocked:
        failed ||
        input.decision.outcome === "incompatible" ||
        (input.decision.outcome === "compatible" && unknown),
      criteria,
      declarations,
      reason: input.decision.reason,
    };
  }
  if (declarations.some((item) => item.outcome === "exclude"))
    return {
      outcome: "Incompatible",
      recommendationBlocked: true,
      criteria,
      declarations,
      reason: "Excluded by a declaration",
    };
  if (input.decision) {
    const incompatible = failed || input.decision.outcome === "incompatible";
    return {
      outcome: incompatible
        ? "Incompatible"
        : input.decision.outcome === "conditional"
          ? "Sous conditions"
          : unknown
            ? "Indéterminé"
            : "Compatible",
      recommendationBlocked:
        incompatible || (input.decision.outcome === "compatible" && unknown),
      criteria,
      declarations,
      reason: input.decision.reason,
    };
  }
  return {
    outcome: failed ? "Incompatible" : unknown ? "Indéterminé" : "Compatible",
    recommendationBlocked: blocked || failed || unknown,
    criteria,
    declarations,
    reason: failed
      ? "A required criterion failed"
      : unknown
        ? "A required criterion is unknown"
        : "All criteria passed",
  };
}
