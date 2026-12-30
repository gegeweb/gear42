import type { SearchQuery, SearchHit } from "./search";
import type { Physical, Restore, Revision } from "./history";
import type {
  PresentationData,
  PresentationEdit,
  StoredUsage,
} from "./presentation";
import type { Directory, Edit } from "./directory";
export type Locale = "fr" | "en";
export type Theme = "dark" | "light" | "system";
export type Catalog = { id: string; name: string };
export type CopyPart =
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
export type Details = {
  physical?: Physical;
  restore?: Restore;
  changeId?: string;
  skuException?: string;
  presentationEdit?: PresentationEdit;
  revision?: number;
  generated?: boolean;
  identification?: Identification;
  name: string;
  description: string;
  impedance: number | null;
  net_kg: number | null;
};
export type Snapshot = Catalog & {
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
      physical: data.physical,
      restore: data.restore,
      changeId: data.changeId,
      skuException: data.skuException,
      generated: data.generated,
      identification: data.identification,
      name: label(name),
      description,
      presentationEdit: data.presentationEdit,
      impedance,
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
}
export type Bridge = {
  [K in Exclude<keyof Service, "update">]: (
    ...args: Parameters<Service[K]>
  ) => Promise<ReturnType<Service[K]>>;
} & {
  showArticle: (id: string) => Promise<void>;
  current: () => Promise<WindowState>;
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
};
export type DemoState = Record<string, [string, unknown][]>;
export type WindowState = {
  catalog: Snapshot;
  version: number;
  demo: DemoState;
  article?: string;
};
