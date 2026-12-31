import { copyRow } from "./answers";
import { writeAnswers } from "./answer-store";
import { writeImpedance } from "./technical-store";
import { randomUUID } from "node:crypto";
import type { DatabaseSync as DB } from "node:sqlite";
import type { ArticleAction, NewArticle } from "./service";
import { articles, kinds, record } from "./identification";
import { generate } from "./directory";
import { readPresentation, writePresentation } from "./presentation-store";

function create(db: DB, request: NewArticle, batch: string) {
  if (
    typeof request.automatic !== "boolean" ||
    (request.source && !Array.isArray(request.source.copy))
  )
    throw Error("Invalid creation request");
  const source = request.source
    ? articles(db, request.source.id)[0]
    : undefined;
  if (
    request.source &&
    (!source || source.revision !== request.source.revision)
  )
    throw Error("Stale source");
  const name = request.name.trim(),
    model = request.model.trim();
  if (
    !name ||
    name.length > 120 ||
    !Number.isInteger(request.kind) ||
    !kinds[request.kind]
  )
    throw Error("Invalid article");
  const family = db
    .prepare("SELECT short_code FROM family WHERE id=?")
    .get(request.family);
  const brand = request.brand
    ? db.prepare("SELECT short_code FROM brand WHERE id=?").get(request.brand)
    : null;
  if (!family || (request.brand && !brand))
    throw Error("Unknown directory entry");
  const seq = db
    .prepare(
      "UPDATE catalog SET next_ref=next_ref+1 WHERE singleton=1 RETURNING next_ref-1 n,code_mask",
    )
    .get()!;
  const n = Number(seq.n);
  if (!Number.isSafeInteger(n + 1)) throw Error("Invalid sequence");
  const code = request.code.trim().normalize("NFC");
  if (
    !code ||
    db.prepare("SELECT 1 FROM article_code WHERE code_key=?").get(code)
  )
    throw Error("Reserved code");
  if (
    request.automatic &&
    generate(String(seq.code_mask), {
      ref: String(n).padStart(6, "0"),
      brand: String(brand?.short_code ?? ""),
      family: String(family.short_code ?? ""),
      model,
    }) !== code
  )
    throw Error("Preview changed");
  const id = randomUUID();
  db.prepare(
    "INSERT INTO article(id,internal_ref,code_key,name,model,brand_id,family_id,kind) VALUES(?,?,?,?,?,?,?,?)",
  ).run(
    id,
    n,
    code,
    name,
    model || null,
    request.brand || null,
    request.family,
    kinds[request.kind],
  );
  db.prepare("INSERT INTO article_code VALUES(?,?,?)").run(code, id, code);
  if (source && request.source) {
    const copy = request.source.copy;
    if (copy.includes("translation") && source.identification.translation)
      db.prepare("INSERT INTO name_translation VALUES(?,'en',?,1,0)").run(
        id,
        source.identification.translation,
      );
    if (copy.includes("classification")) {
      db.prepare(
        "INSERT INTO secondary_family SELECT ?,family_id FROM secondary_family WHERE article_id=? AND family_id<>?",
      ).run(id, source.id, request.family);
      db.prepare(
        "INSERT INTO article_keyword SELECT ?,keyword_id FROM article_keyword WHERE article_id=?",
      ).run(id, source.id);
    }
    if (
      copy.includes("measures") &&
      request.kind !== 4 &&
      source.identification.kind !== 4
    ) {
      writeImpedance(db, id, source.impedance, source.impedanceInput);
      db.prepare(
        "INSERT INTO article_measure(article_id,net_kg,width_mm,height_mm,depth_mm,distributed_reason) SELECT ?,net_kg,width_mm,height_mm,depth_mm,CASE WHEN ?=3 THEN distributed_reason END FROM article_measure WHERE article_id=?",
      ).run(id, request.kind, source.id);
    }
    const occurrences = new Map<string, string>();
    if (copy.includes("technical")) {
      writeAnswers(
        db,
        id,
        (source.answers ?? []).map((r) => {
          const row = copyRow(r, randomUUID);
          occurrences.set(r.id, row.id);
          return row;
        }),
      );
      for (const rule of db
        .prepare("SELECT * FROM property_rule WHERE article_id=?")
        .all(source.id)) {
        const key = randomUUID();
        db.prepare("INSERT INTO property_rule VALUES(?,?,NULL,?,?)").run(
          key,
          rule.property_id,
          id,
          rule.mode,
        );
        db.prepare(
          "INSERT INTO rule_setting SELECT ?,property_id,version,setting,reset,group_id,unit_id,requirement,position,kpi FROM rule_setting WHERE rule_id=?",
        ).run(key, rule.id);
        db.prepare(
          "INSERT INTO rule_limits SELECT ?,minimum,maximum,unlimited,reinstated_family FROM rule_limits WHERE rule_id=?",
        ).run(key, rule.id);
      }
    }
    const old = source.presentation;
    if (
      old.unsupported &&
      copy.some((k) => ["short", "detail", "note"].includes(k))
    )
      throw Error("Unsupported document");
    const value = readPresentation(db, id);
    for (const key of ["short", "detail"] as const)
      if (copy.includes(key)) {
        Object.assign(value[key], {
          fr: old[key].fr,
          en: old[key].en,
          confirmed: false,
          bind: !!old[key].en,
        });
      }
    if (copy.includes("detail") && occurrences.size) {
      for (const lang of ["fr", "en"] as const) {
        const doc = value.detail[lang];
        if (doc)
          value.detail[lang] = JSON.parse(
            JSON.stringify(doc, (key, v) =>
              key === "selection" ? (occurrences.get(v) ?? v) : v,
            ),
          );
      }
    }
    if (copy.includes("note")) value.note = old.note;
    if (copy.includes("uses"))
      value.uses = old.uses.map((u) =>
        u.shared
          ? u
          : {
              id: randomUUID(),
              shared: false,
              label: {
                ...u.label,
                revision: 0,
                sourceRevision: 0,
                confirmed: false,
                bind: !!u.label.en,
              },
            },
      );
    writePresentation(db, id, 1, readPresentation(db, id), { value });
  }
  record(
    db,
    articles(db, id)[0],
    batch,
    source ? "duplicate" : "create",
    undefined,
    undefined,
    request.automatic,
    { duplicate: request.source, csvBatchId: request.csvBatchId },
  );
  return id;
}
export function applyArticleAction(
  db: DB,
  action: ArticleAction,
  externalTransaction = false,
) {
  if (!externalTransaction) db.exec("BEGIN IMMEDIATE");
  try {
    const batch = randomUUID();
    let created: string | undefined;
    if (action.type === "create") created = create(db, action, batch);
    else {
      if (
        action.type !== "archive" ||
        typeof action.archived !== "boolean" ||
        !action.items.length
      )
        throw Error("Invalid action");
      const at = action.archived ? new Date().toISOString() : null;
      const update = db.prepare(
        "UPDATE article SET archived_at=?,revision=revision+1 WHERE id=? AND revision=?",
      );
      for (const item of action.items) {
        const before = articles(db, item.id)[0];
        if (!before || before.revision !== item.revision)
          throw Error("Stale article");
        if (before.identification.archived === action.archived) continue;
        if (update.run(at, item.id, item.revision).changes !== 1)
          throw Error("Stale article");
        record(
          db,
          articles(db, item.id)[0],
          batch,
          action.archived ? "archive" : "unarchive",
          before,
        );
      }
    }
    if (!externalTransaction) db.exec("COMMIT");
    return created;
  } catch (error) {
    if (!externalTransaction && db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}
