import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "./service";
const bridge: Bridge = {
  list: () => ipcRenderer.invoke("list"),
  create: (name) => ipcRenderer.invoke("create", name),
  open: (id) => ipcRenderer.invoke("open", id),
  showArticle: (id) => ipcRenderer.invoke("showArticle", id),
  current: () => ipcRenderer.invoke("current"),
  commit: (version, demo, data) =>
    ipcRenderer.invoke("commit", version, demo, data),
  onState: (callback) => {
    ipcRenderer.on("state", (_, state) => callback(state));
  },
  preferences: (locale, theme) =>
    ipcRenderer.invoke("preferences", locale, theme),
  onAbout: (callback) => ipcRenderer.on("about", () => callback()),
};
contextBridge.exposeInMainWorld("gear", bridge);
