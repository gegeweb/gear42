import { randomUUID } from "node:crypto";
import type { DatabaseSync as DB } from "node:sqlite";
import type { Directory } from "./directory";
import {
  settings,
  type Fact,
  type Rule,
  type ScopedRule,
} from "./nomenclature";

export function readRules(db: DB) {
  const rows = new Map<string, ScopedRule>();
  for (const r of db
    .prepare(
      `SELECT p.*,b.minimum,b.maximum,b.unlimited,b.reinstated_family
 FROM property_rule p LEFT JOIN rule_limits b ON b.rule_id=p.id ORDER BY p.id`,
    )
    .all()) {
    const rule: ScopedRule = {
      property: String(r.property_id),
      family: String(r.family_id ?? ""),
      article: String(r.article_id ?? ""),
      mode: r.mode as Rule["mode"],
      settings: {},
    };
    if (r.minimum !== null) rule.settings.minimum = Number(r.minimum);
    if (r.maximum !== null || r.unlimited)
      rule.settings.maximum = r.unlimited ? null : Number(r.maximum);
    if (r.reinstated_family) rule.reinstate = String(r.reinstated_family);
    rows.set(String(r.id), rule);
  }
  for (const r of db
    .prepare("SELECT * FROM rule_setting ORDER BY rule_id,setting")
    .all()) {
    if (r.reset) continue;
    const values = rows.get(String(r.rule_id))!.settings;
    const value =
      r.kpi === null
        ? (r.group_id ?? r.unit_id ?? r.requirement ?? r.position)
        : Boolean(r.kpi);
    Object.assign(values, { [String(r.setting)]: value });
  }
  return [...rows.values()];
}
export function readFacts(db: DB): Fact[] {
  return db
    .prepare(
      `SELECT o.article_id article,o.property_id property,r.occurrence_id IS NOT NULL managed,coalesce(v.effective_id,'') option,
 (r.occurrence_id IS NULL AND (c.id IS NULL OR (c.kind='choice' AND v.cell_id IS NULL) OR (c.kind IN ('integer','decimal') AND n.cell_id IS NULL))) incomplete
 FROM property_occurrence o LEFT JOIN answer_row r ON r.occurrence_id=o.id LEFT JOIN property_cell c ON c.occurrence_id=o.id
 LEFT JOIN resolved_choice v ON v.cell_id=c.id LEFT JOIN numeric_value n ON n.cell_id=c.id ORDER BY o.id`,
    )
    .all()
    .map((row) => ({ ...row, incomplete: !!row.incomplete }) as Fact);
}

export function storeRule(
  db: DB,
  dir: Directory,
  property: string,
  rule: Rule | null,
  scope: { family: string } | { article: string; target: string },
) {
  const family = "family" in scope ? scope.family : null,
    article = "article" in scope ? scope.article : null;
  if (!family && !article) throw Error("Missing rule scope");
  const old = db
    .prepare(
      "SELECT id FROM property_rule WHERE property_id=? AND family_id IS ? AND article_id IS ?",
    )
    .get(property, family, article);
  const id = old ? String(old.id) : randomUUID();
  if (old) {
    db.prepare("DELETE FROM rule_setting WHERE rule_id=?").run(id);
    db.prepare("DELETE FROM rule_limits WHERE rule_id=?").run(id);
  }
  if (rule === null) {
    if (old) db.prepare("DELETE FROM property_rule WHERE id=?").run(id);
    return;
  }
  const p = dir.dictionary.find(
    (r) => r.category === "property" && r.id === property,
  );
  const s = rule.settings;
  if (
    !p ||
    p.archived ||
    rule.property !== property ||
    !["add", "override", "exclude"].includes(rule.mode) ||
    !s ||
    Object.keys(s).some((k) => !settings.some((key) => key === k)) ||
    (rule.mode === "exclude" && Object.keys(s).length) ||
    (rule.reinstate &&
      (!("target" in scope) ||
        rule.reinstate !== scope.target ||
        rule.mode !== "add"))
  )
    throw Error("Invalid rule");
  for (const n of [s.position, s.minimum, s.maximum])
    if (n !== undefined && n !== null && (!Number.isSafeInteger(n) || n < 0))
      throw Error("Invalid limit");
  if (
    s.minimum === null ||
    s.position === null ||
    (!p.multiple && (s.minimum !== undefined || s.maximum !== undefined)) ||
    (s.kpi !== undefined && typeof s.kpi !== "boolean")
  )
    throw Error("Invalid setting");
  if (old)
    db.prepare("UPDATE property_rule SET mode=? WHERE id=?").run(rule.mode, id);
  else
    db.prepare("INSERT INTO property_rule VALUES(?,?,?,?,?)").run(
      id,
      property,
      family,
      article,
      rule.mode,
    );
  db.prepare("INSERT INTO rule_limits VALUES(?,?,?,?,?)").run(
    id,
    s.minimum ?? null,
    s.maximum ?? null,
    Number(s.maximum === null),
    rule.reinstate ?? null,
  );
  const version = Number(
    db
      .prepare(
        "SELECT max(version) v FROM property_version WHERE property_id=?",
      )
      .get(property)!.v,
  );
  if (s.unit !== undefined) {
    if (!dir.units.some((u) => u.id === s.unit && u.quantity === p.quantity))
      throw Error("Incompatible display unit");
    db.prepare("INSERT OR IGNORE INTO property_unit VALUES(?,?,?,?)").run(
      property,
      version,
      p.quantity,
      s.unit,
    );
  }
  const insert = db.prepare(
    "INSERT INTO rule_setting VALUES(?,?,?,?,0,?,?,?,?,?)",
  );
  for (const key of [
    "group",
    "unit",
    "requirement",
    "position",
    "kpi",
  ] as const)
    if (s[key] !== undefined)
      insert.run(
        id,
        property,
        version,
        key,
        key === "group" ? s.group! : null,
        key === "unit" ? s.unit! : null,
        key === "requirement" ? s.requirement! : null,
        key === "position" ? s.position! : null,
        key === "kpi" ? Number(s.kpi) : null,
      );
}
