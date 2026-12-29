import { app, BrowserWindow, Menu, ipcMain, dialog } from "electron";
import { join } from "node:path";
import { SQLite } from "./sqlite";
import { Service, Locale } from "./service";
app.setName("Gear42");
app.whenReady().then(() => {
  const repo = new SQLite(join(app.getPath("userData"), "catalogs"));
  const service = new Service(repo);
  const win = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 900,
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
              click: () => page.send("about"),
            },
            { role: "quit" },
          ],
        },
        { role: "editMenu" },
        { role: "viewMenu" },
      ]),
    );
  }
  menu(locale);
  page.on("will-prevent-unload", (e) => {
    const fr = locale === "fr";
    if (
      dialog.showMessageBoxSync(win, {
        message: fr ? "Abandonner les modifications ?" : "Discard changes?",
        buttons: fr ? ["Annuler", "Abandonner"] : ["Cancel", "Discard"],
        cancelId: 0,
      }) === 1
    )
      e.preventDefault();
  });
  for (const key of [
    "list",
    "create",
    "open",
    "preferences",
    "rename",
  ] as const) {
    ipcMain.handle(key, (event, ...args) => {
      if (event.senderFrame !== page.mainFrame) throw Error("Forbidden");
      const result = Reflect.apply(service[key], service, args);
      if (result.locale && result.locale !== locale) menu(result.locale);
      return result;
    });
  }
  app.on("will-quit", () => repo.close());
  win.loadFile(join(__dirname, "../web/index.html"));
});
app.on("window-all-closed", () => app.quit());
