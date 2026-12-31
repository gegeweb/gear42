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
import type { CsvImportPlan } from "./catalog-csv";
import { randomUUID } from "node:crypto";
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
    if (!this.repo.read().articles.some((a) => a.id === id))
      throw Error("Unknown article");
    const { name, description, impedance, net_kg } = data;
    if (typeof description !== "string") throw Error("Invalid description");
    for (const n of [impedance, net_kg])
      if (n !== null && (!Number.isFinite(n) || n < 0))
        throw Error("Invalid measurement");
    this.repo.update(id, {
      revision: data.revision,
      image: data.image,
      impedanceMeta: data.impedanceMeta,
      answers: data.answers,
      enrichment: data.enrichment,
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
    });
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
    for (const row of fresh.rows.filter((r) => r.action === "update")) {
      const item = current.articles.find((a) => a.id === row.article);
      if (!item || item.revision !== row.revision)
        throw Error("Stale CSV import");
    }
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
          let id = row.article;
          if (row.action === "create") {
            const values = Object.fromEntries(
              row.changes.map((v) => [v.field, v.value]),
            );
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
          const data = applyCsvChanges(snapshot, item, row.changes);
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
  chooseCsv: () => Promise<{ name: string; source: string } | undefined>;
  saveCsv: (content: string) => Promise<boolean>;
};
export type DemoState = Record<string, [string, unknown][]>;
export type WindowState = {
  catalog: Snapshot;
  version: number;
  demo: DemoState;
  article?: string;
  enrich?: boolean;
};
