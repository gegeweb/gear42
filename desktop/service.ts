export type Locale = "fr" | "en";
export type Theme = "dark" | "light" | "system";
export type Catalog = { id: string; name: string };
export type Snapshot = Catalog & {
  locale: Locale;
  theme: Theme;
  families: { id: string; parent_id: string | null; fr: string; en: string }[];
  articles: { id: string; code: string; name: string; family_id: string }[];
};
export interface Repository {
  list(): Catalog[];
  create(name: string): string;
  open(id: string): void;
  read(): Snapshot;
  rename(id: string, name: string): void;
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
  rename(id: string, name: string) {
    if (!this.repo.read().articles.some((a) => a.id === id))
      throw Error("Unknown article");
    this.repo.rename(id, label(name));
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
  [K in keyof Service]: (
    ...args: Parameters<Service[K]>
  ) => Promise<ReturnType<Service[K]>>;
} & { onAbout: (callback: () => void) => void };
