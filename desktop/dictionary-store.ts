import { checkGraph } from "./calculations";
import { checkPolicy } from "./answers";
import { checkLimits, forms, type Form } from "./measures";
import type { DatabaseSync as DB } from "node:sqlite";
import { randomUUID } from "node:crypto";
import type { Directory } from "./directory";
import {
  categories,
  emptyDefinition,
  impact,
  kinds,
  reserved,
  type Category,
  type Definition,
  type DictionaryEdit,
} from "./dictionary";
import { articles } from "./identification";

export function readDictionary(db: DB) {
  const rows: Definition[] = [];
  function read(category: Category, sql: string) {
    const key = category + "_id";
    const labels =
      category === "property" || category === "group"
        ? category + "_label"
        : "dictionary_label";
    for (const row of db
      .prepare(
        `SELECT t.*,f.label name,coalesce(e.label,'') en,coalesce(e.state,'current') state
   FROM (${sql}) t JOIN ${labels} f ON f.${key}=t.id AND f.locale='fr'
   LEFT JOIN ${labels} e ON e.${key}=t.id AND e.locale='en' ORDER BY f.label,t.id`,
      )
      .all()) {
      const item = { ...emptyDefinition(category), ...row } as Definition;
      for (const flag of [
        "delta",
        "multiple",
        "translatable",
        "extensible",
        "archived",
      ] as const)
        item[flag] = Boolean(item[flag]);
      rows.push(item);
    }
  }
  read("group", "SELECT id,position FROM property_group");
  read(
    "property",
    `SELECT p.id,p.kind,p.archived_at IS NOT NULL archived,d.code,coalesce(d.group_id,'') "group",
   v.multiple,v.translatable,coalesce(n.form,v.numeric_form,'single') form,coalesce(v.quantity_id,'') quantity,coalesce(n.delta,0) delta,coalesce(n.minimum,'') min,coalesce(n.maximum,'') max,coalesce(n.digits,6) digits,coalesce(l.list_id,'') list
   FROM technical_property p JOIN property_details d ON d.property_id=p.id
   JOIN property_version v ON v.property_id=p.id AND v.version=(SELECT max(version) FROM property_version WHERE property_id=p.id)
   LEFT JOIN numeric_policy n ON n.property_id=p.id AND n.version=v.version
   LEFT JOIN property_list l ON l.property_id=p.id AND l.version=v.version`,
  );
  read("list", "SELECT id,code,extensible,archived,position FROM value_list");
  read(
    "option",
    "SELECT id,code,list_id list,archived,position,coalesce(merged_into,'') merged FROM list_option",
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const r of db
    .prepare(
      "SELECT property_id,policy FROM definition_policy ORDER BY revision",
    )
    .all())
    byId.get(String(r.property_id))!.policy = JSON.parse(String(r.policy));
  for (const r of db
    .prepare(
      "SELECT coalesce(option_id,property_id,list_id) id,locale,alias FROM dictionary_alias ORDER BY rowid",
    )
    .all()) {
    const e = byId.get(String(r.id))!;
    const key = r.locale === "fr" ? "aliases" : "aliasesEn";
    e[key] = [e[key], r.alias].filter(Boolean).join(", ");
  }
  for (const r of db
    .prepare("SELECT * FROM option_exclusion ORDER BY rowid")
    .all()) {
    const e = byId.get(String(r.option_id))!;
    if (r.property_id) e.excludedProperties.push(String(r.property_id));
    if (r.family_id) e.excludedFamilies.push(String(r.family_id));
  }
  for (const r of db
    .prepare(
      "SELECT property_id,article_id FROM property_occurrence UNION SELECT c.property_id,o.article_id FROM answer_cell c JOIN property_occurrence o ON o.id=c.occurrence_id ORDER BY article_id",
    )
    .all()) {
    byId.get(String(r.property_id))?.articles.push(String(r.article_id));
  }
  return rows;
}

function clean(s: string) {
  return s.trim().normalize("NFC");
}
function aliases(s: string) {
  return [...new Set(s.split(",").map(clean).filter(Boolean))];
}
export function writeDictionary(db: DB, edit: DictionaryEdit, dir: Directory) {
  const e = edit.entry,
    cat = e.category,
    rows = dir.dictionary;
  if (!categories.includes(cat)) throw Error("Invalid category");
  const old = rows.find((r) => r.category === cat && r.id === e.id);
  if ((e.id && !old && !edit.fromEnrichment) || old?.merged)
    throw Error("Unknown or merged entry");
  const id = e.id || randomUUID(),
    name = clean(e.name),
    en = clean(e.en),
    code = clean(e.code);
  const peers = rows.filter(
    (r) =>
      r.category === cat &&
      r.id !== id &&
      (cat !== "option" || r.list === e.list),
  );
  if (
    !name ||
    !Number.isSafeInteger(e.position) ||
    e.position < 0 ||
    typeof e.archived !== "boolean" ||
    (cat !== "group" && !code) ||
    peers.some(
      (r) =>
        r.name.toLowerCase() === name.toLowerCase() ||
        (code && r.code.toLowerCase() === code.toLowerCase()),
    )
  )
    throw Error("Invalid or duplicate entry");
  if (
    edit.fromSheet &&
    (cat !== "option" ||
      old ||
      e.archived ||
      e.merged ||
      !edit.confirmed ||
      e.excludedProperties.length ||
      e.excludedFamilies.length ||
      !rows.some(
        (r) =>
          r.category === "list" &&
          r.id === e.list &&
          r.extensible &&
          !r.archived,
      ))
  )
    throw Error("Closed list");
  const related = old
    ? impact(old, { directory: dir, articles: articles(db) })
    : undefined;
  if (old && !edit.confirmed) throw Error("Confirmation required");
  const run = (sql: string, ...args: (string | number | null)[]) =>
    db.prepare(sql).run(...args);
  if (cat === "group") {
    run(
      "INSERT INTO property_group VALUES(?,?) ON CONFLICT(id) DO UPDATE SET position=excluded.position",
      id,
      e.position,
    );
  } else if (cat === "property") {
    if (
      !kinds.includes(e.kind) ||
      typeof e.multiple !== "boolean" ||
      typeof e.translatable !== "boolean" ||
      (e.kind !== "text" && e.translatable) ||
      (e.kind === "choice") !== Boolean(e.list)
    )
      throw Error("Incompatible definition");
    checkPolicy(e, dir);
    const f = e.policy.formula,
      prior = old?.policy.formula;
    if (prior && old?.articles.length && (!f || !f.allowOverride))
      throw Error("Overrides in use");
    if (f) {
      if (reserved(id) || (!prior && old?.articles.length))
        throw Error("Values already stored");
      const version = prior?.version ?? 0;
      f.version = version;
      if (JSON.stringify(prior) !== JSON.stringify(f)) f.version++;
    }
    for (const role of e.policy.roles) {
      const previous = old?.policy.roles.find((r) => r.id === role.id);
      if (role.expression)
        role.version =
          (previous?.version ?? 0) +
          Number(
            JSON.stringify(previous?.expression) !==
              JSON.stringify(role.expression),
          );
      if (old?.articles.length && !!role.expression !== !!previous?.expression)
        throw Error("Role in use");
    }
    const structure = (roles: typeof e.policy.roles) =>
      roles.map(({ expression, version, ...rest }) => rest);
    checkGraph({
      ...dir,
      dictionary: [...dir.dictionary.filter((p) => p.id !== id), { ...e, id }],
    });
    if (
      old &&
      old.articles.length &&
      JSON.stringify(structure(old.policy.roles)) !==
        JSON.stringify(structure(e.policy.roles))
    )
      throw Error("Roles in use");
    const numeric = e.kind === "integer" || e.kind === "decimal";
    if (numeric) {
      if (
        !forms.includes(e.form as Form) &&
        !(old?.form === "comparison" && e.form === "comparison")
      )
        throw Error("Invalid form");
      const ref = dir.units.find(
        (u) => u.reference && u.quantity === e.quantity,
      );
      if (
        (e.quantity && !ref) ||
        typeof e.delta !== "boolean" ||
        (e.delta && ref?.mode !== "temperature")
      )
        throw Error("Invalid quantity");
      checkLimits(e);
    } else if (e.form !== "single" || e.quantity || e.delta || e.min || e.max)
      throw Error("Invalid form");
    const changed =
      !old ||
      old.multiple !== e.multiple ||
      old.translatable !== e.translatable ||
      old.form !== e.form ||
      old.quantity !== e.quantity ||
      old.delta !== e.delta ||
      old.min !== e.min ||
      old.max !== e.max ||
      old.digits !== e.digits ||
      old.list !== e.list;
    if (
      old &&
      (old.kind !== e.kind ||
        (changed &&
          (reserved(id) ||
            dir.rules.some((r) => r.property === id) ||
            related!.articles.length ||
            rows.some((r) => r.excludedProperties.includes(id)))) ||
        (reserved(id) && (e.archived || old.group !== e.group)))
    )
      throw Error("Protected definition");
    if (
      e.list &&
      old?.list !== e.list &&
      !rows.some((r) => r.category === "list" && r.id === e.list && !r.archived)
    )
      throw Error("Unavailable list");
    if (!old)
      run(
        "INSERT INTO technical_property VALUES(?,?,'technical',NULL)",
        id,
        e.kind,
      );
    if (e.archived !== Boolean(old?.archived))
      run(
        "UPDATE technical_property SET archived_at=? WHERE id=?",
        e.archived ? new Date().toISOString() : null,
        id,
      );
    run(
      "INSERT INTO property_details VALUES(?,?,?) ON CONFLICT(property_id) DO UPDATE SET code=excluded.code,group_id=excluded.group_id",
      id,
      code,
      e.group || null,
    );
    if (changed) {
      const version = Number(
        db
          .prepare(
            "SELECT coalesce(max(version),0)+1 n FROM property_version WHERE property_id=?",
          )
          .get(id)!.n,
      );
      run(
        "INSERT INTO property_version(property_id,version,kind,storage,multiple,translatable,numeric_form,quantity_id,display_precision) VALUES(?,?,?,'technical',?,?,?,?,?)",
        id,
        version,
        e.kind,
        +e.multiple,
        +e.translatable,
        numeric
          ? ["approx", "strict", "inclusive"].includes(e.form)
            ? "comparison"
            : e.form
          : null,
        e.quantity || null,
        numeric ? e.digits : null,
      );
      if (numeric) {
        run(
          "INSERT INTO numeric_policy VALUES(?,?,?,?,?,?,?)",
          id,
          version,
          e.form,
          +e.delta,
          e.min || null,
          e.max || null,
          e.digits,
        );
        if (e.quantity)
          run(
            "INSERT INTO property_unit SELECT ?,?,quantity_id,id FROM unit WHERE quantity_id=?",
            id,
            version,
            e.quantity,
          );
      }
      if (e.list)
        run("INSERT INTO property_list VALUES(?,?,?)", id, version, e.list);
    }
    if (!old || JSON.stringify(old.policy) !== JSON.stringify(e.policy))
      run(
        "INSERT INTO definition_policy SELECT ?,coalesce(max(revision),0)+1,? FROM definition_policy WHERE property_id=?",
        id,
        JSON.stringify(e.policy),
        id,
      );
  } else if (cat === "list") {
    if (typeof e.extensible !== "boolean") throw Error("Invalid list");
    run(
      "INSERT INTO value_list VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET code=excluded.code,extensible=excluded.extensible,position=excluded.position,archived=excluded.archived",
      id,
      code,
      +e.extensible,
      e.position,
      +e.archived,
    );
  } else {
    if (
      (old && old.list !== e.list) ||
      !rows.some((r) => r.category === "list" && r.id === e.list && !r.archived)
    )
      throw Error("Unavailable list");
    if (e.merged) {
      if (
        !old ||
        e.merged === id ||
        !peers.some((r) => r.id === e.merged && !r.archived)
      )
        throw Error("Invalid merge");
      run(
        "UPDATE list_option SET merged_into=? WHERE merged_into=?",
        e.merged,
        id,
      );
    }
    run(
      "INSERT INTO list_option VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET code=excluded.code,position=excluded.position,archived=excluded.archived,merged_into=excluded.merged_into",
      id,
      e.list,
      code,
      e.position,
      Number(e.archived || !!e.merged),
      e.merged || null,
    );
    run("DELETE FROM option_exclusion WHERE option_id=?", id);
    for (const family of e.excludedFamilies)
      run(
        "INSERT INTO option_exclusion(id,list_id,option_id,family_id) VALUES(?,?,?,?)",
        randomUUID(),
        e.list,
        id,
        family,
      );
    for (const property of e.excludedProperties)
      run(
        "INSERT INTO option_exclusion(id,list_id,option_id,property_id,version) VALUES(?,?,?,?,(SELECT max(version) FROM property_version WHERE property_id=?))",
        randomUUID(),
        e.list,
        id,
        property,
        property,
      );
  }
  const key = cat + "_id",
    table =
      cat === "property" || cat === "group"
        ? cat + "_label"
        : "dictionary_label";
  run(`DELETE FROM ${table} WHERE ${key}=? AND locale IN ('fr','en')`, id);
  const insert = `INSERT INTO ${table}(${key},locale,label,state) VALUES(?,?,?,?)`;
  run(insert, id, "fr", name, "current");
  if (en)
    run(
      insert,
      id,
      "en",
      en,
      old && old.name !== name && old.en === en ? "outdated" : e.state,
    );
  if (cat !== "group") {
    run(`DELETE FROM dictionary_alias WHERE ${key}=?`, id);
    for (const [locale, text] of [
      ["fr", e.aliases],
      ["en", e.aliasesEn],
    ])
      for (const alias of aliases(text))
        run(
          `INSERT INTO dictionary_alias(id,${key},locale,alias) VALUES(?,?,?,?)`,
          randomUUID(),
          id,
          locale,
          alias,
        );
  }
}
