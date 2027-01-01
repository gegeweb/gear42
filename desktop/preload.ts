import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "./service";
const bridge: Bridge = {
  manage: (edit) => ipcRenderer.invoke("manage", edit),
  exportCsv: () => ipcRenderer.invoke("exportCsv"),
  templateCsv: () => ipcRenderer.invoke("templateCsv"),
  previewCsv: (source) => ipcRenderer.invoke("previewCsv", source),
  importCsv: (plan) => ipcRenderer.invoke("importCsv", plan),
  importXlsx: (plan) => ipcRenderer.invoke("importXlsx", plan),
  chooseCsv: () => ipcRenderer.invoke("chooseCsv"),
  saveCsv: (content) => ipcRenderer.invoke("saveCsv", content),
  chooseCsvBundle: () => ipcRenderer.invoke("chooseCsvBundle"),
  saveCsvBundle: (files) => ipcRenderer.invoke("saveCsvBundle", files),
  exportXlsx: () => ipcRenderer.invoke("exportXlsx"),
  exportCompleteXlsx: () => ipcRenderer.invoke("exportCompleteXlsx"),
  exportCompleteCsvBundle: () => ipcRenderer.invoke("exportCompleteCsvBundle"),
  previewCompleteCsvBundle: (files) =>
    ipcRenderer.invoke("previewCompleteCsvBundle", files),
  previewXlsx: (bytes) => ipcRenderer.invoke("previewXlsx", bytes),
  chooseXlsx: () => ipcRenderer.invoke("chooseXlsx"),
  saveXlsx: (bytes) => ipcRenderer.invoke("saveXlsx", bytes),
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
  backupCatalog: () => ipcRenderer.invoke("backupCatalog"),
  restoreCatalog: () => ipcRenderer.invoke("restoreCatalog"),
  appVersion: () => ipcRenderer.invoke("appVersion"),
  qualificationMode: () => ipcRenderer.invoke("qualificationMode"),
  enrichmentCredentialStatus: () =>
    ipcRenderer.invoke("enrichmentCredentialStatus"),
  importEnrichmentCredentials: () =>
    ipcRenderer.invoke("importEnrichmentCredentials"),
  removeEnrichmentCredential: (provider) =>
    ipcRenderer.invoke("removeEnrichmentCredential", provider),
  enrichmentPreview: (request) =>
    ipcRenderer.invoke("enrichmentPreview", request),
  enrichmentSources: (request) =>
    ipcRenderer.invoke("enrichmentSources", request),
  openEnrichmentSource: (url) =>
    ipcRenderer.invoke("openEnrichmentSource", url),
  cancelEnrichment: (requestId) =>
    ipcRenderer.invoke("cancelEnrichment", requestId),
  enrichmentModel: () => ipcRenderer.invoke("enrichmentModel"),
  setEnrichmentModel: (model) =>
    ipcRenderer.invoke("setEnrichmentModel", model),
  exchangeCurrent: () => ipcRenderer.invoke("exchangeCurrent"),
  closeExchange: () => ipcRenderer.invoke("closeExchange"),
  onExchangeState: (callback) => {
    ipcRenderer.on("exchangeState", (_, state) => callback(state));
  },
};
contextBridge.exposeInMainWorld("gear", bridge);
