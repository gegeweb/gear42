import { supplierFile } from "./supplier";
import { chooseImage } from "./choose-image";
import {
  internalSheet,
  sheetHTML,
  publishable,
  type SheetRequest,
} from "./internal-sheet";
import { exportSheet } from "./internal-pdf";
import { mergeSession } from "./history";
import {
  app,
  BrowserWindow,
  Menu,
  ipcMain,
  dialog,
  shell,
  screen,
  safeStorage,
  nativeImage,
} from "electron";
import { join } from "node:path";
import { basename } from "node:path";
import {
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  statSync,
  lstatSync,
  mkdirSync,
  rmSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { SQLite } from "./sqlite";
import { Service, Locale, DemoState, WindowState } from "./service";
import { EnrichmentSecrets, credentialsPath } from "./enrichment-secrets";
import { EnrichmentPreferences } from "./enrichment-preferences";
import { fieldIds } from "./presentation";
import {
  configureQualification,
  qualificationPathInside,
  packagedSessionDataPath,
  packagedUserDataPath,
} from "./app-paths";
import {
  contentHash,
  extractWithOpenAI,
  officialHttpsUrl,
  searchLangSearch,
  selectRelevantSources,
  sourceHttpsUrl,
  timeoutDiagnostic,
  validDomain,
  validateItemMatch,
  type PropertyTarget,
} from "./enrichment";
app.setName("Gear42");
const qualificationSetting = process.env.GEAR42_QUALIFICATION_DIR;
const qualificationRoot = qualificationSetting ?? "";
const electronGetPath = (name: string) =>
  app.getPath(name as Parameters<typeof app.getPath>[0]);
const productionPaths = {
  appData: electronGetPath("appData"),
  userData: electronGetPath("userData"),
  sessionData: electronGetPath("sessionData"),
  cache: electronGetPath("cache"),
  temp: electronGetPath("temp"),
  logs: electronGetPath("logs"),
};
let qualificationDataRoot: string | undefined;
if (qualificationSetting !== undefined) {
  qualificationDataRoot = configureQualification(
    qualificationRoot,
    productionPaths,
    {
      version: app.getVersion(),
      revision: process.env.GEAR42_GIT_REVISION ?? "unknown",
      schema: 16,
    },
  ).root;
} else if (app.isPackaged) {
  const appData = app.getPath("appData");
  const userData = packagedUserDataPath(appData);
  const sessionData = packagedSessionDataPath(appData);
  mkdirSync(sessionData, { recursive: true });
  app.setPath("userData", userData);
  app.setPath("sessionData", sessionData);
}
if (qualificationDataRoot) {
  const nativeOpenDialog = dialog.showOpenDialog.bind(dialog);
  const nativeSaveDialog = dialog.showSaveDialog.bind(dialog);
  const sessionRoot = qualificationDataRoot;
  mkdirSync(join(sessionRoot, "exports"), { recursive: true, mode: 0o700 });
  function guardedOpenDialog(
    options: Electron.OpenDialogOptions,
  ): Promise<Electron.OpenDialogReturnValue>;
  function guardedOpenDialog(
    window: BrowserWindow,
    options: Electron.OpenDialogOptions,
  ): Promise<Electron.OpenDialogReturnValue>;
  async function guardedOpenDialog(
    windowOrOptions: BrowserWindow | Electron.OpenDialogOptions,
    maybeOptions?: Electron.OpenDialogOptions,
  ) {
    const options =
      maybeOptions ?? (windowOrOptions as Electron.OpenDialogOptions);
    const safeOptions = {
      ...options,
      defaultPath:
        options.defaultPath &&
        qualificationPathInside(options.defaultPath, sessionRoot)
          ? options.defaultPath
          : sessionRoot,
    };
    const result = maybeOptions
      ? await nativeOpenDialog(windowOrOptions as BrowserWindow, safeOptions)
      : await nativeOpenDialog(safeOptions);
    if (
      !result.canceled &&
      result.filePaths.some(
        (path) => !qualificationPathInside(path, sessionRoot),
      )
    )
      throw Error("Selected files must be inside the qualification session");
    return result;
  }
  function guardedSaveDialog(
    options: Electron.SaveDialogOptions,
  ): Promise<Electron.SaveDialogReturnValue>;
  function guardedSaveDialog(
    window: BrowserWindow,
    options: Electron.SaveDialogOptions,
  ): Promise<Electron.SaveDialogReturnValue>;
  async function guardedSaveDialog(
    windowOrOptions: BrowserWindow | Electron.SaveDialogOptions,
    maybeOptions?: Electron.SaveDialogOptions,
  ) {
    const options =
      maybeOptions ?? (windowOrOptions as Electron.SaveDialogOptions);
    const suggested =
      options.defaultPath ?? join(sessionRoot, "exports", "export");
    const safeOptions = {
      ...options,
      defaultPath: qualificationPathInside(suggested, sessionRoot)
        ? suggested
        : join(sessionRoot, "exports", basename(suggested)),
    };
    const result = maybeOptions
      ? await nativeSaveDialog(windowOrOptions as BrowserWindow, safeOptions)
      : await nativeSaveDialog(safeOptions);
    if (
      !result.canceled &&
      result.filePath &&
      !qualificationPathInside(result.filePath, sessionRoot)
    )
      throw Error("Save destinations must be inside the qualification session");
    return result;
  }
  dialog.showOpenDialog = guardedOpenDialog;
  dialog.showSaveDialog = guardedSaveDialog;
}
app.whenReady().then(() => {
  const root = join(app.getPath("userData"), "catalogs");
  const repo = new SQLite(root);
  const service = new Service(repo);
  const secrets = new EnrichmentSecrets(
    credentialsPath(app.getPath("userData")),
    safeStorage,
    process.platform,
  );
  const enrichmentPreferences = new EnrichmentPreferences(
    join(app.getPath("userData"), "enrichment", "preferences.json"),
  );
  const enrichmentRequests = new Map<
    Electron.WebContents,
    { controller: AbortController; requestId: string }
  >();
  const enrichmentSearches = new Map<
    string,
    {
      owner: Electron.WebContents;
      articleId: string;
      revision: number;
      domain: string;
      identity: { brand: string; model: string; sku: string };
      model: string;
      propertyIds: string[];
      queryDigest: string;
      sources: import("./enrichment").SearchSource[];
      searchDurationMs: number;
      inputTokens: number;
      outputTokens: number;
      rejectedUrls: number;
      searchRequests: number;
      createdAt: number;
    }
  >();
  const enrichmentE2E =
    !app.isPackaged && process.env.GEAR42_ENRICHMENT_E2E === "1";
  const enrichmentTestKeys =
    enrichmentE2E && process.env.GEAR42_ENRICHMENT_TEST_KEYS
      ? process.env.GEAR42_ENRICHMENT_TEST_KEYS
      : undefined;
  let enrichmentFixtureCredentials: Partial<
    Record<"langsearch" | "openai", string>
  > = {};
  const enrichmentTestOrigin = enrichmentE2E
    ? (() => {
        const url = new URL(process.env.GEAR42_ENRICHMENT_E2E_ORIGIN ?? "");
        if (
          url.protocol !== "http:" ||
          url.hostname !== "127.0.0.1" ||
          !url.port ||
          url.pathname !== "/" ||
          url.search ||
          url.hash ||
          url.username ||
          url.password
        )
          throw Error("Invalid enrichment test origin");
        return url.origin;
      })()
    : "";
  const enrichmentFetch: typeof fetch = enrichmentE2E
    ? (input, init) => {
        const path = new URL(String(input)).pathname;
        return fetch(enrichmentTestOrigin + path, init);
      }
    : fetch;
  const lastEnrichmentByArticle = new Map<string, number>();
  const icon = nativeImage.createFromPath(
    join(app.getAppPath(), "resources/branding/gear42-icon.png"),
  );
  if (!icon.isEmpty() && process.platform === "darwin") app.dock?.setIcon(icon);
  function makeWindow(article = false) {
    const win = new BrowserWindow({
      width: article ? 940 : 1180,
      height: 760,
      minWidth: article ? 760 : 900,
      minHeight: 560,
      backgroundColor: "#121212",
      ...(!icon.isEmpty() ? { icon } : {}),
      webPreferences: {
        preload: join(__dirname, "preload.js"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    const page = win.webContents;
    page.setWindowOpenHandler(() => ({ action: "deny" }));
    page.on("will-navigate", (e) => e.preventDefault());
    page.on("destroyed", () => {
      enrichmentRequests.get(page)?.controller.abort();
      enrichmentRequests.delete(page);
    });
    return win;
  }
  const win = makeWindow(),
    page = win.webContents;
  function enrichmentCaller(e: Electron.IpcMainInvokeEvent) {
    if (
      e.senderFrame !== e.sender.mainFrame ||
      (e.sender !== page && !sheets.has(e.sender))
    )
      throw Error("Forbidden");
  }
  ipcMain.handle("appVersion", (e) => {
    if (e.senderFrame !== page.mainFrame) throw Error("Forbidden");
    return app.getVersion();
  });
  ipcMain.handle("qualificationMode", (e) => {
    if (e.senderFrame !== page.mainFrame) throw Error("Forbidden");
    return !!qualificationRoot;
  });
  ipcMain.handle("enrichmentCredentialStatus", async (e) => {
    enrichmentCaller(e);
    if (qualificationRoot && !enrichmentTestKeys)
      return { available: false, langsearch: false, openai: false };
    return enrichmentTestKeys
      ? {
          available: true,
          langsearch: !!enrichmentFixtureCredentials.langsearch,
          openai: !!enrichmentFixtureCredentials.openai,
        }
      : secrets.status();
  });
  ipcMain.handle("importEnrichmentCredentials", async (e) => {
    enrichmentCaller(e);
    if (qualificationRoot && !enrichmentTestKeys)
      throw Error("Provider credentials are disabled during qualification");
    if (
      !enrichmentTestKeys &&
      !(await safeStorage.isAsyncEncryptionAvailable())
    )
      throw Error("Secure credential storage unavailable");
    if (
      !enrichmentTestKeys &&
      process.platform === "linux" &&
      safeStorage.getSelectedStorageBackend() === "basic_text"
    )
      throw Error("Secure credential storage unavailable");
    const selected = enrichmentTestKeys
      ? { canceled: false, filePaths: [enrichmentTestKeys] }
      : await dialog.showOpenDialog(
          BrowserWindow.fromWebContents(e.sender) ?? win,
          {
            title:
              locale === "fr"
                ? "Choisir un fichier de clés API local"
                : "Choose a local API keys file",
            properties: ["openFile"],
            filters: [{ name: "JSON", extensions: ["json"] }],
          },
        );
    if (selected.canceled || !selected.filePaths[0]) return secrets.status();
    const path = selected.filePaths[0];
    if (statSync(path).size > 16384) throw Error("Credential file too large");
    const value = JSON.parse(readFileSync(path, "utf8")) as Record<
      string,
      unknown
    >;
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.keys(value).some((key) => !["langsearch", "openai"].includes(key))
    )
      throw Error("Invalid credential file");
    const credentials = {
      ...(typeof value.langsearch === "string"
        ? { langsearch: value.langsearch }
        : {}),
      ...(typeof value.openai === "string" ? { openai: value.openai } : {}),
    };
    if (enrichmentTestKeys) enrichmentFixtureCredentials = credentials;
    else await secrets.set(credentials);
    return enrichmentTestKeys
      ? {
          available: true,
          langsearch: !!enrichmentFixtureCredentials.langsearch,
          openai: !!enrichmentFixtureCredentials.openai,
        }
      : secrets.status();
  });
  ipcMain.handle("removeEnrichmentCredential", async (e, provider) => {
    enrichmentCaller(e);
    if (qualificationRoot && !enrichmentTestKeys)
      throw Error("Provider credentials are disabled during qualification");
    if (provider !== "langsearch" && provider !== "openai")
      throw Error("Invalid provider");
    const key = provider as "langsearch" | "openai";
    if (enrichmentTestKeys) delete enrichmentFixtureCredentials[key];
    else await secrets.remove(key);
    return enrichmentTestKeys
      ? {
          available: true,
          langsearch: !!enrichmentFixtureCredentials.langsearch,
          openai: !!enrichmentFixtureCredentials.openai,
        }
      : secrets.status();
  });
  ipcMain.handle("enrichmentModel", (e) => {
    enrichmentCaller(e);
    return enrichmentPreferences.getModel();
  });
  ipcMain.handle("openEnrichmentSource", async (e, value) => {
    sheetFor(e);
    if (typeof value !== "string") throw Error("Forbidden");
    const url = sourceHttpsUrl(value);
    if (!url) throw Error("Invalid source URL");
    await shell.openExternal(url);
    return true;
  });
  ipcMain.handle("setEnrichmentModel", (e, model) => {
    enrichmentCaller(e);
    return enrichmentPreferences.setModel(model);
  });
  ipcMain.handle("cancelEnrichment", (e, requestId) => {
    const sheet = sheetFor(e);
    const current = enrichmentRequests.get(e.sender);
    if (current && current.requestId === requestId) current.controller.abort();
    return !!current && current.requestId === requestId && !!sheet.article;
  });
  ipcMain.handle("enrichmentSources", async (e, request) => {
    const sheet = sheetFor(e);
    if (qualificationRoot && !enrichmentE2E)
      throw Error(
        "External enrichment providers are disabled during qualification",
      );
    if (enrichmentRequests.has(e.sender))
      throw Error("Enrichment already running");
    for (const [id, context] of enrichmentSearches)
      if (
        Date.now() - context.createdAt > 15 * 60_000 ||
        context.owner.isDestroyed()
      )
        enrichmentSearches.delete(id);
    const controller = new AbortController();
    const requestId = String(request?.requestId ?? "");
    enrichmentRequests.set(e.sender, { controller, requestId });
    try {
      if (
        !request ||
        typeof request.requestId !== "string" ||
        request.articleId !== sheet.article ||
        !Number.isSafeInteger(request.expectedRevision) ||
        !Array.isArray(request.propertyIds) ||
        request.propertyIds.length > 100 ||
        new Set(request.propertyIds).size !== request.propertyIds.length ||
        request.propertyIds.some((id: unknown) => typeof id !== "string") ||
        !["official", "expanded"].includes(request.scope)
      )
        throw Error("Invalid enrichment search request");
      const current = state(sheet.db, sheet.article).catalog.articles.find(
        (item) => item.id === sheet.article,
      );
      if (!current || current.revision !== request.expectedRevision)
        throw Error("Stale enrichment article");
      const snapshot = state(sheet.db, sheet.article).catalog;
      const brand = snapshot.directory.brand.find(
        (item) => item.id === current.identification?.brandId,
      );
      const domain = validDomain(brand?.officialDomain ?? "");
      if (!domain) throw Error("No official manufacturer domain configured");
      const identity = current.identification!;
      if (!identity.model.trim()) throw Error("Manufacturer model is required");
      const model = enrichmentPreferences.getModel();
      const definitions = snapshot.directory.dictionary.filter(
        (item) =>
          item.category === "property" &&
          !item.archived &&
          item.id !== fieldIds.net_kg &&
          request.propertyIds.includes(item.id),
      );
      if (definitions.length !== request.propertyIds.length)
        throw Error("Unknown enrichment property");
      const query = [
        request.scope === "official" ? `site:${domain}` : "",
        `"${identity.model}"`,
        identity.sku ? `"${identity.sku}"` : "",
        identity.family ? `"${identity.family}"` : "",
        ...definitions.map((item) => item.name),
        "manufacturer specifications manual datasheet",
      ]
        .filter(Boolean)
        .join(" ");
      const queryDigest = contentHash(
        JSON.stringify({
          domain,
          query,
          identity: [identity.brand, identity.model, identity.sku],
          propertyIds: request.propertyIds,
          model,
          scope: request.scope,
        }),
      );
      let prior;
      if (request.scope === "expanded") {
        prior = enrichmentSearches.get(String(request.priorSearchId ?? ""));
        if (
          !prior ||
          prior.owner !== e.sender ||
          prior.articleId !== current.id ||
          prior.revision !== current.revision ||
          JSON.stringify([...prior.propertyIds].sort()) !==
            JSON.stringify([...request.propertyIds].sort())
        )
          throw Error("Stale enrichment search");
      } else if (
        enrichmentSearches.size > 20 ||
        Date.now() - (lastEnrichmentByArticle.get(current.id) ?? 0) < 10_000
      ) {
        throw Error("Enrichment rate limit reached");
      }
      const langsearchKey = enrichmentTestKeys
        ? enrichmentFixtureCredentials.langsearch
        : await secrets.get("langsearch");
      if (!langsearchKey) throw Error("Enrichment providers not configured");
      lastEnrichmentByArticle.set(current.id, Date.now());
      const searchTimeoutMs = 60_000;
      const signal = AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(searchTimeoutMs),
      ]);
      const started = performance.now();
      let result: Awaited<ReturnType<typeof searchLangSearch>>;
      try {
        result = await searchLangSearch(
          langsearchKey,
          {
            query,
            domain: request.scope === "official" ? domain : null,
            count: 5,
            maxCharacters: 2500,
          },
          signal,
          enrichmentFetch,
        );
      } catch (error) {
        const diagnostic = timeoutDiagnostic(
          "LangSearch",
          signal.reason,
          searchTimeoutMs,
        );
        throw Error(
          "Search provider: " +
            (diagnostic ??
              (error instanceof Error ? error.message : "unknown failure")),
        );
      }
      const found = selectRelevantSources(
        result.sources.filter((source) => source.text.trim()),
        identity.model,
      );
      const existing = prior?.sources ?? [];
      const seen = new Set(existing.map((source) => source.url));
      const additions = found
        .filter((source) => !seen.has(source.url))
        .map((source, index) => ({ ...source, id: existing.length + index }));
      const sources = [...existing, ...additions].slice(0, 5);
      const searchId = prior ? String(request.priorSearchId) : randomUUID();
      const context = {
        owner: e.sender,
        articleId: current.id,
        revision: current.revision!,
        domain,
        identity: {
          brand: identity.brand,
          model: identity.model,
          sku: identity.sku,
        },
        model,
        propertyIds: [...request.propertyIds],
        queryDigest,
        sources,
        searchDurationMs:
          (prior?.searchDurationMs ?? 0) +
          Math.round(performance.now() - started),
        inputTokens: (prior?.inputTokens ?? 0) + result.inputTokens,
        outputTokens: (prior?.outputTokens ?? 0) + result.outputTokens,
        rejectedUrls: (prior?.rejectedUrls ?? 0) + result.rejectedUrls,
        searchRequests: (prior?.searchRequests ?? 0) + 1,
        createdAt: Date.now(),
      };
      enrichmentSearches.set(searchId, context);
      return {
        searchId,
        scope: request.scope as "official" | "expanded",
        sources,
        durationMs: Math.round(performance.now() - started),
        rejectedUrls: context.rejectedUrls,
      };
    } finally {
      enrichmentRequests.delete(e.sender);
    }
  });
  ipcMain.handle("enrichmentPreview", async (e, request) => {
    const sheet = sheetFor(e);
    if (qualificationRoot && !enrichmentE2E)
      throw Error(
        "External enrichment providers are disabled during qualification",
      );
    if (enrichmentRequests.has(e.sender))
      throw Error("Enrichment already running");
    const controller = new AbortController();
    enrichmentRequests.set(e.sender, {
      controller,
      requestId: String(request?.requestId ?? ""),
    });
    try {
      if (
        !request ||
        typeof request.requestId !== "string" ||
        request.articleId !== sheet.article ||
        !Number.isSafeInteger(request.expectedRevision) ||
        !Array.isArray(request.propertyIds) ||
        request.propertyIds.length > 100 ||
        new Set(request.propertyIds).size !== request.propertyIds.length ||
        request.propertyIds.some((id: unknown) => typeof id !== "string") ||
        (request.searchId !== undefined &&
          typeof request.searchId !== "string") ||
        (request.selectedSourceIds !== undefined &&
          (!Array.isArray(request.selectedSourceIds) ||
            request.selectedSourceIds.some(
              (id: unknown) => !Number.isSafeInteger(id),
            ))) ||
        (request.localSources !== undefined &&
          (!Array.isArray(request.localSources) ||
            request.localSources.length > 5 ||
            request.localSources.some((source: unknown) => {
              if (!source || typeof source !== "object") return true;
              const value = source as Record<string, unknown>;
              return (
                typeof value.id !== "string" ||
                value.id.length > 100 ||
                typeof value.title !== "string" ||
                value.title.length > 200 ||
                typeof value.text !== "string" ||
                !value.text.trim() ||
                value.text.length > 8000 ||
                !["file", "manual"].includes(String(value.origin)) ||
                !["pdf", "file", "paste"].includes(String(value.method)) ||
                typeof value.location !== "string" ||
                value.location.length > 100 ||
                typeof value.consultedAt !== "string" ||
                value.consultedAt.length > 40 ||
                typeof value.truncated !== "boolean"
              );
            })))
      )
        throw Error("Invalid enrichment request");
      const snapshot = state(sheet.db, sheet.article).catalog;
      const article = snapshot.articles.find(
        (item) => item.id === sheet.article,
      );
      if (!article || article.revision !== request.expectedRevision)
        throw Error("Stale enrichment article");
      const brand = snapshot.directory.brand.find(
        (item) => item.id === article.identification?.brandId,
      );
      const domain = validDomain(brand?.officialDomain ?? "") ?? "";
      const localInputs = (request.localSources ??
        []) as import("./enrichment").LocalEnrichmentSource[];
      if (!domain && !request.searchId && localInputs.length === 0)
        throw Error("No official manufacturer domain configured");
      const definitions = snapshot.directory.dictionary.filter(
        (item) =>
          item.category === "property" &&
          !item.archived &&
          item.id !== fieldIds.net_kg &&
          request.propertyIds.includes(item.id),
      );
      if (definitions.length !== request.propertyIds.length)
        throw Error("Unknown enrichment property");
      const targets: PropertyTarget[] = definitions.flatMap(
        (definition): PropertyTarget[] =>
          definition.kind === "compound"
            ? definition.policy.roles.map((role) => {
                const child = snapshot.directory.dictionary.find(
                  (item) =>
                    item.id === role.property && item.category === "property",
                );
                if (!child) throw Error("Invalid compound property role");
                return {
                  id: child.id,
                  roleId: role.id,
                  label: child.name,
                  kind: child.kind,
                  unitCodes: snapshot.directory.units
                    .filter((unit) => unit.quantity === child.quantity)
                    .map((unit) => unit.code),
                  allowedValues: snapshot.directory.dictionary
                    .filter(
                      (option) =>
                        option.category === "option" &&
                        option.list === child.list,
                    )
                    .slice(0, 25)
                    .map((option) => option.name.slice(0, 60)),
                };
              })
            : [
                {
                  id: definition.id,
                  roleId: null,
                  label: definition.name,
                  kind: definition.kind,
                  unitCodes: snapshot.directory.units
                    .filter((unit) => unit.quantity === definition.quantity)
                    .map((unit) => unit.code),
                  allowedValues: snapshot.directory.dictionary
                    .filter(
                      (option) =>
                        option.list === definition.list &&
                        option.category === "option",
                    )
                    .slice(0, 25)
                    .map((option) => option.name.slice(0, 60)),
                },
              ],
      );
      if (targets.length > 200) throw Error("Invalid enrichment target count");
      const model = enrichmentPreferences.getModel();
      const identity = article.identification!;
      if (!identity.model.trim()) throw Error("Manufacturer model is required");
      const query = [
        `site:${domain}`,
        `"${identity.model}"`,
        identity.sku ? `"${identity.sku}"` : "",
        identity.family ? `"${identity.family}"` : "",
        ...definitions.map((item) => item.name),
        "manufacturer specifications manual datasheet",
      ]
        .filter(Boolean)
        .join(" ");
      const requestDigest = contentHash(
        JSON.stringify({
          domain,
          query,
          identity: [identity.brand, identity.model, identity.sku],
          targets,
          model,
          providers: [
            ...(localInputs.length ? [] : ["langsearch-web-search-v1"]),
            "openai-responses-json-schema-v3-physical-fields",
          ],
          localSources: localInputs.map((source) => [
            source.id,
            source.origin,
            source.title,
            source.location,
            source.method,
            contentHash(source.text),
          ]),
        }),
      );
      const searchContext = request.searchId
        ? enrichmentSearches.get(request.searchId)
        : undefined;
      if (
        request.searchId &&
        (!searchContext ||
          searchContext.owner !== e.sender ||
          searchContext.articleId !== article.id ||
          searchContext.revision !== article.revision ||
          searchContext.model !== model ||
          JSON.stringify([...searchContext.propertyIds].sort()) !==
            JSON.stringify([...request.propertyIds].sort()))
      )
        throw Error("Stale enrichment search");
      const selectedSources = searchContext
        ? searchContext.sources.filter((source) =>
            request.selectedSourceIds?.includes(source.id),
          )
        : [];
      if (
        searchContext &&
        (selectedSources.length !== request.selectedSourceIds?.length ||
          !selectedSources.length ||
          selectedSources.some((source) => !sourceHttpsUrl(source.url)))
      )
        throw Error("Invalid selected enrichment sources");
      const localSources: import("./enrichment").SearchSource[] =
        localInputs.map((source, index) => ({
          id: 100 + index,
          title: basename(source.title.replaceAll("\\", "/")).slice(0, 200),
          url: "",
          text: source.text,
          official: false,
          publishedAt: null,
          contentHash: contentHash(source.text),
          origin: source.origin,
          location: source.location,
          method: source.method,
          truncated: source.truncated,
        }));
      if (
        new Set(localInputs.map((source) => source.id)).size !==
        localInputs.length
      )
        throw Error("Duplicate selected local source");
      const queryDigest = contentHash(
        JSON.stringify({
          requestDigest,
          selectedSources: [...selectedSources, ...localSources].map(
            (source) => [
              source.id,
              source.origin ?? "web",
              source.url,
              source.contentHash || contentHash(source.text),
            ],
          ),
        }),
      );
      const selectedTotal = selectedSources.length + localSources.length;
      if (!selectedTotal || selectedTotal > 5)
        throw Error("Select between one and five source excerpts");
      if (
        [...selectedSources, ...localSources].reduce(
          (total, source) => total + source.text.length,
          0,
        ) > 20_000
      )
        throw Error("Selected source text exceeds local limit");
      const cached = !searchContext
        ? sheet.db.cachedEnrichmentPreview(
            article.id,
            article.revision!,
            queryDigest,
          )
        : undefined;
      if (cached && !request.forceRefresh)
        return {
          ...cached,
          itemMatch: validateItemMatch(
            cached.itemMatch,
            {
              brand: identity.brand,
              model: identity.model,
              sku: identity.sku,
              variant: "",
            },
            cached.sources,
          ),
        };
      if (
        enrichmentRequests.size > 2 ||
        (!searchContext &&
          Date.now() - (lastEnrichmentByArticle.get(article.id) ?? 0) < 10_000)
      )
        throw Error("Enrichment rate limit reached");
      const needsWebSearch = !searchContext && localSources.length === 0;
      const langsearchKey = needsWebSearch
        ? enrichmentTestKeys
          ? enrichmentFixtureCredentials.langsearch
          : await secrets.get("langsearch")
        : undefined;
      const openaiKey = enrichmentTestKeys
        ? enrichmentFixtureCredentials.openai
        : await secrets.get("openai");
      if (!openaiKey || (needsWebSearch && !langsearchKey))
        throw Error("Enrichment providers not configured");
      if (!searchContext) lastEnrichmentByArticle.set(article.id, Date.now());
      const started = performance.now();
      let search: Awaited<ReturnType<typeof searchLangSearch>>;
      let sources: import("./enrichment").SearchSource[];
      let searchDurationMs: number;
      if (searchContext) {
        sources = [...selectedSources, ...localSources];
        searchDurationMs = searchContext.searchDurationMs;
        search = {
          sources: selectedSources,
          inputTokens: searchContext.inputTokens,
          outputTokens: searchContext.outputTokens,
          rejectedUrls: searchContext.rejectedUrls,
        };
      } else if (localSources.length) {
        sources = localSources;
        searchDurationMs = 0;
        search = {
          sources: localSources,
          inputTokens: 0,
          outputTokens: 0,
          rejectedUrls: 0,
        };
      } else {
        const searchTimeoutMs = 60_000;
        const searchSignal = AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(searchTimeoutMs),
        ]);
        const searchStarted = performance.now();
        try {
          search = await searchLangSearch(
            langsearchKey!,
            { query, domain, count: 3, maxCharacters: 2500 },
            searchSignal,
            enrichmentFetch,
          );
        } catch (error) {
          const diagnostic = timeoutDiagnostic(
            "LangSearch",
            searchSignal.reason,
            searchTimeoutMs,
          );
          if (diagnostic) throw Error(diagnostic);
          throw Error(
            "Search provider: " +
              (error instanceof Error ? error.message : "unknown failure"),
          );
        }
        searchDurationMs = Math.round(performance.now() - searchStarted);
        sources = selectRelevantSources(
          search.sources.filter((source) => source.text.trim()),
          identity.model,
        );
      }
      if (!sources.length) throw Error("No official source text found");
      const extractionStarted = performance.now();
      const extractionTimeoutMs = 90_000;
      const extractionSignal = AbortSignal.any([
        controller.signal,
        AbortSignal.timeout(extractionTimeoutMs),
      ]);
      let extraction: Awaited<ReturnType<typeof extractWithOpenAI>>;
      try {
        extraction = await extractWithOpenAI(
          openaiKey,
          {
            model,
            domain,
            identity: {
              brand: identity.brand,
              model: identity.model,
              sku: identity.sku,
              variant: "",
            },
            targets,
            sources,
          },
          extractionSignal,
          enrichmentFetch,
        );
      } catch (error) {
        const diagnostic = timeoutDiagnostic(
          "OpenAI",
          extractionSignal.reason,
          extractionTimeoutMs,
        );
        if (diagnostic) throw Error(diagnostic);
        throw Error(
          "Extraction provider: " +
            (error instanceof Error ? error.message : "unknown failure"),
        );
      }
      const extractionDurationMs = Math.round(
        performance.now() - extractionStarted,
      );
      const totalDurationMs = Math.round(performance.now() - started);
      const sessionId = randomUUID();
      const now = new Date().toISOString();
      const storedIds = sheet.db.storeEnrichmentPreview({
        sessionId,
        articleId: article.id,
        expectedRevision: article.revision!,
        searchProvider: searchContext
          ? localSources.length
            ? "langsearch+local"
            : "langsearch"
          : "local",
        extractionProvider: "openai",
        model,
        queryDigest,
        usage: {
          langsearchInput: search.inputTokens,
          langsearchOutput: search.outputTokens,
          openaiInput: extraction.inputTokens,
          openaiCachedInput: extraction.cachedInputTokens,
          openaiOutput: extraction.outputTokens,
          openaiReasoning: extraction.reasoningTokens,
          effectiveModel: extraction.effectiveModel,
          requests: {
            langsearch: searchContext?.searchRequests ?? 1,
            openai: 1,
          },
          searchDurationMs,
          extractionDurationMs,
          totalDurationMs,
          costEstimateUsd: null,
          costEstimateNote:
            "No current account rate card configured; consult provider billing usage.",
          itemMatch: extraction.item_match,
        },
        sources: sources.map((source) => ({
          ...source,
          contentHash: source.contentHash || contentHash(source.text),
          consultedAt: now,
        })),
        proposals: extraction.properties,
        discoveredProperties: extraction.discovered_properties,
        now,
      });
      if (request.searchId) enrichmentSearches.delete(request.searchId);
      return {
        cacheHit: false,
        sessionId,
        articleId: article.id,
        revision: article.revision,
        model,
        itemMatch: extraction.item_match,
        sources: sources.map((source) => ({ ...source, consultedAt: now })),
        proposals: extraction.properties.map((proposal, index) => ({
          id: storedIds.ids[index],
          ...proposal,
        })),
        discoveredProperties: extraction.discovered_properties.map(
          (candidate, index) => ({
            id: storedIds.discoveryIds[index],
            ...candidate,
          }),
        ),
        usage: {
          ...search,
          openaiInput: extraction.inputTokens,
          openaiCachedInput: extraction.cachedInputTokens,
          openaiOutput: extraction.outputTokens,
          openaiReasoning: extraction.reasoningTokens,
          requests: {
            langsearch: searchContext?.searchRequests ?? 1,
            openai: 1,
          },
          searchDurationMs,
          extractionDurationMs,
          totalDurationMs,
          effectiveModel: extraction.effectiveModel,
          costEstimateUsd: null,
          costEstimateNote:
            "No current account rate card configured; consult provider billing usage.",
        },
      };
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes("timed out after 30 seconds")
      )
        console.error("[enrichment] " + error.message);
      throw error;
    } finally {
      enrichmentRequests.delete(e.sender);
    }
  });
  let locale: Locale = "fr";
  function menu(lang: Locale) {
    locale = lang;
    Menu.setApplicationMenu(
      Menu.buildFromTemplate([
        {
          label: "Gear42",
          submenu: [
            {
              label: lang === "fr" ? "À propos de Gear42" : "About Gear42",
              click: () => {
                if (!win.isDestroyed()) {
                  win.show();
                  page.send("about");
                }
              },
            },
            { role: "quit" },
          ],
        },
        {
          label: lang === "fr" ? "Fichier" : "File",
          submenu: [
            {
              id: "import-csv",
              label: lang === "fr" ? "Importer un CSV…" : "Import CSV…",
              click: () => openExchangeWindow("import-csv"),
            },
            {
              id: "import-xlsx",
              label: lang === "fr" ? "Importer un XLSX…" : "Import XLSX…",
              click: () => openExchangeWindow("import-xlsx"),
            },
            { type: "separator" },
            {
              id: "export-csv",
              label: lang === "fr" ? "Exporter en CSV…" : "Export CSV…",
              click: () => openExchangeWindow("export-csv"),
            },
            {
              id: "export-xlsx",
              label: lang === "fr" ? "Exporter en XLSX…" : "Export XLSX…",
              click: () => openExchangeWindow("export-xlsx"),
            },
            { type: "separator" },
            {
              id: "exchange-open",
              label:
                lang === "fr"
                  ? "Autres formats et échanges complets…"
                  : "Other formats and complete exchanges…",
              click: () => openExchangeWindow(),
            },
          ],
        },
        { role: "editMenu" },
        { role: "viewMenu" },
        {
          label: lang === "fr" ? "Fenêtre" : "Window",
          submenu: [
            {
              label: lang === "fr" ? "Afficher le catalogue" : "Show catalog",
              accelerator: "CmdOrCtrl+Shift+K",
              click: () => {
                win.show();
                win.focus();
              },
            },
            { role: "minimize" },
            { role: "zoom" },
            { role: "close" },
            { type: "separator" },
            { role: "front" },
          ],
        },
      ]),
    );
  }
  menu(locale);
  function guard(win: BrowserWindow, db: SQLite) {
    win.webContents.on("will-prevent-unload", (e) => {
      const fr = db.read().locale === "fr";
      if (
        dialog.showMessageBoxSync(win, {
          message: fr ? "Abandonner les modifications ?" : "Discard changes?",
          buttons: fr ? ["Annuler", "Abandonner"] : ["Cancel", "Discard"],
          cancelId: 0,
        }) === 1
      )
        e.preventDefault();
      else quitting = false;
    });
  }
  const sessions = new Map<string, { version: number; demo: DemoState }>();
  const sheets = new Map<
    Electron.WebContents,
    {
      win: BrowserWindow;
      db: SQLite;
      article: string;
      enrich?: boolean;
      catalog: string;
    }
  >();
  const exchanges = new Map<
    Electron.WebContents,
    { win: BrowserWindow; catalog: string }
  >();
  let active = "",
    quitting = false;
  const exchangeOperations = new Set([
    "exportCsv",
    "exportXlsx",
    "exportCompleteXlsx",
    "templateCsv",
    "previewCsv",
    "importCsv",
    "importXlsx",
    "exportCompleteCsvBundle",
    "previewCompleteCsvBundle",
    "previewXlsx",
  ]);
  function exchangeFor(e: Electron.IpcMainInvokeEvent) {
    const exchange = exchanges.get(e.sender);
    return exchange && e.senderFrame === e.sender.mainFrame
      ? exchange
      : undefined;
  }
  function ownerWindow(e: Electron.IpcMainInvokeEvent) {
    if (e.senderFrame === page.mainFrame) {
      if (!active) throw Error("No active catalog");
      return win;
    }
    const exchange = exchangeFor(e);
    if (!exchange || exchange.catalog !== active)
      throw Error("Forbidden or stale exchange window");
    return exchange.win;
  }
  function closeStaleExchanges() {
    for (const exchange of exchanges.values())
      if (exchange.catalog !== active && !exchange.win.isDestroyed())
        exchange.win.close();
  }
  function openExchangeWindow(task?: string) {
    if (!active) return;
    const catalog = active;
    const child = makeWindow();
    const sender = child.webContents;
    exchanges.set(sender, { win: child, catalog });
    const title =
      locale === "fr"
        ? "Échanges de données — Gear42"
        : "Data exchange — Gear42";
    child.setTitle(title);
    child.webContents.on("page-title-updated", (event) => {
      event.preventDefault();
      child.setTitle(title);
    });
    child.webContents.once("did-finish-load", () => child.setTitle(title));
    child.on("closed", () => exchanges.delete(sender));
    child.loadFile(
      file,
      task ? { hash: `exchange-${task}` } : { hash: "exchange" },
    );
  }
  app.on("before-quit", () => {
    quitting = true;
  });
  win.on("close", (e) => {
    if (!quitting && sheets.size) {
      e.preventDefault();
      win.hide();
    }
  });
  app.on("activate", () => {
    if (!win.isDestroyed()) win.show();
  });
  function state(db: SQLite, article?: string): WindowState {
    const catalog = db.read();
    return {
      catalog,
      article,
      ...(sessions.get(catalog.id) ?? { version: 0, demo: {} }),
    };
  }
  function notify(snapshot: WindowState, except?: Electron.WebContents) {
    if (
      active === snapshot.catalog.id &&
      !page.isDestroyed() &&
      except !== page
    )
      page.send("state", snapshot);
    for (const [sender, sheet] of sheets)
      if (
        sheet.catalog === snapshot.catalog.id &&
        sender !== except &&
        !sender.isDestroyed()
      )
        sender.send("state", snapshot);
    for (const [sender, exchange] of exchanges)
      if (
        exchange.catalog === snapshot.catalog.id &&
        sender !== except &&
        !sender.isDestroyed()
      )
        sender.send("exchangeState", snapshot);
  }
  function sheetFor(e: Electron.IpcMainInvokeEvent) {
    const sheet = sheets.get(e.sender);
    if (!sheet || e.senderFrame !== e.sender.mainFrame)
      throw Error("Forbidden");
    return sheet;
  }
  ipcMain.handle("current", (e) => {
    const sheet = sheetFor(e);
    return { ...state(sheet.db, sheet.article), enrich: sheet.enrich };
  });
  ipcMain.handle("exchangeCurrent", (e) => {
    const exchange = exchangeFor(e);
    if (!exchange || exchange.catalog !== active)
      throw Error("Forbidden or stale exchange window");
    return state(repo);
  });
  ipcMain.handle("closeExchange", (e) => {
    const exchange = exchangeFor(e);
    if (!exchange) throw Error("Forbidden");
    exchange.win.close();
  });
  ipcMain.handle("backupCatalog", async (e) => {
    if (e.senderFrame !== page.mainFrame || !active) throw Error("Forbidden");
    const result = await dialog.showOpenDialog(win, {
      properties: ["openDirectory", "createDirectory"],
      defaultPath: root,
      title:
        locale === "fr"
          ? "Choisir le dossier de sauvegarde"
          : "Choose backup folder",
    });
    if (result.canceled || !result.filePaths[0]) return;
    if (active !== repo.read().id) throw Error("Stale catalog selection");
    return basename(repo.backupCatalog(result.filePaths[0], app.getVersion()));
  });
  ipcMain.handle("restoreCatalog", async (e) => {
    if (e.senderFrame !== page.mainFrame || !active) throw Error("Forbidden");
    const result = await dialog.showOpenDialog(win, {
      properties: ["openDirectory"],
      defaultPath: root,
      title:
        locale === "fr"
          ? "Choisir une sauvegarde Gear42"
          : "Choose a Gear42 backup",
    });
    if (result.canceled || !result.filePaths[0]) return;
    if (active !== repo.read().id) throw Error("Stale catalog selection");
    const restored = repo.restoreCatalogBackup(result.filePaths[0]);
    const catalog = service.open(restored.id);
    active = catalog.id;
    closeStaleExchanges();
    if (catalog.locale !== locale) menu(catalog.locale);
    const snapshot = state(repo);
    notify(snapshot);
    return snapshot;
  });
  ipcMain.handle("supplierFile", async (e) => {
    const sheet = sheetFor(e);
    const result = await dialog.showOpenDialog(sheet.win, {
      properties: ["openFile"],
      filters: [
        {
          name: "PDF / TXT / CSV / TSV",
          extensions: ["pdf", "txt", "csv", "tsv"],
        },
      ],
    });
    if (!result.canceled) {
      sheetFor(e);
      return supplierFile(result.filePaths[0]);
    }
  });
  ipcMain.handle("chooseImage", async (e) => {
    const sheet = sheetFor(e);
    const choice = await chooseImage(sheet.win);
    if (choice) return sheetFor(e).db.stage(choice.file, choice.source);
  });
  ipcMain.handle("chooseCsv", async (e) => {
    const owner = ownerWindow(e);
    const result = await dialog.showOpenDialog(owner, {
      properties: ["openFile"],
      filters: [{ name: "CSV UTF-8", extensions: ["csv"] }],
    });
    if (result.canceled) return;
    if (statSync(result.filePaths[0]).size > 16 * 1024 * 1024)
      throw Error("CSV exceeds 16 MiB");
    const source = new TextDecoder("utf-8", { fatal: true }).decode(
      readFileSync(result.filePaths[0]),
    );
    return {
      name: basename(result.filePaths[0]),
      source,
    };
  });
  ipcMain.handle("chooseCsvBundle", async (e) => {
    const owner = ownerWindow(e);
    const result = await dialog.showOpenDialog(owner, {
      properties: ["openDirectory"],
    });
    if (result.canceled || !result.filePaths[0]) return;
    const directory = result.filePaths[0];
    const names = [
      "Manifest.csv",
      "Articles.csv",
      "Answers.csv",
      "Presentation.csv",
      "Images.csv",
    ];
    const files: Record<string, string> = {};
    let total = 0;
    for (const name of names) {
      const path = join(directory, name);
      const stat = lstatSync(path);
      if (
        !stat.isFile() ||
        stat.isSymbolicLink() ||
        stat.size > 16 * 1024 * 1024
      )
        throw Error("Invalid CSV bundle file");
      total += stat.size;
      if (total > 16 * 1024 * 1024) throw Error("CSV bundle exceeds 16 MiB");
      files[name] = new TextDecoder("utf-8", { fatal: true }).decode(
        readFileSync(path),
      );
    }
    return { name: basename(directory), files };
  });
  ipcMain.handle("saveCsvBundle", async (e, files: Record<string, string>) => {
    if (!files || typeof files !== "object") throw Error("Forbidden");
    const owner = ownerWindow(e);
    const names = [
      "Manifest.csv",
      "Articles.csv",
      "Answers.csv",
      "Presentation.csv",
      "Images.csv",
    ];
    if (
      Object.keys(files).sort().join("|") !== [...names].sort().join("|") ||
      names.some((name) => typeof files[name] !== "string")
    )
      throw Error("Invalid CSV bundle");
    const total = names.reduce(
      (size, name) => size + Buffer.byteLength(files[name], "utf8"),
      0,
    );
    if (total > 16 * 1024 * 1024) throw Error("CSV bundle exceeds 16 MiB");
    const result = await dialog.showOpenDialog(owner, {
      properties: ["openDirectory", "createDirectory"],
    });
    if (result.canceled || !result.filePaths[0]) return false;
    const id = randomUUID();
    const temporary = join(result.filePaths[0], ".gear42-" + id + ".tmp");
    const destination = join(
      result.filePaths[0],
      "Gear42-complete-" +
        new Date().toISOString().replace(/[:.]/g, "-") +
        "-" +
        id.slice(0, 8),
    );
    mkdirSync(temporary);
    try {
      for (const name of names)
        writeFileSync(join(temporary, name), "\uFEFF" + files[name], {
          encoding: "utf8",
          flag: "wx",
        });
      renameSync(temporary, destination);
      return true;
    } catch (error) {
      rmSync(temporary, { recursive: true, force: true });
      throw error;
    }
  });
  ipcMain.handle("chooseXlsx", async (e) => {
    const owner = ownerWindow(e);
    const result = await dialog.showOpenDialog(owner, {
      properties: ["openFile"],
      filters: [{ name: "Excel Open XML (XLSX)", extensions: ["xlsx"] }],
    });
    if (result.canceled) return;
    const path = result.filePaths[0];
    if (statSync(path).size > 16 * 1024 * 1024)
      throw Error("XLSX exceeds 16 MiB");
    return { name: basename(path), bytes: readFileSync(path) };
  });
  ipcMain.handle("saveXlsx", async (e, bytes: Uint8Array) => {
    if (!(bytes instanceof Uint8Array)) throw Error("Forbidden");
    const owner = ownerWindow(e);
    if (bytes.byteLength > 16 * 1024 * 1024) throw Error("XLSX exceeds 16 MiB");
    const result = await dialog.showSaveDialog(owner, {
      defaultPath: "gear42-catalog.xlsx",
      filters: [{ name: "Excel Open XML (XLSX)", extensions: ["xlsx"] }],
    });
    if (result.canceled || !result.filePath) return false;
    const temporary = result.filePath + "." + randomUUID() + ".tmp";
    try {
      writeFileSync(temporary, bytes, { flag: "wx" });
      renameSync(temporary, result.filePath);
      return true;
    } catch (error) {
      try {
        unlinkSync(temporary);
      } catch {
        /* no temporary file */
      }
      throw error;
    }
  });
  ipcMain.handle("saveCsv", async (e, content: string) => {
    if (typeof content !== "string") throw Error("Forbidden");
    const owner = ownerWindow(e);
    const result = await dialog.showSaveDialog(owner, {
      defaultPath: "gear42-catalog.csv",
      filters: [{ name: "CSV UTF-8", extensions: ["csv"] }],
    });
    if (result.canceled || !result.filePath) return false;
    const temporary = result.filePath + "." + randomUUID() + ".tmp";
    try {
      writeFileSync(temporary, "\uFEFF" + content, {
        encoding: "utf8",
        flag: "wx",
      });
      renameSync(temporary, result.filePath);
      return true;
    } catch (error) {
      try {
        unlinkSync(temporary);
      } catch {}
      throw error;
    }
  });
  const printing = new Set<BrowserWindow>();
  ipcMain.handle("internalPDF", async (e, request: SheetRequest) => {
    const sheet = sheetFor(e);
    if (printing.has(sheet.win)) return "failed";
    printing.add(sheet.win);
    const { db, article, win } = sheet;
    let attempt = "",
      html = "";
    const read = () => {
      const c = db.read(),
        s = internalSheet(c, article, request, (p) => db.preview(p));
      const pub = request.publication;
      if (pub) {
        if (
          (s.image
            ? c.articles.find((a) => a.id === article)?.image?.id
            : "") !== pub.imageId
        )
          throw Error("Stale sheet");
        if (!publishable(s, pub)) throw Error("Blocked");
      }
      return s;
    };
    try {
      attempt = db.startGeneration(article, request);
      const result = await exportSheet(
        win,
        () => {
          const s = read();
          html = sheetHTML(s);
          return s;
        },
        (tmp, path, original) =>
          db.finishGeneration(attempt, tmp, path, original, () =>
            sheetHTML(read()),
          ),
      );
      if (result === "cancelled") db.generationResult(attempt, result, html);
      return result;
    } catch (error) {
      const result =
        error instanceof Error && error.message === "Stale sheet"
          ? "stale"
          : error instanceof Error && error.message === "Blocked"
            ? "blocked"
            : "failed";
      if (attempt) db.generationResult(attempt, result, html);
      return result;
    } finally {
      printing.delete(win);
      if (win.isDestroyed()) db.close();
    }
  });
  ipcMain.handle("generations", (e) => {
    const { db, article } = sheetFor(e);
    return db.generations(article);
  });
  ipcMain.handle("history", (e) => {
    const sheet = sheetFor(e);
    return sheet.db.history(sheet.article);
  });
  ipcMain.handle("restore", (e, request) => {
    const { db, article } = sheetFor(e);
    const current = db.read().articles.find((a) => a.id === article)!;
    new Service(db).update(article, {
      ...current,
      revision: request.revision,
      restore: request,
    });
    const result = state(db, article);
    notify(result);
    return result;
  });
  ipcMain.handle("commit", (e, version, demo, data, previous) => {
    const { db, catalog, article } = sheetFor(e);
    const latest = sessions.get(catalog) ?? { version: 0, demo: {} };
    if (version !== latest.version) {
      if (!previous || version > latest.version) throw Error("Stale draft");
      demo = mergeSession(previous, demo, latest.demo);
    }
    if (data) {
      new Service(db).update(article, data);
    }
    sessions.set(catalog, { version: latest.version + 1, demo });
    const snapshot = state(db);
    notify(snapshot, e.sender);
    return snapshot;
  });
  const file = join(__dirname, "../web/index.html");
  ipcMain.handle("search", (e, query) => {
    if (e.senderFrame !== page.mainFrame || !active || query.catalog !== active)
      throw Error("Forbidden");
    return service.search(query);
  });
  ipcMain.handle("rebuildSearch", (e, id) => {
    if (e.senderFrame !== page.mainFrame || !active || id !== active)
      throw Error("Forbidden");
    service.rebuildSearch(id);
  });
  ipcMain.handle("articleAction", (e, action) => {
    if (
      e.senderFrame !== page.mainFrame ||
      !active ||
      action.catalog !== active
    )
      throw Error("Forbidden");
    const result = service.articleAction(action);
    notify(state(repo));
    return result;
  });
  ipcMain.handle("showArticle", (e, article: string, enrich = false) => {
    if (
      e.senderFrame !== page.mainFrame ||
      !active ||
      !repo.read().articles.some((a) => a.id === article)
    )
      throw Error("Forbidden");
    for (const sheet of sheets.values())
      if (sheet.catalog === active && sheet.article === article) {
        if (sheet.win.isMinimized()) sheet.win.restore();
        sheet.win.show();
        sheet.win.focus();
        if (enrich)
          sheet.win.webContents.send("state", {
            ...state(sheet.db, article),
            enrich: true,
          });
        return;
      }
    const db = new SQLite(root);
    db.open(active);
    const child = makeWindow(true),
      sender = child.webContents;
    const area = screen.getDisplayMatching(win.getBounds()).workArea;
    const step = (sheets.size % 5) * 30;
    const width = Math.min(940, area.width),
      height = Math.min(760, area.height - step);
    child.setBounds({
      width,
      height,
      x: area.x + Math.max(0, area.width - width - 24 - step),
      y:
        area.y + Math.max(0, Math.floor((area.height - height) / 2) + step / 2),
    });
    sheets.set(sender, { win: child, db, article, enrich, catalog: active });
    guard(child, db);
    child.on("closed", () => {
      sheets.delete(sender);
      if (!quitting && !sheets.size && !win.isDestroyed() && !win.isVisible())
        win.show();
      if (!printing.has(child)) db.close();
    });
    child.loadFile(file, { hash: "article" });
  });
  for (const key of [
    "list",
    "create",
    "open",
    "preferences",
    "manage",
    "exportCsv",
    "exportXlsx",
    "exportCompleteXlsx",
    "templateCsv",
    "previewCsv",
    "importCsv",
    "importXlsx",
    "exportCompleteCsvBundle",
    "previewCompleteCsvBundle",
    "previewXlsx",
  ] as const) {
    ipcMain.handle(key, (e, ...args) => {
      if (key === "manage" && e.senderFrame !== page.mainFrame) {
        const { db } = sheetFor(e);
        const edit = args[0];
        if (!["dictionary", "brand", "family"].includes(edit?.section))
          throw Error("Forbidden");
        const { fromEnrichment: _fromEnrichment, ...safeEdit } = edit;
        const result = new Service(db).manage({ ...safeEdit, fromSheet: true });
        notify(state(db));
        return result;
      }
      const exchange = exchangeFor(e);
      if (
        e.senderFrame !== page.mainFrame &&
        (!exchange ||
          exchange.catalog !== active ||
          !exchangeOperations.has(key))
      )
        throw Error("Forbidden or stale exchange window");
      const result = Reflect.apply(service[key], service, args);
      if (result && typeof result.then === "function") return result;
      if (key === "importCsv" || key === "importXlsx")
        notify(state(repo), e.sender);
      if (result.locale) {
        active = result.id;
        closeStaleExchanges();
        if (result.locale !== locale) menu(result.locale);
        notify(state(repo));
      }
      return result;
    });
  }
  app.on("will-quit", () => repo.close());
  win.loadFile(file);
});
app.on("window-all-closed", () => app.quit());
