import type { DatabaseSync as DB } from "node:sqlite";
import { articles, terms } from "./identification";
import {
  normalizeSearch,
  prefixEnd,
  type SearchHit,
  type SearchQuery,
} from "./search";

export function search(db: DB, q: SearchQuery): SearchHit[] {
  const key = q.text.trim().normalize("NFC");
  if ((!q.scan && !key) || (q.scan && !q.text)) return [];
  const words = [...new Set(normalizeSearch(key).split(/\s+/u))];
  const hits = new Map<
    string,
    {
      id: string;
      fields: Set<string>;
      rank: number;
      ref: number;
      words: Set<string>;
    }
  >();
  const add = (
    row: Record<string, unknown>,
    field: string,
    rank: number,
    word?: string,
  ) => {
    const id = String(row.id);
    const hit = hits.get(id) ?? {
      id,
      fields: new Set<string>(),
      rank,
      ref: Number(row.internal_ref),
      words: new Set<string>(),
    };
    hit.rank = Math.min(hit.rank, rank);
    hit.fields.add(field);
    if (word) hit.words.add(word);
    hits.set(id, hit);
  };
  const scope = q.archived
    ? "a.archived_at IS NOT NULL"
    : "a.archived_at IS NULL";
  const symbols = db
    .prepare(
      `SELECT a.id,a.internal_ref,s.format FROM article_symbol s JOIN article a ON a.id=s.article_id WHERE s.payload=? AND ${scope}`,
    )
    .all(q.text);
  for (const row of symbols)
    if (!q.scan || !q.format || q.format === row.format) add(row, "symbol", 2);
  if (!q.scan) {
    const exact = db
      .prepare(
        `SELECT a.id,a.internal_ref,a.code_key FROM article_code c JOIN article a ON a.id=c.article_id WHERE c.code_key=? AND ${scope}`,
      )
      .get(key);
    if (exact)
      add(
        exact,
        exact.code_key === key ? "code" : "alias",
        exact.code_key === key ? 0 : 1,
      );
    const select = `SELECT a.id,a.internal_ref,s.field FROM search_term s JOIN article a ON a.id=s.article_id WHERE ${scope} AND s.term>=?`;
    const range = db.prepare(select + " AND s.term<?");
    for (const word of words) {
      const end = prefixEnd(word);
      const rows =
        end === null ? db.prepare(select).all(word) : range.all(word, end);
      for (const row of rows) {
        const field = String(row.field);
        const priority = ["sku", "external", "reference", "code"].includes(
          field,
        )
          ? 2
          : ["alias", "previous"].includes(field)
            ? 3
            : 4;
        add(row, field, priority, word);
      }
    }
  }
  const results: SearchHit[] = [...hits.values()]
    .filter(
      (h) =>
        h.rank <= 1 || h.fields.has("symbol") || h.words.size === words.length,
    )
    .sort((a, b) => a.rank - b.rank || a.ref - b.ref)
    .map(({ id, fields }) => ({ id, fields: [...fields] }));
  const historical = new Map(
    results
      .filter((hit) => hit.fields.includes("previous"))
      .map((hit) => [hit.id, hit]),
  );
  if (historical.size) {
    const periods = db
      .prepare(
        `SELECT article_id,value,valid_from,valid_until FROM manufacturer_ref
 WHERE valid_until IS NOT NULL AND article_id IN (SELECT value FROM json_each(?))
 ORDER BY valid_until DESC`,
      )
      .all(JSON.stringify([...historical.keys()]));
    for (const row of periods) {
      const hit = historical.get(String(row.article_id))!;
      (hit.periods ??= []).push({
        value: String(row.value),
        from: String(row.valid_from),
        until: String(row.valid_until),
      });
    }
  }
  return results;
}

// Rebuild the derived projection without changing article revisions.
export function rebuildSearch(db: DB) {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec(
      "CREATE TEMP TABLE expected_terms(article_id TEXT,field TEXT,term TEXT,PRIMARY KEY(article_id,field,term)) WITHOUT ROWID",
    );
    const insert = db.prepare("INSERT INTO expected_terms VALUES(?,?,?)");
    for (const a of articles(db))
      for (const t of terms(a)) insert.run(a.id, t.field, t.term);
    db.exec(
      "DELETE FROM search_term; INSERT INTO search_term SELECT * FROM expected_terms",
    );
    if (
      db
        .prepare(
          "SELECT * FROM search_term EXCEPT SELECT * FROM expected_terms",
        )
        .get() ||
      db
        .prepare(
          "SELECT * FROM expected_terms EXCEPT SELECT * FROM search_term",
        )
        .get()
    )
      throw Error("Search index mismatch");
    db.exec("DROP TABLE expected_terms; COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
