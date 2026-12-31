import { BrowserWindow, dialog } from "electron";
import { randomUUID } from "node:crypto";
import { writeFile, unlink } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { sheetHTML, type InternalSheet } from "./internal-sheet";

export async function exportSheet(
  parent: BrowserWindow,
  read: () => InternalSheet,
  finish: (temporary: string, path: string, html: string) => void,
) {
  const sheet = read(),
    en = sheet.lang === "en";
  const result = await dialog.showSaveDialog(parent, {
    title: sheet.publication
      ? en
        ? "Product PDF"
        : "Fiche produit PDF"
      : en
        ? "Internal draft PDF"
        : "PDF interne · Brouillon",
    defaultPath:
      sheet.code.replace(/[^a-z0-9_-]/gi, "_") +
      "-R" +
      sheet.revision +
      "-" +
      sheet.lang +
      (sheet.publication
        ? sheet.summary
          ? "-summary.pdf"
          : "-detail.pdf"
        : en
          ? "-draft.pdf"
          : "-brouillon.pdf"),
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (result.canceled || !result.filePath) return "cancelled";
  const path = result.filePath;
  if (extname(path).toLowerCase() !== ".pdf") throw Error("PDF required");
  const printer = new BrowserWindow({
    show: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      javascript: false,
    },
  });
  try {
    printer.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    printer.webContents.on("will-navigate", (e) => e.preventDefault());
    await printer.loadURL(
      "data:text/html;charset=utf-8," + encodeURIComponent(sheetHTML(sheet)),
    );
    const pdf = await printer.webContents.printToPDF({
      pageSize: "A4",
      preferCSSPageSize: true,
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: `<div style="width:100%;margin:0 17mm;font:9px Arial;color:#445766;display:flex;justify-content:space-between"><span>Gear42 · ${sheet.publication ? (en ? "Product sheet" : "Fiche produit") : en ? "Internal draft" : "Brouillon interne"} · R${sheet.revision}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    });
    const temp = join(dirname(path), "." + randomUUID() + ".tmp");
    try {
      await writeFile(temp, pdf, { flag: "wx", mode: 0o600, flush: true });
      if (parent.isDestroyed()) throw Error("Stale sheet");
      finish(temp, path, sheetHTML(sheet));
    } catch (error) {
      await unlink(temp).catch(() => {});
      throw error;
    }
    return "saved";
  } finally {
    if (!printer.isDestroyed()) printer.destroy();
  }
}
