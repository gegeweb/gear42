import type { Answer } from "./answers";
import type { DraftRules } from "./nomenclature";
import type { OriginalInput } from "./measures";
import type { SearchQuery, SearchHit } from "./search";
import type { Physical, Restore, Revision } from "./history";
import type {
  PresentationData,
  PresentationEdit,
  StoredUsage,
} from "./presentation";
import type { Directory, Edit } from "./directory";
import {
  applyCsvChanges,
  exportCatalogCsv,
  previewCatalogCsv,
  templateCatalogCsv,
} from "./catalog-csv";
import type { CsvImportPlan, CsvImportRow } from "./catalog-csv";
import {
  exportCatalogXlsx,
  exportCompleteCatalogXlsx,
  previewCatalogXlsx,
  previewCompleteCatalogXlsx,
  previewCompleteCatalogImport,
  applyCompleteCatalogArticle,
  exportCompleteCatalogCsv,
  previewCompleteCatalogCsv,
} from "./catalog-xlsx";
import type { CompleteXlsxPlan } from "./catalog-xlsx";
import { readXlsx } from "./xlsx";
import { createHash, randomUUID } from "node:crypto";
import { pendingMeta } from "./excerpt";
import { fieldIds } from "./presentation";
import type {
  Relationship,
  RelationshipDraft,
  RelationshipEvent,
} from "./relationships";
import { validateLogisticsProfile } from "./logistics";
import type { LogisticsProfile } from "./logistics";
import { expandComposition, validatePlannerProfile } from "./planner";
import type { PlannerProfile } from "./planner";
export type Locale = "fr" | "en";
export type Theme = "dark" | "light" | "system";
export type Catalog = { id: string; name: string };
export type CopyPart =
  | "technical"
  | "translation"
  | "classification"
  | "measures"
  | "short"
  | "detail"
  | "uses"
  | "note";
type Selection = { id: string; revision: number };
export type NewArticle = {
  type: "create";
  catalog: string;
  name: string;
  family: string;
  brand: string;
  model: string;
  kind: number;
  code: string;
  automatic: boolean;
  csvBatchId?: string;
  source?: Selection & { copy: CopyPart[] };
};
export type ArticleAction =
  | NewArticle
  | { type: "archive"; catalog: string; items: Selection[]; archived: boolean };
export type Identification = {
  reference: string;
  code: string;
  history: string[];
  brand: string;
  brandId: string;
  model: string;
  translation: string;
  sku: string;
  brandReason: string;
  skuReason: string;
  alternatives: string[];
  previous: string[];
  family: string;
  secondary: string[];
  tags: string[];
  review: number;
  commercial: number;
  archived: boolean;
  kind: number;
  refs: {
    source: string;
    value: string;
    url: string;
    note: string;
    obsolete: boolean;
  }[];
  symbols: { format: string; value: string; generated: boolean }[];
};
export type Generation = {
  revision: number;
  lang: Locale;
  template: string;
  audience: string;
  date: string;
  result: string;
};
export type Photo = {
  id: string;
  hash: string;
  source: string;
  credit: string;
  rights: "unknown" | "allowed" | "denied";
};
export type Details = {
  enrichment?: import("./excerpt").Decision[];
  enrichmentDefinitions?: import("./dictionary").Definition[];
  image?: Photo | null;
  impedanceMeta?: import("./answers").Meta;
  answers?: Answer[];
  nomenclature?: DraftRules;
  physical?: Physical;
  restore?: Restore;
  changeId?: string;
  csvBatchId?: string;
  skuException?: string;
  presentationEdit?: PresentationEdit;
  revision?: number;
  generated?: boolean;
  identification?: Identification;
  name: string;
  description: string;
  impedanceInput?: OriginalInput;
  impedance: number | null;
  net_kg: number | null;
  relationshipDraft?: RelationshipDraft;
  logisticsProfile?: LogisticsProfile;
  plannerProfile?: PlannerProfile;
};
export type Snapshot = Catalog & {
  thumbnails?: Record<string, string>;
  nextReference: string;
  library: StoredUsage[];
  directory: Directory;
  token: string;
  locale: Locale;
  theme: Theme;
  families: { id: string; parent_id: string | null; fr: string; en: string }[];
  articles: (Details & {
    id: string;
    code: string;
    family_id: string;
    presentation: PresentationData;
  })[];
  relationships: Relationship[];
  relationshipEvents: RelationshipEvent[];
};
export interface Repository {
  list(): Catalog[];
  create(name: string): string;
  open(id: string): void;
  read(): Snapshot;
  history(id: string): Revision[];
  search(query: SearchQuery): SearchHit[];
  rebuildSearch(catalog: string): void;
  articleAction(action: ArticleAction): string | undefined;
  manage(edit: Edit): void;
  update(id: string, data: Details): void;
  saveRelationships(article: string, draft: RelationshipDraft): void;
  preferences(locale: Locale, theme: Theme): void;
  transaction<T>(operation: () => T): T;
  close(): void;
}
function label(value: string) {
  if (typeof value !== "string" || !value.trim() || value.length > 120)
    throw Error("Invalid label");
  return value.trim();
}
export class Service {
  constructor(private repo: Repository) {}
  list() {
    return this.repo.list();
  }
  create(name: string) {
    return this.open(this.repo.create(label(name)));
  }
  open(id: string) {
    if (!this.list().some((item) => item.id === id))
      throw Error("Unknown catalog");
    this.repo.open(id);
    return this.repo.read();
  }
  search(query: SearchQuery) {
    return this.repo.search(query);
  }
  rebuildSearch(catalog: string) {
    this.repo.rebuildSearch(catalog);
  }
  articleAction(action: ArticleAction) {
    const created = this.repo.articleAction(action);
    return { created, catalog: this.repo.read() };
  }
  manage(edit: Edit) {
    this.repo.manage(edit);
    return this.repo.read();
  }
  update(id: string, data: Details) {
    const current = this.repo.read();
    if (!current.articles.some((a) => a.id === id))
      throw Error("Unknown article");
    const { name, description, impedance, net_kg } = data;
    if (typeof description !== "string") throw Error("Invalid description");
    for (const n of [impedance, net_kg])
      if (n !== null && (!Number.isFinite(n) || n < 0))
        throw Error("Invalid measurement");
    const saved = {
      revision: data.revision,
      image: data.image,
      impedanceMeta: data.impedanceMeta,
      answers: data.answers,
      enrichment: data.enrichment,
      enrichmentDefinitions: data.enrichmentDefinitions,
      nomenclature: data.nomenclature,
      physical: data.physical,
      restore: data.restore,
      changeId: data.changeId,
      csvBatchId: data.csvBatchId,
      skuException: data.skuException,
      generated: data.generated,
      identification: data.identification,
      name: label(name),
      description,
      presentationEdit: data.presentationEdit,
      impedance,
      impedanceInput: data.impedanceInput,
      net_kg,
      logisticsProfile: data.logisticsProfile
        ? validateLogisticsProfile(data.logisticsProfile)
        : undefined,
      plannerProfile: data.plannerProfile
        ? validatePlannerProfile(data.plannerProfile)
        : undefined,
    };
    if (saved.plannerProfile) {
      const articleIds = new Set(current.articles.map((article) => article.id));
      for (const assessment of saved.plannerProfile.compatibilityAssessments)
        if (assessment.peer === id || !articleIds.has(assessment.peer))
          throw Error("Invalid compatibility peer");
      for (const rule of saved.plannerProfile.compatibilityRules)
        if (
          rule.criteria.some(
            (criterion) =>
              !current.directory.dictionary.some(
                (property) => property.id === criterion.property,
              ),
          )
        )
          throw Error("Unknown compatibility property");
      for (const requirement of saved.plannerProfile.requirements)
        if (
          requirement.candidates.some(
            (candidate) => !articleIds.has(candidate.article),
          )
        )
          throw Error("Unknown requirement candidate");
      for (const line of saved.plannerProfile.composition)
        if (!articleIds.has(line.article) || line.article === id)
          throw Error("Invalid composition article");
      const graph = new Map(
        current.articles.map((article) => [
          article.id,
          article.plannerProfile?.composition ?? [],
        ]),
      );
      graph.set(id, saved.plannerProfile.composition);
      for (const article of current.articles)
        if (expandComposition(article.id, 1, graph).cycles.length)
          throw Error("Composition cycle");
    }
    for (const config of saved.logisticsProfile?.configurations ?? []) {
      if (
        config.contents.some(
          (line) =>
            !current.articles.some((article) => article.id === line.article) ||
            (line.basisArticle &&
              !current.articles.some(
                (article) => article.id === line.basisArticle,
              )),
        )
      )
        throw Error("Unknown load configuration article");
    }
    if (data.relationshipDraft) {
      const current = this.repo.read();
      if (current.token !== data.relationshipDraft.catalogToken)
        throw Error("Stale relationship draft");
      this.repo.transaction(() => {
        this.repo.update(id, saved);
        this.repo.saveRelationships(id, data.relationshipDraft!);
      });
    } else this.repo.update(id, saved);
    return this.repo.read();
  }
  preferences(locale: Locale, theme: Theme) {
    if (
      !["fr", "en"].includes(locale) ||
      !["dark", "light", "system"].includes(theme)
    )
      throw Error("Invalid preferences");
    this.repo.preferences(locale, theme);
    return this.repo.read();
  }
  exportCsv() {
    return exportCatalogCsv(this.repo.read());
  }
  exportXlsx() {
    return exportCatalogXlsx(this.repo.read());
  }
  exportCompleteXlsx() {
    return exportCompleteCatalogXlsx(this.repo.read());
  }
  exportCompleteCsvBundle() {
    return exportCompleteCatalogCsv(this.repo.read());
  }
  previewCompleteCsvBundle(files: Record<string, string>) {
    return previewCompleteCatalogCsv(files, this.repo.read());
  }
  async previewXlsx(bytes: Uint8Array) {
    const snapshot = this.repo.read();
    const workbook = await readXlsx(bytes);
    return workbook.sheets[0]?.name === "Manifest"
      ? previewCompleteCatalogXlsx(bytes, snapshot)
      : this.previewCsv(await previewCatalogXlsx(bytes));
  }
  importXlsx(plan: CompleteXlsxPlan) {
    const current = this.repo.read();
    if (
      !plan ||
      plan.catalog !== current.id ||
      plan.token !== current.token ||
      plan.profile !== "gear42.complete/1"
    )
      throw Error("Stale XLSX import");
    const fresh = previewCompleteCatalogImport(plan.workbook, current);
    if (JSON.stringify(fresh.rows) !== JSON.stringify(plan.rows))
      throw Error("Stale XLSX import");
    let created = 0,
      updated = 0,
      skipped = 0;
    return this.repo.transaction(() => {
      for (const row of fresh.rows) {
        if (
          ["invalid", "duplicate", "conflict", "unchanged"].includes(row.action)
        ) {
          skipped++;
          continue;
        }
        const source = plan.workbook.articles.find(
          (article) =>
            article.article_id ===
            (row.article ?? plan.workbook.articles[row.line - 2]?.article_id),
        );
        if (!source) throw Error("Complete XLSX article is missing");
        let id = row.article;
        if (row.action === "create") {
          const result = this.articleAction({
            type: "create",
            catalog: current.id,
            name: source.name,
            family: source.family_id,
            brand: source.brand_id,
            model: source.model,
            kind: Number(source.kind),
            code: source.code,
            automatic: false,
            csvBatchId: plan.batch,
          });
          id = result.created;
          created++;
        } else updated++;
        if (!id) throw Error("Complete XLSX article creation failed");
        const latest = this.repo.read();
        const article = latest.articles.find((item) => item.id === id);
        if (
          !article ||
          (row.action === "update" && article.revision !== row.revision)
        )
          throw Error("Stale complete XLSX article");
        const data = applyCompleteCatalogArticle(
          latest,
          article,
          source.article_id,
          plan.workbook,
        );
        data.changeId = randomUUID();
        data.csvBatchId = plan.batch;
        this.update(id, data);
      }
      return {
        catalog: this.repo.read(),
        created,
        updated,
        skipped,
        batch: plan.batch,
      };
    });
  }
  templateCsv() {
    return templateCatalogCsv(this.repo.read());
  }
  previewCsv(source: string) {
    return previewCatalogCsv(source, this.repo.read());
  }
  importCsv(plan: CsvImportPlan) {
    const current = this.repo.read();
    if (
      !plan ||
      plan.catalog !== current.id ||
      plan.token !== current.token ||
      !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(plan.batch)
    )
      throw Error("Stale CSV import");
    const fresh = previewCatalogCsv(plan.source, current);
    if (JSON.stringify(fresh.rows) !== JSON.stringify(plan.rows))
      throw Error("Stale CSV import");
    if (
      plan.supplier &&
      (typeof plan.supplier.profile !== "string" ||
        !plan.supplier.profile.trim() ||
        plan.supplier.profile.length > 120 ||
        typeof plan.supplier.source !== "string" ||
        !plan.supplier.source.trim() ||
        plan.supplier.source.length > 500 ||
        !plan.supplier.lines ||
        typeof plan.supplier.lines !== "object")
    )
      throw Error("Invalid supplier import provenance");
    if (plan.approved) {
      if (!plan.supplier || typeof plan.approved !== "object")
        throw Error("Invalid supplier approvals");
      if (
        Object.keys(plan.approved).some(
          (line) => !fresh.rows.some((row) => String(row.line) === line),
        )
      )
        throw Error("Invalid supplier approvals");
      for (const row of fresh.rows) {
        const selected = plan.approved[String(row.line)] ?? [];
        if (
          !Array.isArray(selected) ||
          new Set(selected).size !== selected.length ||
          selected.some(
            (field) => !row.changes.some((change) => change.field === field),
          )
        )
          throw Error("Invalid supplier field approval");
      }
    }
    if (plan.overrides) {
      if (!plan.supplier || typeof plan.overrides !== "object")
        throw Error("Invalid supplier corrections");
      if (
        Object.keys(plan.overrides).some(
          (line) => !fresh.rows.some((row) => String(row.line) === line),
        )
      )
        throw Error("Invalid supplier corrections");
      for (const [line, values] of Object.entries(plan.overrides)) {
        const row = fresh.rows.find((entry) => String(entry.line) === line);
        if (
          !row ||
          !values ||
          typeof values !== "object" ||
          Object.entries(values).some(
            ([field, value]) =>
              !row.changes.some((change) => change.field === field) ||
              typeof value !== "string" ||
              value.length > 1000,
          )
        )
          throw Error("Invalid supplier correction");
      }
    }
    if (plan.dispositions) {
      if (
        !plan.supplier ||
        typeof plan.dispositions !== "object" ||
        Object.keys(plan.dispositions).some(
          (line) => !fresh.rows.some((row) => String(row.line) === line),
        )
      )
        throw Error("Invalid supplier dispositions");
      for (const [line, fields] of Object.entries(plan.dispositions)) {
        const row = fresh.rows.find((entry) => String(entry.line) === line)!;
        if (
          !fields ||
          typeof fields !== "object" ||
          Object.entries(fields).some(
            ([field, outcome]) =>
              !row.changes.some((change) => change.field === field) ||
              !["reject", "defer"].includes(outcome),
          )
        )
          throw Error("Invalid supplier disposition");
      }
    }
    for (const row of fresh.rows.filter((r) => r.action === "update")) {
      const item = current.articles.find((a) => a.id === row.article);
      if (!item || item.revision !== row.revision)
        throw Error("Stale CSV import");
    }
    const supplierDecision = (
      item: Snapshot["articles"][number],
      row: CsvImportRow,
      change: CsvImportRow["changes"][number],
      value: string,
      action: import("./excerpt").Decision["action"],
    ): import("./excerpt").Decision | undefined => {
      if (!plan.supplier) return;
      const sourceLine = plan.supplier.lines[String(row.line)];
      if (!Number.isInteger(sourceLine) || sourceLine < 1)
        throw Error("Missing supplier source line");
      let property =
        change.field === "impedance_ohm"
          ? fieldIds.impedance
          : /^(?:property|property_en|unit):([\da-f-]{36})$/i.exec(
              change.field,
            )?.[1];
      if (!property && ["accept", "correct"].includes(action)) return;
      if (!property) {
        const bytes = createHash("sha1")
          .update("gear42:supplier-field:" + change.field)
          .digest()
          .subarray(0, 16);
        bytes[6] = (bytes[6] & 0x0f) | 0x50;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = bytes.toString("hex");
        property = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
      }
      const oldAnswer = item.answers?.find(
        (answer) => answer.property === property,
      );
      return {
        id: randomUUID(),
        property,
        name: change.field,
        previous:
          change.field === "impedance_ohm"
            ? item.impedance === null
              ? ""
              : String(item.impedance)
            : change.field.startsWith("property_en:")
              ? (oldAnswer?.cells[0]?.en ?? "")
              : change.field.startsWith("unit:")
                ? (oldAnswer?.cells[0]?.unit ?? "")
                : (oldAnswer?.cells[0]?.text ?? ""),
        value,
        confidence: 1,
        action,
        reason:
          action === "correct"
            ? "Corrected in supplier import review"
            : action === "reject"
              ? "Rejected in supplier import review"
              : action === "defer"
                ? "Deferred in supplier import review"
                : "",
        source: plan.supplier.source,
        line: `ligne ${sourceLine} · profil ${plan.supplier.profile} · ${change.field}=${value}`,
        position: `L${sourceLine}`,
        method: "file",
        date: new Date().toISOString(),
      };
    };
    let created = 0,
      updated = 0,
      skipped = 0;
    return this.repo.transaction(() => {
      for (const row of fresh.rows) {
        try {
          if (
            ["invalid", "duplicate", "conflict", "unchanged"].includes(
              row.action,
            )
          ) {
            skipped++;
            continue;
          }
          const changes = row.changes
            .filter(
              (change) =>
                !plan.approved ||
                (plan.approved[String(row.line)] ?? []).includes(change.field),
            )
            .map((change) => ({
              ...change,
              value:
                plan.overrides?.[String(row.line)]?.[change.field] ??
                change.value,
            }));
          const omitted = row.changes.filter(
            (change) =>
              !changes.some((selected) => selected.field === change.field),
          );
          if (!changes.length) {
            const item =
              row.article &&
              this.repo
                .read()
                .articles.find((article) => article.id === row.article);
            const decisions =
              plan.supplier && item
                ? omitted.flatMap((change) => {
                    const outcome =
                      plan.dispositions?.[String(row.line)]?.[change.field] ??
                      "defer";
                    const decision = supplierDecision(
                      item,
                      row,
                      change,
                      change.value,
                      outcome,
                    );
                    return decision ? [decision] : [];
                  })
                : [];
            if (!item || !decisions.length) {
              skipped++;
              continue;
            }
            this.update(item.id, {
              ...item,
              enrichment: decisions,
              csvBatchId: plan.batch,
              changeId: randomUUID(),
              revision: row.revision,
            });
            updated++;
            continue;
          }
          let id = row.article;
          if (row.action === "create") {
            const values = Object.fromEntries(
              changes.map((v) => [v.field, v.value]),
            );
            if (!values.name?.trim() || !values.family_id) {
              skipped++;
              continue;
            }
            const result = this.articleAction({
              type: "create",
              catalog: current.id,
              name: values.name,
              family: values.family_id,
              brand: values.brand_id ?? "",
              model: values.model ?? "",
              kind: Number(values.kind ?? 0),
              code: row.code,
              automatic: false,
              csvBatchId: plan.batch,
            });
            id = result.created;
            created++;
          } else updated++;
          if (!id) throw Error("CSV article creation failed");
          const snapshot = this.repo.read();
          const item = snapshot.articles.find((a) => a.id === id);
          if (!item) throw Error("CSV article disappeared");
          if (row.action === "update" && item.revision !== row.revision)
            throw Error("Stale CSV article");
          const data = applyCsvChanges(snapshot, item, changes);
          if (plan.supplier) {
            const decisions: import("./excerpt").Decision[] = changes.flatMap(
              (change) => {
                const corrected =
                  plan.overrides?.[String(row.line)]?.[change.field] !==
                  undefined;
                const decision = supplierDecision(
                  item,
                  row,
                  change,
                  change.value,
                  corrected ? "correct" : "accept",
                );
                return decision ? [decision] : [];
              },
            );
            for (const change of omitted) {
              const outcome =
                plan.dispositions?.[String(row.line)]?.[change.field] ??
                "defer";
              const decision = supplierDecision(
                item,
                row,
                change,
                change.value,
                outcome,
              );
              if (decision) decisions.push(decision);
            }
            const propertyIds = new Set(
              changes.flatMap(({ field }) =>
                field.startsWith("property:") ||
                field.startsWith("property_en:") ||
                field.startsWith("unit:")
                  ? [field.slice(field.indexOf(":") + 1)]
                  : [],
              ),
            );
            for (const answer of data.answers ?? [])
              if (propertyIds.has(answer.property)) {
                const cell = answer.cells[0];
                if (cell) {
                  for (const decision of decisions.filter(
                    (entry) =>
                      entry.property === answer.property &&
                      ["accept", "correct"].includes(entry.action),
                  ))
                    cell.meta = {
                      ...pendingMeta(cell.meta, decision),
                      origin: "supplier",
                      method: "supplier-profile",
                    };
                }
              }
            const impedanceDecision = decisions.filter(
              (decision) =>
                decision.property === fieldIds.impedance &&
                ["accept", "correct"].includes(decision.action),
            );
            for (const decision of impedanceDecision)
              data.impedanceMeta = {
                ...pendingMeta(data.impedanceMeta, decision),
                origin: "supplier",
                method: "supplier-profile",
              };
            data.enrichment = [...(data.enrichment ?? []), ...decisions];
          }
          data.csvBatchId = plan.batch;
          data.changeId = randomUUID();
          if (row.action === "update") data.revision = row.revision;
          this.update(id, data);
        } catch (error) {
          throw Error(
            "CSV row " +
              row.line +
              " failed; entire import rolled back · " +
              (error instanceof Error ? error.message : "Unknown error"),
          );
        }
      }
      return {
        catalog: this.repo.read(),
        created,
        updated,
        skipped,
        batch: plan.batch,
      };
    });
  }
}
export type Bridge = {
  [K in Exclude<keyof Service, "update">]: (
    ...args: Parameters<Service[K]>
  ) => Promise<ReturnType<Service[K]>>;
} & {
  showArticle: (id: string, enrich?: boolean) => Promise<void>;
  current: () => Promise<WindowState>;
  supplierFile: () => Promise<
    Awaited<ReturnType<typeof import("./supplier").supplierFile>> | undefined
  >;
  chooseImage: () => Promise<{ photo: Photo; thumbnail: string } | undefined>;
  generations: () => Promise<Generation[]>;
  internalPDF: (
    request: import("./internal-sheet").SheetRequest,
  ) => Promise<"saved" | "cancelled" | "stale" | "failed" | "blocked">;
  history: () => Promise<Revision[]>;
  restore: (request: Restore) => Promise<WindowState>;
  commit: (
    version: number,
    demo: DemoState,
    data?: Details,
    previous?: DemoState,
  ) => Promise<WindowState>;
  onState: (callback: (state: WindowState) => void) => void;
  onAbout: (callback: () => void) => void;
  backupCatalog: () => Promise<string | undefined>;
  restoreCatalog: () => Promise<WindowState | undefined>;
  appVersion: () => Promise<string>;
  qualificationMode: () => Promise<boolean>;
  enrichmentCredentialStatus: () => Promise<{
    available: boolean;
    langsearch: boolean;
    openai: boolean;
  }>;
  importEnrichmentCredentials: () => Promise<{
    available: boolean;
    langsearch: boolean;
    openai: boolean;
  }>;
  removeEnrichmentCredential: (
    provider: import("./enrichment-secrets").SecretProvider,
  ) => Promise<{ available: boolean; langsearch: boolean; openai: boolean }>;
  enrichmentPreview: (request: {
    requestId: string;
    articleId: string;
    expectedRevision: number;
    propertyIds: string[];
    searchId?: string;
    selectedSourceIds?: number[];
    localSources?: import("./enrichment").LocalEnrichmentSource[];
    forceRefresh?: boolean;
  }) => Promise<import("./enrichment").StoredPreviewResult>;
  enrichmentSources: (request: {
    requestId: string;
    articleId: string;
    expectedRevision: number;
    propertyIds: string[];
    scope: "official" | "expanded";
    priorSearchId?: string;
  }) => Promise<import("./enrichment").EnrichmentSourcesResult>;
  openEnrichmentSource: (url: string) => Promise<boolean>;
  cancelEnrichment: (requestId: string) => Promise<boolean>;
  enrichmentModel: () => Promise<
    import("./enrichment-preferences").ExtractionModel
  >;
  setEnrichmentModel: (
    model: import("./enrichment-preferences").ExtractionModel,
  ) => Promise<import("./enrichment-preferences").ExtractionModel>;
  exchangeCurrent: () => Promise<WindowState>;
  closeExchange: () => Promise<void>;
  onExchangeState: (callback: (state: WindowState) => void) => void;
  chooseCsv: () => Promise<{ name: string; source: string } | undefined>;
  saveCsv: (content: string) => Promise<boolean>;
  chooseCsvBundle: () => Promise<
    { name: string; files: Record<string, string> } | undefined
  >;
  saveCsvBundle: (files: Record<string, string>) => Promise<boolean>;
  chooseXlsx: () => Promise<{ name: string; bytes: Uint8Array } | undefined>;
  saveXlsx: (bytes: Uint8Array) => Promise<boolean>;
};
export type DemoState = Record<string, [string, unknown][]>;
export type WindowState = {
  catalog: Snapshot;
  version: number;
  demo: DemoState;
  article?: string;
  enrich?: boolean;
};
