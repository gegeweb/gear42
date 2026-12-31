import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "./service";
const bridge: Bridge = {
  manage: (edit) => ipcRenderer.invoke("manage", edit),
  exportCsv: () => ipcRenderer.invoke("exportCsv"),
  templateCsv: () => ipcRenderer.invoke("templateCsv"),
  previewCsv: (source) => ipcRenderer.invoke("previewCsv", source),
  importCsv: (plan) => ipcRenderer.invoke("importCsv", plan),
  chooseCsv: () => ipcRenderer.invoke("chooseCsv"),
  saveCsv: (content) => ipcRenderer.invoke("saveCsv", content),
  search: (query) => ipcRenderer.invoke("search", query),
  rebuildSearch: (id) => ipcRenderer.invoke("rebuildSearch", id),
  articleAction: (action) => ipcRenderer.invoke("articleAction", action),
  list: () => ipcRenderer.invoke("list"),
  create: (name) => ipcRenderer.invoke("create", name),
  open: (id) => ipcRenderer.invoke("open", id),
  showArticle: (id, enrich) => ipcRenderer.invoke("showArticle", id, enrich),
  supplierFile: () => ipcRenderer.invoke("supplierFile"),
  chooseImage: () => ipcRenderer.invoke("chooseImage"),
  generations: () => ipcRenderer.invoke("generations"),
  internalPDF: (request) => ipcRenderer.invoke("internalPDF", request),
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
