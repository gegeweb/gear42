import type { DatabaseSync as DB } from "node:sqlite";
import { randomUUID } from "node:crypto";
import type {
  DiscoveredProperty,
  ExtractionProperty,
  SearchSource,
} from "./enrichment";

export type StoredEnrichmentPreview = {
  sessionId: string;
  articleId: string;
  expectedRevision: number;
  searchProvider: string;
  extractionProvider: string;
  model: string;
  queryDigest: string;
  usage: Record<string, unknown>;
  sources: SearchSource[];
  proposals: ExtractionProperty[];
  discoveredProperties: DiscoveredProperty[];
  now: string;
};
export function storePreview(db: DB, preview: StoredEnrichmentPreview) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const article = db
      .prepare("SELECT revision FROM article WHERE id=?")
      .get(preview.articleId);
    if (!article || Number(article.revision) !== preview.expectedRevision)
      throw Error("Stale enrichment article");
    db.prepare(
      "INSERT INTO enrichment_session VALUES(?,?,?,?,?,?,?,?,?,?)",
    ).run(
      preview.sessionId,
      preview.articleId,
      preview.expectedRevision,
      "preview",
      preview.searchProvider,
      preview.extractionProvider,
      preview.model,
      preview.now,
      JSON.stringify(preview.usage),
      preview.queryDigest,
    );
    const sourceIds = new Map<number, string>();
    const insertSource = db.prepare(
      "INSERT INTO enrichment_source VALUES(?,?,?,?,?,?,?,?,?)",
    );
    for (const source of preview.sources) {
      const id = randomUUID();
      sourceIds.set(source.id, id);
      insertSource.run(
        id,
        preview.sessionId,
        source.id,
        source.url,
        source.title,
        source.text.slice(0, 5000),
        preview.now,
        source.contentHash,
        source.origin === "file" || source.origin === "manual"
          ? source.origin
          : preview.searchProvider === "langsearch+local"
            ? "langsearch"
            : preview.searchProvider,
      );
    }
    const insertProposal = db.prepare(
      "INSERT INTO enrichment_proposal VALUES(?,?,?,?,?,?,?,?,?,?)",
    );
    const ids: string[] = [];
    for (const proposal of preview.proposals) {
      const id = randomUUID();
      ids.push(id);
      insertProposal.run(
        id,
        preview.sessionId,
        proposal.target_id,
        proposal.role_id,
        proposal.status,
        JSON.stringify(proposal),
        JSON.stringify(
          proposal.source_refs
            .map((sourceId) => sourceIds.get(sourceId))
            .filter(Boolean),
        ),
        proposal.uncertainty,
        proposal.ambiguity ?? proposal.contradiction ?? "",
        preview.now,
      );
    }
    const discoveryIds: string[] = [];
    const insertDiscovery = db.prepare(
      "INSERT INTO enrichment_discovery_proposal VALUES(?,?,?,?,?,?,?)",
    );
    for (const candidate of preview.discoveredProperties) {
      const id = randomUUID();
      discoveryIds.push(id);
      insertDiscovery.run(
        id,
        preview.sessionId,
        candidate.label,
        JSON.stringify(candidate),
        JSON.stringify(
          candidate.source_refs
            .map((sourceId) => sourceIds.get(sourceId))
            .filter(Boolean),
        ),
        candidate.uncertainty,
        preview.now,
      );
    }
    db.exec("COMMIT");
    return { ids, discoveryIds };
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

export function cachedPreview(
  db: DB,
  articleId: string,
  revision: number,
  queryDigest: string,
) {
  const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const session = db
    .prepare(
      "SELECT * FROM enrichment_session WHERE article_id=? AND base_revision=? AND query_digest=? AND status='preview' AND created_at>=? ORDER BY created_at DESC LIMIT 1",
    )
    .get(articleId, revision, queryDigest, since);
  if (!session) return undefined;
  const sources = db
    .prepare(
      "SELECT * FROM enrichment_source WHERE session_id=? ORDER BY source_index",
    )
    .all(session.id)
    .map((source) => ({
      id: Number(source.source_index),
      title: String(source.title),
      url: String(source.url),
      text: String(source.excerpt),
      publishedAt: null,
      consultedAt: String(source.consulted_at),
      contentHash: String(source.content_hash),
    }));
  const proposals = db
    .prepare(
      "SELECT id,candidate FROM enrichment_proposal WHERE session_id=? ORDER BY created_at,rowid",
    )
    .all(session.id)
    .map((proposal) => ({
      id: String(proposal.id),
      ...(JSON.parse(String(proposal.candidate)) as ExtractionProperty),
    }));
  const usage = JSON.parse(String(session.usage)) as {
    langsearchInput?: number | null;
    langsearchOutput?: number | null;
    openaiInput?: number | null;
    openaiCachedInput?: number | null;
    openaiOutput?: number | null;
    openaiReasoning?: number | null;
    effectiveModel?: string | null;
    itemMatch?: import("./enrichment").ExtractionResult["item_match"];
  };
  const discoveredProperties = db
    .prepare(
      "SELECT id,candidate FROM enrichment_discovery_proposal WHERE session_id=? ORDER BY created_at,rowid",
    )
    .all(session.id)
    .map((candidate) => ({
      id: String(candidate.id),
      ...(JSON.parse(String(candidate.candidate)) as DiscoveredProperty),
    }));
  return {
    cacheHit: true,
    sessionId: String(session.id),
    articleId,
    revision,
    model: String(session.model),
    itemMatch: (usage.itemMatch ?? {
      status: "ambiguous",
      model_text: null,
      sku_text: null,
      notes: "Cached result",
    }) as import("./enrichment").ExtractionResult["item_match"],
    sources,
    proposals,
    discoveredProperties,
    usage: {
      sources,
      rejectedUrls: 0,
      inputTokens: Number(usage.langsearchInput ?? 0),
      outputTokens: Number(usage.langsearchOutput ?? 0),
      openaiInput: usage.openaiInput ?? null,
      openaiCachedInput: usage.openaiCachedInput ?? null,
      openaiOutput: usage.openaiOutput ?? null,
      openaiReasoning: usage.openaiReasoning ?? null,
      requests: { langsearch: 0, openai: 0 },
      searchDurationMs: 0,
      extractionDurationMs: 0,
      totalDurationMs: 0,
      effectiveModel: usage.effectiveModel ?? String(session.model),
      costEstimateUsd: null,
      costEstimateNote:
        "Gear42 cache hit; no provider request or new provider cost estimate.",
    },
  };
}
