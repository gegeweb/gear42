import type { Directory } from "./directory";
import type { Definition } from "./dictionary";
import { selectable } from "./dictionary";
import { fieldIds } from "./presentation";

export const settings = [
  "group",
  "position",
  "requirement",
  "unit",
  "minimum",
  "maximum",
  "kpi",
] as const;
export type Setting = (typeof settings)[number];
export type Settings = {
  group: string;
  position: number;
  requirement: "required" | "expected" | "optional" | "na";
  unit: string;
  minimum: number;
  maximum: number | null;
  kpi: boolean;
};
export type Rule = {
  property: string;
  mode: "add" | "override" | "exclude";
  settings: Partial<Settings>;
  reinstate?: string;
};
export type ScopedRule = Rule & { family: string; article: string };
export type RuleEdit = {
  section: "rule";
  catalog: string;
  token: string;
  family: string;
  property: string;
  rule: Rule | null;
  confirmed: boolean;
};
export type DraftRules = {
  token: string;
  changes: Record<string, Rule | null>;
};
export type Fact = {
  managed?:boolean;
  article: string;
  property: string;
  option: string;
  incomplete: boolean;
};
export type Subject = {
  id: string;
  impedance: number | null;
  net_kg: number | null;
};
export type Effective = {
  property: Definition;
  state: "active" | "excluded" | "outside" | "archived";
  values: Settings;
  origins: Record<Setting, string>;
  familyRequirement: Settings["requirement"];
  local?: Rule;
  count: number;
  issues: string[];
  suspended: boolean;
  suspendedLimit?: "minimum" | "maximum";
  weakened: boolean;
  needsDecision: boolean;
};
export function ancestors(dir: Directory, family: string) {
  const seen = new Set<string>();
  while (family) {
    if (seen.has(family)) throw Error("Cyclic family");
    seen.add(family);
    const f = dir.family.find((r) => r.id === family);
    if (!f) throw Error("Unknown family");
    family = f.parent;
  }
  return [...seen].reverse();
}
export function localRules(dir: Directory, article: string) {
  return dir.rules
    .filter((r) => r.article === article)
    .map(({ family, article, ...rule }) => rule);
}
export function resolveRules(
  dir: Directory,
  subject: Subject,
  family: string,
  changes: DraftRules["changes"] = {},
) {
  const lineage = ["", ...ancestors(dir, family)];
  const rules = dir.rules
    .filter((r) => !r.article && lineage.includes(r.family))
    .sort((a, b) => lineage.indexOf(a.family) - lineage.indexOf(b.family));
  const locals = new Map(
    localRules(dir, subject.id).map((r) => [r.property, r]),
  );
  for (const [id, r] of Object.entries(changes))
    if (r) locals.set(id, r);
    else locals.delete(id);
  const result: Effective[] = [];
  for (const p of dir.dictionary.filter((p) => p.category === "property")) {
    const local = locals.get(p.id);
    const facts = dir.facts.filter(
      (f) => f.article === subject.id && f.property === p.id,
    );
    const count =
      p.id === fieldIds.impedance
        ? Number(subject.impedance !== null)
        : p.id === fieldIds.net_kg
          ? Number(subject.net_kg !== null)
          : facts.length;
    const inherited = rules.filter((r) => r.property === p.id);
    if (!inherited.length && !local && !count) continue;
    if (p.id === fieldIds.net_kg && !local && !inherited.length) continue;
    const values: Settings = {
      group: p.group,
      position: 0,
      requirement: "optional",
      unit:
        dir.units.find((u) => u.quantity === p.quantity && u.reference)?.id ??
        "",
      minimum: 0,
      maximum: p.multiple ? null : 1,
      kpi: false,
    };
    const origins = Object.fromEntries(settings.map((k) => [k, ""])) as Record<
      Setting,
      string
    >;
    let active = false,
      excluded = false;
    function apply(rule: Rule, scope: string) {
      if (rule.mode === "exclude") {
        active = false;
        excluded = true;
        return;
      }
      if (rule.mode === "add") {
        active = true;
        excluded = false;
      }
      if (!active) return;
      for (const key of settings)
        if (rule.settings[key] !== undefined) {
          Object.assign(values, { [key]: rule.settings[key] });
          origins[key] = scope;
        }
    }
    for (const rule of inherited) apply(rule, rule.family);
    const familyRequirement = values.requirement;
    const needsDecision =
      !!local && local.mode === "add" && excluded && local.reinstate !== family;
    const suspended =
      !!local && ((local.mode === "override" && !active) || needsDecision);
    let suspendedLimit: Effective["suspendedLimit"];
    if (local && !suspended) {
      const overrides = { ...local.settings };
      if (
        overrides.minimum !== undefined &&
        overrides.maximum === undefined &&
        values.maximum !== null &&
        overrides.minimum > values.maximum
      )
        suspendedLimit = "minimum";
      if (
        overrides.maximum != null &&
        overrides.minimum === undefined &&
        overrides.maximum < values.minimum
      )
        suspendedLimit = "maximum";
      if (suspendedLimit) delete overrides[suspendedLimit];
      apply({ ...local, settings: overrides }, subject.id);
    }
    const state = p.archived
      ? "archived"
      : excluded
        ? "excluded"
        : active
          ? "active"
          : "outside";
    const issues: string[] = [];
    if (state === "active" && values.requirement !== "na") {
      if (!count && values.requirement === "required") issues.push("missing");
      if (count && count < values.minimum) issues.push("minimum");
      if (values.maximum !== null && count > values.maximum)
        issues.push("maximum");
      if (values.maximum !== null && values.minimum > values.maximum)
        issues.push("limits");
      if (facts.some((f) => f.incomplete)) issues.push("incomplete");
      if (
        facts.some(
          (f) =>
            f.option &&
            !selectable(
              dir.dictionary.find((o) => o.id === f.option)!,
              p.id,
              family,
              { directory: dir },
            ),
        )
      )
        issues.push("option");
    }
    result.push({
      property: p,
      state,
      values,
      origins,
      familyRequirement,
      local,
      count,
      issues,
      suspended,
      suspendedLimit,
      needsDecision,
      weakened:
        state === "active" &&
        familyRequirement === "required" &&
        values.requirement !== "required",
    });
  }
  return result.sort(
    (a, b) =>
      a.values.position - b.values.position ||
      a.property.id.localeCompare(b.property.id),
  );
}
export function effectiveSnapshot(rows: Effective[]) {
  return rows.map(
    ({
      property,
      state,
      values,
      origins,
      familyRequirement,
      local,
      issues,
      suspended,
      suspendedLimit,
      needsDecision,
    }) => ({
      property: property.id,
      state,
      values,
      origins,
      familyRequirement,
      local,
      issues,
      suspended,
      suspendedLimit,
      needsDecision,
    }),
  );
}

export function needsRuleReview(before: Effective[], after: Effective[]) {
  const relevant = (rows: Effective[]) =>
    rows
      .map((r) => [r.property.id, r.state, r.values.requirement, r.issues])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  return JSON.stringify(relevant(before)) !== JSON.stringify(relevant(after));
}
