import { contextBridge, ipcRenderer } from "electron";
import type { Bridge } from "./service";
const bridge: Bridge = {
  list: () => ipcRenderer.invoke("list"),
  create: (name) => ipcRenderer.invoke("create", name),
  open: (id) => ipcRenderer.invoke("open", id),
  rename: (id, name) => ipcRenderer.invoke("rename", id, name),
  preferences: (locale, theme) =>
    ipcRenderer.invoke("preferences", locale, theme),
  onAbout: (callback) => ipcRenderer.on("about", () => callback()),
};
contextBridge.exposeInMainWorld("gear", bridge);
