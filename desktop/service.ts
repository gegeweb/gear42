export type Locale = "fr" | "en";
export type Theme = "dark" | "light" | "system";
export type Catalog = { id: string; name: string };
export type Details = {
  name: string;
  description: string;
  impedance: number | null;
  net_kg: number | null;
};
export type Snapshot = Catalog & {
  locale: Locale;
  theme: Theme;
  families: { id: string; parent_id: string | null; fr: string; en: string }[];
  articles: (Details & { id: string; code: string; family_id: string })[];
};
export interface Repository {
  list(): Catalog[];
  create(name: string): string;
  open(id: string): void;
  read(): Snapshot;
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
  update(id: string, data: Details) {
    if (!this.repo.read().articles.some((a) => a.id === id))
      throw Error("Unknown article");
    const { name, description, impedance, net_kg } = data;
    if (typeof description !== "string" || description.length > 4000)
      throw Error("Invalid description");
    for (const n of [impedance, net_kg])
      if (n !== null && (!Number.isFinite(n) || n < 0))
        throw Error("Invalid measurement");
    this.repo.update(id, {
      name: label(name),
      description: description.trim(),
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
  commit: (
    version: number,
    demo: DemoState,
    data?: Details,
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
