import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "./service";
const bridge: Bridge = {
  manage: (edit) => ipcRenderer.invoke("manage", edit),
  search: (query) => ipcRenderer.invoke("search", query),
  rebuildSearch: (id) => ipcRenderer.invoke("rebuildSearch", id),
  articleAction: (action) => ipcRenderer.invoke("articleAction", action),
  list: () => ipcRenderer.invoke("list"),
  create: (name) => ipcRenderer.invoke("create", name),
  open: (id) => ipcRenderer.invoke("open", id),
  showArticle: (id) => ipcRenderer.invoke("showArticle", id),
  history: () => ipcRenderer.invoke("history"),
  restore: (request) => ipcRenderer.invoke("restore", request),
  current: () => ipcRenderer.invoke("current"),
  commit: (version, demo, data, previous) =>
    ipcRenderer.invoke("commit", version, demo, data, previous),
  onState: (callback) => {
    ipcRenderer.on("state", (_, state) => callback(state));
  },
  preferences: (locale, theme) =>
    ipcRenderer.invoke("preferences", locale, theme),
  onAbout: (callback) => ipcRenderer.on("about", () => callback()),
};
contextBridge.exposeInMainWorld("gear", bridge);
