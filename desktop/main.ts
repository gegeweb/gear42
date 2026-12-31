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
import { app, BrowserWindow, Menu, ipcMain, dialog, screen } from "electron";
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
app.setName("Gear42");
app.whenReady().then(() => {
  const root = join(app.getPath("userData"), "catalogs");
  const repo = new SQLite(root);
  const service = new Service(repo);
  function makeWindow(article = false) {
    const win = new BrowserWindow({
      width: article ? 940 : 1180,
      height: 760,
      minWidth: article ? 760 : 900,
      minHeight: 560,
      backgroundColor: "#121212",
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
    return win;
  }
  const win = makeWindow(),
    page = win.webContents;
  ipcMain.handle("appVersion", (e) => {
    if (e.senderFrame !== page.mainFrame) throw Error("Forbidden");
    return app.getVersion();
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
    child.setTitle(
      locale === "fr"
        ? "Échanges de catalogue · Gear42"
        : "Catalog exchange · Gear42",
    );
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
    if (data) new Service(db).update(article, data);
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
        if (edit?.section !== "dictionary") throw Error("Forbidden");
        const result = new Service(db).manage({ ...edit, fromSheet: true });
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
