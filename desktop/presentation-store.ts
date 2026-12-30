import { randomUUID } from "node:crypto";
import type { DatabaseSync as DB } from "node:sqlite";
import {
  documentJSON,
  fieldIds,
  uuid,
  type DetailedDescription,
  type PresentationData,
  type PresentationEdit,
  type StoredUsage,
  type Localized,
} from "./presentation";

function pair<T>(
  fr: T,
  en: T,
  revision = 0,
  sourceRevision = 0,
  confirmed = false,
): Localized<T> {
  return { fr, en, revision, sourceRevision, confirmed };
}
function usageRows(db: DB, id?: string): StoredUsage[] {
  const join = id
    ? "JOIN article_usage l ON l.usage_id=u.id WHERE l.article_id=? ORDER BY l.position"
    : "WHERE u.owner_article_id IS NULL ORDER BY u.rowid";
  return db
    .prepare(
      `SELECT u.*,t.label en,t.confirmed,t.source_revision FROM usage_entry u
 LEFT JOIN usage_translation t ON t.usage_id=u.id AND t.locale='en' ${join}`,
    )
    .all(...(id ? [id] : []))
    .map((r) => ({
      id: String(r.id),
      shared: r.owner_article_id === null,
      label: pair(
        String(r.label),
        String(r.en ?? ""),
        Number(r.revision),
        Number(r.source_revision),
        !!r.confirmed,
      ),
    }));
}
export function library(db: DB) {
  return usageRows(db);
}
export function readPresentation(db: DB, id: string): PresentationData {
  const result: PresentationData = {
    short: pair("", ""),
    detail: pair(null, null),
    note: null,
    uses: usageRows(db, id),
  };
  const rows = db
    .prepare(
      `SELECT d.*,t.body en,t.source_revision,t.confirmed FROM description d
 LEFT JOIN description_translation t ON t.article_id=d.article_id AND t.kind=d.kind AND t.locale='en' WHERE d.article_id=?`,
    )
    .all(id);
  const note = db
    .prepare("SELECT document FROM internal_note WHERE article_id=?")
    .get(id);
  function decode(value: unknown, kind: "description" | "internalNote") {
    return value
      ? JSON.parse(documentJSON(JSON.parse(String(value)), kind))
      : null;
  }
  try {
    for (const r of rows) {
      const state = [
        Number(r.revision),
        Number(r.source_revision),
        !!r.confirmed,
      ] as const;
      if (r.kind === "short")
        result.short = pair(String(r.body), String(r.en ?? ""), ...state);
      else
        result.detail = pair(
          decode(r.body, "description"),
          decode(r.en, "description"),
          ...state,
        );
    }
    result.note = decode(note?.document, "internalNote");
  } catch {
    result.unsupported = true;
  }
  return result;
}
export function legacyText(data: PresentationData) {
  return (
    data.detail.fr?.blocks
      .flatMap((b) => (b.type === "list" ? b.items : [b.content]))
      .map((r) => r.map((v) => (v.type === "text" ? v.text : "")).join(""))
      .join("\n") ?? ""
  );
}
function text(value: string) {
  if (typeof value !== "string" || value.includes("\0"))
    throw Error("Invalid text");
  return value.trim() ? value : "";
}
const detail = (v: DetailedDescription | null) =>
  v === null ? "" : documentJSON(v, "description");
function translationChanged<T>(
  next: Localized<T>,
  old: Localized<T>,
  encode: (v: T) => string,
) {
  if (
    next.revision !== old.revision ||
    next.sourceRevision !== old.sourceRevision
  )
    throw Error("Stale source");
  const changed =
    encode(next.en) !== encode(old.en) || next.confirmed !== old.confirmed;
  if (changed && encode(next.en) && !next.bind)
    throw Error("Stale translation");
  return changed || !!next.bind;
}
export function writePresentation(
  db: DB,
  id: string,
  revision: number,
  old: PresentationData,
  edit: PresentationEdit,
) {
  if (old.unsupported) throw Error("Unsupported presentation");
  const d = edit.value;
  const run = (sql: string, ...args: (string | number | null)[]) =>
    db.prepare(sql).run(...args);
  function description<T>(
    kind: string,
    next: Localized<T>,
    prev: Localized<T>,
    encode: (v: T) => string,
  ) {
    const fr = encode(next.fr),
      en = encode(next.en);
    const translated = translationChanged(next, prev, encode);
    if (!fr) {
      if (en || (encode(prev.en) && !edit.removeTranslated))
        throw Error("Translated source requires confirmation");
      if (encode(prev.en))
        run(
          "DELETE FROM description_translation WHERE article_id=? AND kind=? AND locale='en'",
          id,
          kind,
        );
      if (prev.revision)
        run("DELETE FROM description WHERE article_id=? AND kind=?", id, kind);
      return;
    }
    const sourceChanged = fr !== encode(prev.fr);
    const previousSource =
      !prev.revision &&
      db
        .prepare(
          "SELECT 1 FROM article_revision WHERE article_id=? AND json_extract(changes,?)>0 LIMIT 1",
        )
        .get(
          id,
          "$.events[0].after.presentation." +
            (kind === "short" ? "short" : "detail") +
            ".revision",
        );
    const current = prev.revision
      ? prev.revision + Number(sourceChanged)
      : previousSource
        ? revision
        : 1;
    if (sourceChanged)
      run(
        "INSERT INTO description VALUES(?,?,?,?) ON CONFLICT(article_id,kind) DO UPDATE SET body=excluded.body,revision=excluded.revision",
        id,
        kind,
        fr,
        current,
      );
    if (translated) {
      if (en)
        run(
          "INSERT INTO description_translation VALUES(?,?,'en',?,?,?) ON CONFLICT(article_id,kind,locale) DO UPDATE SET body=excluded.body,source_revision=excluded.source_revision,confirmed=excluded.confirmed",
          id,
          kind,
          en,
          current,
          Number(next.confirmed),
        );
      else
        run(
          "DELETE FROM description_translation WHERE article_id=? AND kind=? AND locale='en'",
          id,
          kind,
        );
    }
  }
  description("short", d.short, old.short, text);
  description("detailed", d.detail, old.detail, detail);
  if (d.note)
    run(
      "INSERT INTO internal_note VALUES(?,?) ON CONFLICT(article_id) DO UPDATE SET document=excluded.document WHERE document<>excluded.document",
      id,
      documentJSON(d.note, "internalNote"),
    );
  else if (old.note) run("DELETE FROM internal_note WHERE article_id=?", id);
  const known = new Map([...library(db), ...old.uses].map((u) => [u.id, u]));
  const peers = new Set<string>();
  for (const u of d.uses) {
    if (
      typeof u.id !== "string" ||
      !uuid.test(u.id) ||
      !text(u.label.fr) ||
      typeof u.shared !== "boolean"
    )
      throw Error("Invalid usage");
    const stored = known.get(u.id);
    if (stored && stored.shared !== u.shared) throw Error("Invalid scope");
    const prev = stored?.label ?? pair("", "");
    const translated = translationChanged(u.label, prev, text);
    const changed = u.label.fr !== prev.fr;
    if (!changed && !translated) continue;
    if (stored?.shared) {
      if (!edit.sharedToken) {
        const base = edit.sharedBase?.[u.id];
        if (!base) throw Error("Shared change requires confirmation");
        const linked = db
          .prepare(
            "SELECT a.id,a.revision FROM article a JOIN article_usage l ON l.article_id=a.id WHERE l.usage_id=?",
          )
          .all(u.id);
        if (
          JSON.stringify(base.label) !== JSON.stringify(stored.label) ||
          linked.length !== Object.keys(base.revisions).length ||
          linked.some((r) => base.revisions[String(r.id)] !== r.revision)
        )
          throw Error("Stale shared draft");
      }
      for (const r of db
        .prepare(
          "SELECT article_id FROM article_usage WHERE usage_id=? AND article_id<>?",
        )
        .all(u.id, id))
        peers.add(String(r.article_id));
    }
    const current = prev.revision + Number(changed);
    if (!stored)
      run(
        "INSERT INTO usage_entry VALUES(?,?,?,1)",
        u.id,
        u.shared ? null : id,
        u.label.fr,
      );
    else if (changed)
      run(
        "UPDATE usage_entry SET label=?,revision=revision+1 WHERE id=?",
        u.label.fr,
        u.id,
      );
    if (translated) {
      if (text(u.label.en))
        run(
          "INSERT INTO usage_translation VALUES(?,'en',?,?,?) ON CONFLICT(usage_id,locale) DO UPDATE SET label=excluded.label,source_revision=excluded.source_revision,confirmed=excluded.confirmed",
          u.id,
          u.label.en,
          current,
          Number(u.label.confirmed),
        );
      else
        run(
          "DELETE FROM usage_translation WHERE usage_id=? AND locale='en'",
          u.id,
        );
    }
  }
  if (
    JSON.stringify(old.uses.map((u) => u.id)) !==
    JSON.stringify(d.uses.map((u) => u.id))
  ) {
    run("DELETE FROM article_usage WHERE article_id=?", id);
    d.uses.forEach((u, i) =>
      run("INSERT INTO article_usage VALUES(?,?,?)", id, u.id, i),
    );
  }
  return peers;
}
export function seedPresentation(db: DB, id: string) {
  const phrases = [
    ["Retour de scène", "Stage monitoring"],
    ["Diffusion de proximité", "Near-field sound reinforcement"],
    ["Front-fill", "Front fill"],
    ["Installation fixe", "Fixed installation"],
    ["Chant", "Vocals"],
    ["Prise de parole", "Speech"],
  ];
  phrases.forEach(([fr, en], i) => {
    const key = randomUUID();
    db.prepare("INSERT INTO usage_entry VALUES(?,NULL,?,1)").run(key, fr);
    db.prepare("INSERT INTO usage_translation VALUES(?,'en',?,1,1)").run(
      key,
      en,
    );
    if (i < 3)
      db.prepare("INSERT INTO article_usage VALUES(?,?,?)").run(id, key, i);
  });
  const rich = (en: boolean) =>
    documentJSON(
      {
        kind: "description",
        version: 1,
        blocks: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: en ? "The " : "La " },
              { type: "text", text: "X8", marks: ["bold"] },
              {
                type: "text",
                text: en
                  ? " can cover part of the audience or serve as a stage monitor."
                  : " peut compléter la couverture d’une zone du public ou servir de retour de scène.",
              },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: en ? "Nominal impedance of " : "Impédance nominale de ",
              },
              { type: "property", propertyId: fieldIds.impedance },
              {
                type: "ifPresent",
                propertyId: fieldIds.net_kg,
                content: [{ type: "property", propertyId: fieldIds.net_kg }],
              },
              { type: "text", text: "." },
            ],
          },
        ],
      },
      "description",
    );
  for (const [kind, fr, en] of [
    [
      "short",
      "Enceinte coaxiale compacte pour la diffusion de proximité et les retours de scène.",
      "Compact coaxial loudspeaker for near-field coverage and stage monitoring.",
    ],
    ["detailed", rich(false), rich(true)],
  ]) {
    db.prepare("INSERT INTO description VALUES(?,?,?,1)").run(id, kind, fr);
    db.prepare(
      "INSERT INTO description_translation VALUES(?,?,'en',?,1,1)",
    ).run(id, kind, en);
  }
}
