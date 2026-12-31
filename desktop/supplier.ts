import { Worker } from "node:worker_threads";
import { basename, join, extname } from "node:path";
import { lstatSync, readFileSync } from "node:fs";

export async function supplierFile(path: string) {
  const stat = lstatSync(path),
    ext = extname(path).toLowerCase();
  if (
    !stat.isFile() ||
    stat.size > 16000000 ||
    ![".pdf", ".txt", ".csv", ".tsv"].includes(ext)
  )
    throw Error("Invalid supplier file");
  const name = basename(path);
  if (ext !== ".pdf") {
    if (stat.size > 500000) throw Error("Text too long");
    return {
      name,
      pages: [
        new TextDecoder("utf8", { fatal: true }).decode(readFileSync(path)),
      ],
      pdf: false,
    };
  }
  const pages = await new Promise<string[]>((resolve, reject) => {
    const worker = new Worker(
      join(__dirname, "../../desktop/supplier-worker.mjs"),
      { workerData: path, resourceLimits: { maxOldGenerationSizeMb: 256 } },
    );
    const timer = setTimeout(() => {
      void worker.terminate();
      reject(Error("PDF timeout"));
    }, 20000);
    worker.once("message", resolve);
    worker.once("error", reject);
    worker.once("exit", () => {
      clearTimeout(timer);
      reject(Error("PDF extraction failed"));
    });
  });
  return { name, pages, pdf: true };
}
