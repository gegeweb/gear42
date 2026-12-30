import { mergeSession } from "./history";
import { app, BrowserWindow, Menu, ipcMain, dialog, screen } from "electron";
import { join } from "node:path";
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
    { win: BrowserWindow; db: SQLite; article: string; catalog: string }
  >();
  let active = "",
    quitting = false;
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
  }
  function sheetFor(e: Electron.IpcMainInvokeEvent) {
    const sheet = sheets.get(e.sender);
    if (!sheet || e.senderFrame !== e.sender.mainFrame)
      throw Error("Forbidden");
    return sheet;
  }
  ipcMain.handle("current", (e) => {
    const sheet = sheetFor(e);
    return state(sheet.db, sheet.article);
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
  ipcMain.handle("showArticle", (e, article: string) => {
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
    sheets.set(sender, { win: child, db, article, catalog: active });
    guard(child, db);
    child.on("closed", () => {
      sheets.delete(sender);
      if (!quitting && !sheets.size && !win.isDestroyed() && !win.isVisible())
        win.show();
      db.close();
    });
    child.loadFile(file, { hash: "article" });
  });
  for (const key of [
    "list",
    "create",
    "open",
    "preferences",
    "manage",
  ] as const) {
    ipcMain.handle(key, (e, ...args) => {
      if (e.senderFrame !== page.mainFrame) throw Error("Forbidden");
      const result = Reflect.apply(service[key], service, args);
      if (result.locale) {
        active = result.id;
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
