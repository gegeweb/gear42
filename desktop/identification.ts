import { checkDecisions } from "./excerpt";
import { readPhoto, storePhoto, type Asset } from "./image-store";
import { guardDerivedLocks } from "./calculations";
import { assess } from "./calculations";
import { guardValues } from "./provenance";
import { storeEvidence } from "./answer-store";
import { readAnswers, writeAnswers } from "./answer-store";
import { checkAnswers, checkRestoredAnswers } from "./answers";
import { storeRule, readRules } from "./rule-store";
import { effectiveSnapshot, needsRuleReview } from "./nomenclature";
import { impedanceIdentity, writeImpedance } from "./technical-store";
import { tokens as searchTokens } from "./search";
import { createHash } from "node:crypto";
import { differences, equal, value, type Restore } from "./history";
import { restoreDraft } from "./journal";
import { checkInput } from "./validation";
import { uuid } from "./presentation";
import {
  readPresentation,
  writePresentation,
  legacyText,
} from "./presentation-store";
import { generate } from "./directory";
import { writeDictionary } from "./dictionary-store";
import { randomUUID } from "node:crypto";
import type { DatabaseSync as DB } from "node:sqlite";
import type { Details, Identification, Snapshot } from "./service";
import { validateLogisticsProfile } from "./logistics";
import { validatePlannerProfile } from "./planner";

export const kinds = [
  "equipment",
  "accessory",
  "packaging",
  "kit",
  "intangible",
];
const reviews = ["draft", "pending_review", "validated"];
const statuses = [
  "unknown",
  "announced",
  "in_production",
  "end_of_life",
  "discontinued",
];
export const keywords = [
  ["generic", "Générique", "Generic"],
  ["in_house", "Fabrication interne", "In-house fabrication"],
];
export function keyword(db: DB, index: number) {
  const [key, fr, en] = keywords[index];
  const existing = db
    .prepare("SELECT id FROM keyword WHERE system_key=?")
    .get(key);
  if (existing) return String(existing.id);
  const id = randomUUID();
  db.prepare("INSERT INTO keyword VALUES(?,?,?)").run(id, key, "internal");
  db.prepare("INSERT INTO keyword_label VALUES(?,'fr',?),(?,'en',?)").run(
    id,
    fr,
    id,
    en,
  );
  return id;
}
export function body(description: string) {
  return JSON.stringify({
    version: 1,
    kind: "description",
    blocks: description.split("\n").map((text) => ({
      type: "paragraph",
      content: [{ type: "text", text }],
    })),
  });
}
export function families(db: DB) {
  return db
    .prepare(
      `SELECT f.id,f.parent_id,x.label fr,coalesce(y.label,x.label) en FROM family f
 JOIN family_label x ON x.family_id=f.id AND x.locale='fr'
 LEFT JOIN family_label y ON y.family_id=f.id AND y.locale='en' ORDER BY f.position,f.id`,
    )
    .all() as unknown as Snapshot["families"];
}
export function articles(db: DB, only?: string) {
  const logistics = db
    .prepare(
      "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='article_logistics_profile'",
    )
    .get();
  const planner = db
    .prepare(
      "SELECT 1 FROM sqlite_schema WHERE type='table' AND name='article_planner_profile'",
    )
    .get();
  const rows = db
    .prepare(
      `SELECT a.*,b.name brand,t.name translation,z.impedance_ohm,src.input_text,src.unit_id,m.net_kg,m.width_mm,m.height_mm,m.depth_mm,m.distributed_reason${logistics ? ",lp.profile logistics_profile" : ""}${planner ? ",pp.profile planner_profile" : ""}
 FROM article_directory a LEFT JOIN brand b ON b.id=a.brand_id
 LEFT JOIN name_translation t ON t.article_id=a.id AND t.locale='en'
 LEFT JOIN article_measure m ON m.article_id=a.id
 LEFT JOIN article_impedance z ON z.article_id=a.id
 LEFT JOIN impedance_source src ON src.article_id=a.id
 ${logistics ? "LEFT JOIN article_logistics_profile lp ON lp.article_id=a.id" : ""}
 ${planner ? "LEFT JOIN article_planner_profile pp ON pp.article_id=a.id" : ""}
 WHERE (? IS NULL OR a.id=?) ORDER BY a.code`,
    )
    .all(only ?? null, only ?? null);
  return rows.map((a) => {
    const id = String(a.id);
    const list = (sql: string) => db.prepare(sql).all(id);
    const sku = list(
      "SELECT * FROM manufacturer_ref WHERE article_id=? ORDER BY rowid DESC",
    );
    const active = sku.filter((r) => !r.valid_until);
    const inactive = sku.filter(
      (r) => r.valid_until && !active.some((x) => x.value_key === r.value_key),
    );
    const identification: Identification = {
      reference: String(a.internal_ref).padStart(6, "0"),
      code: String(a.code),
      history: list(
        "SELECT c.code FROM code_history h JOIN article_code c USING(article_id,code_key) WHERE h.article_id=? GROUP BY c.code ORDER BY max(h.revision) DESC",
      )
        .map((r) => String(r.code))
        .filter((c) => c !== a.code),
      brand: String(a.brand ?? ""),
      brandId: String(a.brand_id ?? ""),
      model: String(a.model ?? ""),
      translation: String(a.translation ?? ""),
      sku: String(active.find((r) => r.role === "primary")?.value ?? ""),
      alternatives: active
        .filter((r) => r.role === "alternate")
        .reverse()
        .map((r) => String(r.value)),
      previous: [...new Set(inactive.map((r) => String(r.value)))],
      brandReason: String(a.brand_reason ?? ""),
      skuReason: String(a.sku_reason ?? ""),
      family: String(a.family_id),
      secondary: list(
        "SELECT family_id FROM secondary_family WHERE article_id=? ORDER BY rowid",
      ).map((r) => String(r.family_id)),
      tags: list(
        "SELECT keyword_id FROM article_keyword WHERE article_id=? ORDER BY rowid",
      ).map((r) => String(r.keyword_id)),
      review: reviews.indexOf(String(a.review_status)),
      commercial: statuses.indexOf(String(a.manufacturer_status)),
      archived: a.archived_at !== null,
      kind: kinds.indexOf(String(a.kind)),
      refs: list(
        "SELECT r.*,s.name FROM external_ref r JOIN external_source s ON s.id=r.source_id WHERE r.article_id=? ORDER BY r.rowid",
      ).map((r) => ({
        source: String(r.name),
        value: String(r.value),
        url: String(r.url ?? ""),
        note: String(r.internal_note ?? ""),
        obsolete: r.status === "obsolete",
      })),
      symbols: list(
        "SELECT * FROM article_symbol WHERE article_id=? ORDER BY rowid",
      ).map((r) => ({
        format: String(r.format),
        value: String(r.payload),
        generated: r.origin === "generated",
      })),
    };
    const control = db
      .prepare("SELECT metadata FROM impedance_control WHERE article_id=?")
      .get(id);
    const answers = readAnswers(db, id);
    const presentation = readPresentation(db, id);
    const description = legacyText(presentation);
    const image = readPhoto(db, id);
    return {
      id,
      ...(image ? { image } : {}),
      code: identification.code,
      name: String(a.name),
      family_id: String(a.family_id),
      revision: Number(a.revision),
      lastValidatedAt: a.last_validated_at as string | null,
      archivedAt: a.archived_at as string | null,
      physical: {
        dimensions: [a.width_mm, a.height_mm, a.depth_mm] as (number | null)[],
        distributedReason: String(a.distributed_reason ?? ""),
      },
      identification,
      ...(a.logistics_profile
        ? {
            logisticsProfile: JSON.parse(
              String(a.logistics_profile),
            ) as Details["logisticsProfile"],
          }
        : {}),
      ...(a.planner_profile
        ? {
            plannerProfile: JSON.parse(
              String(a.planner_profile),
            ) as Details["plannerProfile"],
          }
        : {}),
      description,
      presentation,
      ...(control
        ? {
            impedanceMeta: JSON.parse(
              String(control.metadata),
            ) as import("./answers").Meta,
          }
        : {}),
      ...(answers.length ? { answers } : {}),
      ...(a.input_text
        ? {
            impedanceInput: {
              text: String(a.input_text),
              unitId: String(a.unit_id),
            },
          }
        : {}),
      impedance: a.impedance_ohm as number | null,
      net_kg: a.net_kg as number | null,
    };
  });
}
type Article = ReturnType<typeof articles>[number];
export function terms(a: Article) {
  const d = a.identification;
  const entries: Record<string, string[]> = {
    name: [a.name, d.translation],
    code: [d.code],
    alias: d.history,
    reference: [d.reference, String(Number(d.reference))],
    brand: [d.brand],
    model: [d.model],
    sku: [d.sku, ...d.alternatives],
    previous: d.previous,
    external: d.refs.map((r) => r.value),
  };
  return Object.entries(entries).flatMap(([field, values]) => {
    const tokens = new Set<string>();
    for (const value of values) {
      for (const token of searchTokens(value)) tokens.add(token);
    }
    return [...tokens].map((term) => ({ field, term }));
  });
}
export function record(
  db: DB,
  a: Article,
  change: string,
  origin: string,
  before?: Article,
  shared?: unknown,
  generated = false,
  options: {
    enrichment?: Details["enrichment"];
    impedanceIdentity?: ReturnType<typeof impedanceIdentity>;
    significant?: boolean;
    restore?: Restore;
    traces?: ReturnType<typeof assess>["traces"];
    digest?: string;
    csvBatchId?: string;
    exception?: string;
    duplicate?: import("./service").NewArticle["source"];
  } = {},
) {
  const d = a.identification;
  const status = reviews[d.review];
  const targets = before ? differences(before, a) : [];
  const significant = options.significant ?? origin === "shared";
  // A reference identifies a cell in an immutable article snapshot.
  if (options.traces && Object.keys(options.traces).length) {
    const previous = before
      ? db
          .prepare(
            "SELECT changes FROM article_revision WHERE article_id=? AND revision=?",
          )
          .get(a.id, before.revision)
      : undefined;
    const prior = previous
      ? JSON.parse(String(previous.changes)).traces
      : undefined;
    for (const [id, trace] of Object.entries(options.traces)) {
      const old = prior?.[id];
      const inputs = JSON.parse(trace.baseline)[1].flat() as { id: string }[];
      const last = old
        ? (JSON.parse(old.baseline)[1].flat() as { id: string }[])
        : [];
      trace.references = inputs.map((input) => {
        const priorRef = old?.references?.find(
          (r: { id: string }) => r.id === input.id,
        );
        return {
          id: input.id,
          revision:
            priorRef && last.some((v) => equal(v, input))
              ? priorRef.revision
              : a.revision,
        };
      });
    }
  }
  db.prepare("INSERT INTO article_revision VALUES(?,?,?,?,?,?,?,?,?,?)").run(
    a.id,
    a.revision,
    change,
    new Date().toISOString(),
    "local",
    origin,
    options.restore?.reason.trim() || options.exception || null,
    Number(significant),
    status,
    JSON.stringify({
      version: 1,
      digest: options.digest,
      csvBatchId: options.csvBatchId,
      enrichment: options.enrichment,
      traces: options.traces,
      impedance:
        options.impedanceIdentity ??
        (a.impedance !== null ? impedanceIdentity(db, a.id) : undefined),
      duplicate: options.duplicate,
      targets: options.restore?.targets,
      sources: options.restore ? [options.restore.source] : undefined,
      events: [
        { op: before ? origin : "create", before, after: a, shared },
        ...targets.map((target) => ({
          op: "set",
          target,
          before: value(before!, target),
          after: value(a, target),
          automatic:
            target === "review" &&
            before?.identification.review === 2 &&
            significant,
          source: options.restore?.fields.includes(target)
            ? options.restore.source
            : undefined,
        })),
      ],
    }),
  );
  if (before?.code !== a.code)
    db.prepare("INSERT INTO code_history VALUES(?,?,?,?)").run(
      a.id,
      a.revision,
      a.code.trim().normalize("NFC"),
      origin === "migration" ? "migration" : generated ? "generated" : "manual",
    );
  db.prepare("DELETE FROM search_term WHERE article_id=?").run(a.id);
  const insert = db.prepare("INSERT INTO search_term VALUES(?,?,?)");
  for (const { field, term } of terms(a)) insert.run(a.id, field, term);
}
export function save(
  db: DB,
  id: string,
  data: Details,
  currentToken: () => string,
  readDirectory: () => import("./directory").Directory,
  mediaDir = "",
  pending?: Asset,
  externalTransaction = false,
) {
  let cleanup: (() => void) | undefined;
  if (externalTransaction) db.exec("SAVEPOINT gear42_article_save");
  else db.exec("BEGIN IMMEDIATE");
  const rollback = () => {
    if (externalTransaction) {
      db.exec("ROLLBACK TO gear42_article_save");
      db.exec("RELEASE gear42_article_save");
    } else if (db.isTransaction) db.exec("ROLLBACK");
  };
  try {
    const batch = data.changeId ?? randomUUID();
    if (!uuid.test(batch)) throw Error("Invalid change ID");
    const digest = createHash("sha256")
      .update(JSON.stringify(data))
      .digest("hex");
    const prior = db
      .prepare(
        "SELECT article_id,json_extract(changes,'$.digest') digest FROM article_revision WHERE change_id=?",
      )
      .all(batch);
    if (prior.length) {
      if (!prior.some((r) => r.article_id === id && r.digest === digest))
        throw Error("Change ID mismatch");
      db.exec("ROLLBACK");
      return;
    }
    const [old] = articles(db, id);
    if (!old || data.revision !== old.revision) throw Error("Stale draft");
    if (data.restore?.token && data.restore.token !== currentToken())
      throw Error("Stale restoration");
    if (data.restore) data = restoreDraft(db, old, data.restore);
    if (data.nomenclature && data.nomenclature.token !== currentToken())
      throw Error("Stale nomenclature");
    const physical = data.physical ?? old.physical;
    let presentationChanged = false;
    const edit = data.presentationEdit;
    if (edit) {
      if (edit.sharedToken && edit.sharedToken !== currentToken())
        throw Error("Stale shared draft");
      const baseline = edit.sharedToken || edit.sharedBase ? articles(db) : [];
      const peers = writePresentation(
        db,
        id,
        old.revision + 1,
        old.presentation,
        edit,
      );
      const after = readPresentation(db, id);
      const visible = (p: typeof after) => [
        p.short.fr,
        p.short.en,
        p.detail.fr,
        p.detail.en,
        p.uses,
      ];
      presentationChanged =
        JSON.stringify(visible(after)) !==
        JSON.stringify(visible(old.presentation));
      for (const peer of baseline.filter((row) => peers.has(row.id))) {
        const updated = db
          .prepare(
            "UPDATE article SET revision=revision+1,review_status=CASE WHEN review_status='validated' THEN 'pending_review' ELSE review_status END WHERE id=? AND revision=?",
          )
          .run(peer.id, peer.revision);
        if (updated.changes !== 1) throw Error("Stale peer");
        record(db, articles(db, peer.id)[0], batch, "shared", peer);
      }
    }
    const prev = old.identification;
    const input = data.identification ?? prev;
    if (input.reference !== prev.reference) throw Error("Immutable reference");
    const d = {
      ...input,
      sku: input.sku.trim(),
      alternatives: input.alternatives.map((v) => v.trim()),
      model: input.model.trim(),
      translation: input.translation.trim(),
    };
    const run = (sql: string, ...args: (string | number | null)[]) =>
      db.prepare(sql).run(...args);
    const now = new Date().toISOString();
    const brand = d.brandId || null;
    const brandRow = db
      .prepare("SELECT name,short_code FROM brand WHERE id=?")
      .get(brand);
    if ((brandRow?.name ?? "") !== d.brand || (brand && !brandRow))
      throw Error("Unknown brand");
    if (data.generated) {
      const mask = String(
        db.prepare("SELECT code_mask FROM catalog").get()!.code_mask,
      );
      const family = db
        .prepare("SELECT short_code FROM family WHERE id=?")
        .get(d.family);
      if (
        generate(mask, {
          ref: prev.reference,
          model: d.model,
          brand: String(brandRow?.short_code ?? ""),
          family: String(family?.short_code ?? ""),
        }) !== d.code
      )
        throw Error("Stale mask");
    }
    const code = d.code === prev.code ? prev.code : d.code.trim();
    const key = code.trim().normalize("NFC");
    if (!key) throw Error("Missing code");
    const owner = db
      .prepare("SELECT * FROM article_code WHERE code_key=?")
      .get(key);
    if (!owner) run("INSERT INTO article_code VALUES(?,?,?)", key, id, code);
    else if (owner.article_id !== id) throw Error("Reserved code");
    const changed = (field: keyof Identification) =>
      JSON.stringify(d[field]) !== JSON.stringify(prev[field]);
    const skuChanged =
      changed("brandId") || changed("sku") || changed("alternatives");
    if (skuChanged)
      run(
        "UPDATE manufacturer_ref SET valid_until=? WHERE article_id=? AND valid_until IS NULL",
        now,
        id,
      );
    let dir = readDirectory();
    const newDefinitions = data.enrichmentDefinitions ?? [];
    if (newDefinitions.length > 50)
      throw Error("Too many enrichment properties");
    for (const definition of newDefinitions) {
      if (
        definition.category !== "property" ||
        !uuid.test(definition.id) ||
        !definition.code.startsWith("enrichment_") ||
        definition.kind !== "text" ||
        definition.multiple ||
        definition.translatable ||
        definition.policy.formula ||
        definition.policy.roles.length ||
        dir.dictionary.some((item) => item.id === definition.id)
      )
        throw Error("Invalid enrichment property definition");
      writeDictionary(
        db,
        {
          section: "dictionary",
          catalog: "enrichment",
          token: currentToken(),
          entry: definition,
          confirmed: true,
          fromEnrichment: true,
        },
        dir,
      );
      dir = readDirectory();
    }
    const priorAssessment = assess(
      dir,
      old,
      prev.family,
      old.answers ?? [],
      {},
      old.impedanceMeta,
    );
    const previous = priorAssessment.rows;
    const edits = data.nomenclature?.changes ?? {};
    if (newDefinitions.some((definition) => !edits[definition.id]))
      throw Error("New enrichment property needs an article rule");
    if (changed("family"))
      d.secondary = d.secondary.filter((f) => f !== d.family);
    for (const [property, rule] of Object.entries(edits))
      storeRule(db, dir, property, rule, { article: id, target: d.family });
    const answers = data.answers ?? old.answers ?? [];
    const meta = data.restore?.fields.includes("impedanceMeta")
      ? data.impedanceMeta
      : (data.impedanceMeta ?? old.impedanceMeta);
    guardValues(dir, old, answers, data.impedance, meta);
    checkDecisions(
      data.enrichment ?? [],
      answers,
      meta,
      d.review === 2 && prev.review !== 2,
    );
    if (
      old.impedanceMeta?.locked &&
      meta?.locked &&
      !equal(old.impedanceInput, data.impedanceInput)
    )
      throw Error("Locked input");
    const controls = [
      meta,
      ...answers.flatMap((a) => [a.meta, ...a.cells.map((c) => c.meta)]),
    ];
    const revised = controls
      .flatMap((m) => m?.proofs ?? [])
      .filter(
        (p) =>
          p.version > 1 &&
          !dir.evidence.some((v) => v.id === p.id && v.version >= p.version),
      );
    storeEvidence(db, controls);
    if (revised.length)
      for (const peer of articles(db)) {
        if (peer.id === id) continue;
        const used = [
          peer.impedanceMeta,
          ...(peer.answers ?? []).flatMap((a) => [
            a.meta,
            ...a.cells.map((c) => c.meta),
          ]),
        ];
        if (
          !used.some((m) =>
            m?.proofs?.some((p) =>
              revised.some((v) => v.id === p.id && v.version > p.version),
            ),
          )
        )
          continue;
        if (
          db
            .prepare(
              "SELECT 1 FROM article_revision WHERE article_id=? AND change_id=?",
            )
            .get(peer.id, batch)
        )
          continue;
        db.prepare(
          "UPDATE article SET revision=revision+1,review_status=CASE WHEN review_status='validated' THEN 'pending_review' ELSE review_status END WHERE id=?",
        ).run(peer.id);
        record(db, articles(db, peer.id)[0], batch, "shared", peer, {
          section: "evidence",
          revised,
        });
      }
    if (meta && !equal(meta, old.impedanceMeta))
      db.prepare(
        "INSERT INTO impedance_control VALUES(?,?) ON CONFLICT(article_id) DO UPDATE SET metadata=excluded.metadata",
      ).run(id, JSON.stringify(meta));
    if (!meta && old.impedanceMeta)
      db.prepare("DELETE FROM impedance_control WHERE article_id=?").run(id);
    const answersChanged = !equal(answers, old.answers ?? []);
    const {
      rows: next,
      traces,
      retained,
    } = assess(
      { ...dir, rules: readRules(db) },
      { id, impedance: data.impedance, net_kg: data.net_kg },
      d.family,
      answers,
      {},
      meta,
    );
    const issues = checkAnswers(
      dir,
      d.family,
      next,
      answers,
      old.answers ?? [],
      retained,
    );
    guardDerivedLocks(
      old.answers ?? [],
      answers,
      priorAssessment.traces,
      traces,
    );
    if (data.restore?.fields.includes("answers")) {
      checkRestoredAnswers(old.answers, answers, next, issues.errors);
    }
    const beforeRules = effectiveSnapshot(previous),
      afterRules = effectiveSnapshot(next);
    const rulesChanged =
      Object.keys(edits).length > 0 && !equal(beforeRules, afterRules);
    if (
      d.review === 2 &&
      prev.review !== 2 &&
      (issues.errors.length || next.some((r) => r.issues.length))
    )
      throw Error("Technical validation failed");
    const decisions =
      changed("family") || rulesChanged
        ? {
            section: "nomenclature",
            from: prev.family,
            to: d.family,
            before: beforeRules,
            after: afterRules,
            newProperties: newDefinitions,
          }
        : undefined;
    if (changed("family") || changed("secondary"))
      run("DELETE FROM secondary_family WHERE article_id=?", id);
    const has = (key: string) =>
      d.tags.some((tag) =>
        db
          .prepare("SELECT 1 FROM keyword WHERE id=? AND system_key=?")
          .get(tag, key),
      );
    checkInput(data, d, physical, has, d.review === 2 && prev.review !== 2);
    const publicTags = (tags: string[]) =>
      tags
        .filter((tag) =>
          db
            .prepare("SELECT 1 FROM keyword WHERE id=? AND visibility='public'")
            .get(tag),
        )
        .sort();
    const photoChanged =
      data.image !== undefined && !equal(data.image, old.image ?? null);
    const significant =
      photoChanged ||
      answersChanged ||
      !equal(meta, old.impedanceMeta) ||
      (rulesChanged && needsRuleReview(previous, next)) ||
      presentationChanged ||
      (!edit && data.description !== old.description) ||
      key !== prev.code.trim().normalize("NFC") ||
      data.name !== old.name ||
      skuChanged ||
      changed("brandReason") ||
      changed("skuReason") ||
      changed("model") ||
      changed("translation") ||
      changed("kind") ||
      changed("family") ||
      data.impedance !== old.impedance ||
      data.net_kg !== old.net_kg ||
      !equal(physical, old.physical) ||
      (data.logisticsProfile !== undefined &&
        !equal(data.logisticsProfile, old.logisticsProfile ?? null)) ||
      (data.plannerProfile !== undefined &&
        !equal(data.plannerProfile, old.plannerProfile ?? null)) ||
      !equal(publicTags(d.tags), publicTags(prev.tags));
    const status =
      significant && prev.review === 2 ? "pending_review" : reviews[d.review];
    if (status === "validated" && prev.review !== 2) {
      run("UPDATE article SET last_validated_at=? WHERE id=?", now, id);
    }
    const updated = run(
      `UPDATE article SET code_key=?, name_revision=name_revision+(name<>?),name=?,model=?,brand_id=?,brand_reason=?,sku_reason=?,family_id=?,kind=?,review_status=?,manufacturer_status=?,archived_at=CASE WHEN ? THEN coalesce(archived_at,?) ELSE NULL END,revision=revision+1 WHERE id=? AND revision=?`,
      key,
      data.name,
      data.name,
      d.model.trim() || null,
      brand,
      d.brandReason || null,
      d.skuReason || null,
      d.family,
      kinds[d.kind],
      status,
      statuses[d.commercial],
      Number(d.archived),
      now,
      id,
      old.revision,
    );
    if (updated.changes !== 1) throw Error("Stale draft");
    if (changed("family") || changed("secondary"))
      for (const i of d.secondary)
        run("INSERT INTO secondary_family VALUES(?,?)", id, i);
    if (changed("tags")) {
      run("DELETE FROM article_keyword WHERE article_id=?", id);
      for (const i of d.tags)
        run("INSERT INTO article_keyword VALUES(?,?)", id, i);
    }
    if (skuChanged)
      [d.sku, ...d.alternatives].forEach((value, i) => {
        if (i || value.trim()) {
          const conflict =
            brand &&
            db
              .prepare(
                "SELECT 1 FROM manufacturer_ref WHERE brand_id=? AND value_key=? AND valid_until IS NULL AND article_id<>?",
              )
              .get(brand, value.trim().normalize("NFC"), id);
          const exception = conflict ? data.skuException?.trim() : null;
          if (conflict && !exception) throw Error("SKU exception required");
          run(
            "INSERT INTO manufacturer_ref VALUES(?,?,?,?,?,?,?,NULL,?)",
            randomUUID(),
            id,
            brand,
            value.trim(),
            value.trim().normalize("NFC"),
            i ? "alternate" : "primary",
            now,
            exception || null,
          );
        }
      });
    if (changed("translation")) {
      run(
        "DELETE FROM name_translation WHERE article_id=? AND locale='en'",
        id,
      );
      if (d.translation.trim())
        run(
          "INSERT INTO name_translation SELECT id,'en',?,name_revision,0 FROM article WHERE id=?",
          d.translation.trim(),
          id,
        );
    }
    if (changed("refs")) {
      const existing = db
        .prepare("SELECT * FROM external_ref WHERE article_id=?")
        .all(id);
      run("DELETE FROM external_ref WHERE article_id=?", id);
      for (const r of d.refs) {
        if (r.url && !/^https?:\/\//i.test(r.url)) throw Error("Invalid URL");
        const source = String(
          db
            .prepare("SELECT id FROM external_source WHERE name=?")
            .get(r.source)?.id ?? "",
        );
        if (!source) throw Error("Unknown source");
        const prior = existing.find(
          (x) => x.source_id === source && x.value === r.value,
        );
        run(
          "INSERT INTO external_ref VALUES(?,?,?,?,?,?,?)",
          String(prior?.id ?? randomUUID()),
          id,
          source,
          r.value,
          r.url || null,
          r.note,
          r.obsolete ? "obsolete" : "active",
        );
      }
    }
    if (changed("symbols")) {
      const existing = db
        .prepare("SELECT * FROM article_symbol WHERE article_id=?")
        .all(id);
      run("DELETE FROM article_symbol WHERE article_id=?", id);
      for (const r of d.symbols) {
        const prior = existing.find(
          (x) => x.format === r.format && x.payload === r.value,
        );
        run(
          "INSERT INTO article_symbol VALUES(?,?,?,?,?,?,?)",
          String(prior?.id ?? randomUUID()),
          id,
          r.format,
          r.value,
          r.generated ? "generated" : "existing",
          null,
          r.generated
            ? r.value === prev.reference
              ? "internal_ref"
              : "custom"
            : null,
        );
      }
    }
    if (!edit && data.description !== old.description) {
      const value = old.presentation;
      writePresentation(db, id, old.revision + 1, value, {
        value: {
          ...value,
          detail: {
            ...value.detail,
            fr: data.description.trim()
              ? JSON.parse(body(data.description))
              : null,
          },
        },
      });
    }
    const identity = writeImpedance(
      db,
      id,
      data.impedance,
      data.impedanceInput,
      !!data.impedanceInput && !equal(data.impedanceInput, old.impedanceInput),
    );
    run(
      "INSERT INTO article_measure(article_id,net_kg) VALUES(?,?) ON CONFLICT(article_id) DO UPDATE SET net_kg=excluded.net_kg",
      id,
      data.net_kg,
    );
    run(
      "UPDATE article_measure SET width_mm=?,height_mm=?,depth_mm=?,distributed_reason=? WHERE article_id=?",
      ...physical.dimensions,
      physical.distributedReason.trim() || null,
      id,
    );
    if (data.logisticsProfile !== undefined) {
      const logisticsProfile = JSON.stringify(
        validateLogisticsProfile(data.logisticsProfile),
      );
      const existing = db
        .prepare(
          "SELECT revision,profile FROM article_logistics_profile WHERE article_id=?",
        )
        .get(id);
      if (existing?.profile !== logisticsProfile) {
        if (existing)
          run(
            "UPDATE article_logistics_profile SET revision=revision+1,profile=? WHERE article_id=? AND revision=?",
            logisticsProfile,
            id,
            Number(existing.revision),
          );
        else
          run(
            "INSERT INTO article_logistics_profile(article_id,revision,profile) VALUES(?,1,?)",
            id,
            logisticsProfile,
          );
      }
    }
    if (data.plannerProfile !== undefined) {
      const plannerProfile = JSON.stringify(
        validatePlannerProfile(data.plannerProfile),
      );
      const existing = db
        .prepare(
          "SELECT revision,profile FROM article_planner_profile WHERE article_id=?",
        )
        .get(id);
      if (existing?.profile !== plannerProfile) {
        if (existing)
          run(
            "UPDATE article_planner_profile SET revision=revision+1,profile=? WHERE article_id=? AND revision=?",
            plannerProfile,
            id,
            Number(existing.revision),
          );
        else
          run(
            "INSERT INTO article_planner_profile(article_id,revision,profile) VALUES(?,1,?)",
            id,
            plannerProfile,
          );
      }
    }
    if (answersChanged) writeAnswers(db, id, answers);
    if (photoChanged)
      cleanup = storePhoto(db, mediaDir, id, data.image!, pending);
    const after = articles(db, id)[0];
    for (const decision of data.enrichment ?? []) {
      if (decision.method !== "assisted") continue;
      const proposal = db
        .prepare("SELECT session_id FROM enrichment_proposal WHERE id=?")
        .get(decision.id);
      if (!proposal) {
        const discovery = db
          .prepare(
            "SELECT session_id FROM enrichment_discovery_proposal WHERE id=?",
          )
          .get(decision.id);
        if (!discovery) continue;
        const created = decision.createdProperty === true;
        const action = created
          ? "create"
          : decision.physicalField
            ? decision.action
            : decision.action === "accept"
              ? "map"
              : decision.action;
        db.prepare(
          "INSERT INTO enrichment_discovery_decision VALUES(?,?,?,?,?,?,?,?,?)",
        ).run(
          randomUUID(),
          decision.id,
          action,
          decision.property || null,
          created ? decision.property : null,
          decision.date,
          JSON.stringify({
            value: decision.value,
            physicalField: decision.physicalField,
          }),
          ["accept", "correct"].includes(decision.action)
            ? after.revision
            : null,
          decision.reason || null,
        );
        const remaining = Number(
          db
            .prepare(
              `SELECT
                 (SELECT count(*) FROM enrichment_proposal p WHERE p.session_id=? AND NOT EXISTS(SELECT 1 FROM enrichment_decision d WHERE d.proposal_id=p.id)) +
                 (SELECT count(*) FROM enrichment_discovery_proposal p WHERE p.session_id=? AND NOT EXISTS(SELECT 1 FROM enrichment_discovery_decision d WHERE d.proposal_id=p.id)) count`,
            )
            .get(discovery.session_id, discovery.session_id)!.count,
        );
        db.prepare("UPDATE enrichment_session SET status=? WHERE id=?").run(
          remaining ? "partially_decided" : "completed",
          discovery.session_id,
        );
        continue;
      }
      db.prepare("INSERT INTO enrichment_decision VALUES(?,?,?,?,?,?,?)").run(
        randomUUID(),
        decision.id,
        decision.action,
        decision.date,
        decision.action === "correct"
          ? JSON.stringify({ value: decision.value })
          : null,
        ["accept", "correct"].includes(decision.action) ? after.revision : null,
        decision.reason || null,
      );
      const remaining = Number(
        db
          .prepare(
            `SELECT
               (SELECT count(*) FROM enrichment_proposal p WHERE p.session_id=? AND NOT EXISTS(SELECT 1 FROM enrichment_decision d WHERE d.proposal_id=p.id)) +
               (SELECT count(*) FROM enrichment_discovery_proposal p WHERE p.session_id=? AND NOT EXISTS(SELECT 1 FROM enrichment_discovery_decision d WHERE d.proposal_id=p.id)) count`,
          )
          .get(proposal.session_id, proposal.session_id)!.count,
      );
      db.prepare("UPDATE enrichment_session SET status=? WHERE id=?").run(
        remaining ? "partially_decided" : "completed",
        proposal.session_id,
      );
    }
    if (
      !data.enrichment?.length &&
      !rulesChanged &&
      !differences(old, after).length
    ) {
      cleanup?.();
      rollback();
      return;
    }
    const origin = data.restore
      ? "restore"
      : status === "validated" && prev.review !== 2
        ? "validate"
        : changed("archived")
          ? d.archived
            ? "archive"
            : "unarchive"
          : "edit";
    record(db, after, batch, origin, old, decisions, data.generated, {
      significant,
      enrichment: data.enrichment,
      impedanceIdentity: identity,
      restore: data.restore,
      digest,
      csvBatchId: data.csvBatchId,
      traces,
      exception: data.skuException?.trim(),
    });
    if (externalTransaction) db.exec("RELEASE gear42_article_save");
    else db.exec("COMMIT");
  } catch (error) {
    rollback();
    cleanup?.();
    throw error;
  }
}
