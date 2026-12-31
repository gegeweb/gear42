import { parentPort, workerData } from "node:worker_threads";
import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const task = getDocument({
  data: new Uint8Array(readFileSync(workerData)),
  isEvalSupported: false,
  useSystemFonts: false,
  stopAtErrors: true,
});
const doc = await task.promise;
if (doc.numPages > 150) throw Error("Too many pages");
const pages = [];
let length = 0;
for (let page = 1; page <= doc.numPages; page++) {
  const p = await doc.getPage(page);
  const content = await p.getTextContent();
  let text = "",
    y;
  for (const item of content.items) {
    if (!("str" in item)) continue;
    const row = item.transform[5];
    if (y !== undefined && Math.abs(row - y) > 3 && !text.endsWith("\n"))
      text += "\n";
    text += item.str + (item.hasEOL ? "\n" : " ");
    y = row;
  }
  length += text.length;
  if (length > 500000) throw Error("Too much text");
  pages.push(text.trim());
  p.cleanup();
}
await task.destroy();
parentPort.postMessage(pages);
