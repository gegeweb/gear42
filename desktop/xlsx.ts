import { Worker } from "node:worker_threads";
import { join } from "node:path";

export type WorkbookSheet = {
  name: string;
  rows: (string | number | boolean | null)[][];
};
export type WorkbookData = { sheets: { name: string; rows: string[][] }[] };
const maxFileBytes = 16 * 1024 * 1024;

function inspectZip(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lowerBound = Math.max(0, bytes.byteLength - 65_557);
  let end = -1;
  for (let i = bytes.byteLength - 22; i >= lowerBound; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      end = i;
      break;
    }
  }
  if (end < 0 || end + 22 > bytes.byteLength)
    throw Error("Malformed XLSX ZIP directory");
  if (
    view.getUint16(end + 4, true) !== 0 ||
    view.getUint16(end + 6, true) !== 0 ||
    view.getUint16(end + 8, true) !== view.getUint16(end + 10, true) ||
    end + 22 + view.getUint16(end + 20, true) !== bytes.byteLength
  )
    throw Error("Multi-disk or trailing-data XLSX files are not supported");
  const entries = view.getUint16(end + 10, true);
  const directorySize = view.getUint32(end + 12, true);
  const directoryOffset = view.getUint32(end + 16, true);
  if (
    entries === 0xffff ||
    directorySize === 0xffffffff ||
    directoryOffset === 0xffffffff ||
    entries > 10_000 ||
    directoryOffset + directorySize > end
  )
    throw Error("Unsupported or excessive XLSX ZIP directory");
  let offset = directoryOffset;
  for (let index = 0; index < entries; index++) {
    if (offset + 46 > end || view.getUint32(offset, true) !== 0x02014b50)
      throw Error("Malformed XLSX ZIP directory entry");
    const flags = view.getUint16(offset + 8, true);
    if (flags & 1) throw Error("Encrypted XLSX files are not supported");
    const nameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const next = offset + 46 + nameLength + extraLength + commentLength;
    if (next > end) throw Error("Malformed XLSX ZIP directory entry");
    const name = new TextDecoder().decode(
      bytes.subarray(offset + 46, offset + 46 + nameLength),
    );
    if (
      /^(?:xl\/)?vbaProject\.bin$/i.test(name) ||
      /\/vbaProject\.bin$/i.test(name)
    )
      throw Error("XLSX files containing VBA macros are not supported");
    offset = next;
  }
  if (offset !== directoryOffset + directorySize)
    throw Error("Malformed XLSX ZIP directory size");
}

function run<T>(data: object): Promise<T> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(join(__dirname, "xlsx-worker.mjs"), {
      workerData: data,
      resourceLimits: { maxOldGenerationSizeMb: 256 },
    });
    let settled = false;
    const finish = (error?: Error, value?: T) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value!);
    };
    const timer = setTimeout(() => {
      void worker.terminate();
      finish(Error("XLSX operation timed out"));
    }, 20000);
    worker.once("message", (result: { ok: boolean; error?: string } & T) => {
      if (!result?.ok) finish(Error(result?.error || "XLSX operation failed"));
      else finish(undefined, result);
    });
    worker.once("error", (error) => finish(error));
    worker.once("exit", (code) => {
      if (code !== 0) finish(Error("XLSX worker stopped unexpectedly"));
    });
  });
}

export async function readXlsx(bytes: Uint8Array): Promise<WorkbookData> {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength > maxFileBytes)
    throw Error("XLSX file exceeds 16 MiB");
  if (
    bytes.length < 4 ||
    bytes[0] !== 0x50 ||
    bytes[1] !== 0x4b ||
    ![0x03, 0x05, 0x07].includes(bytes[2]) ||
    ![0x04, 0x06, 0x08].includes(bytes[3])
  )
    throw Error("Expected an XLSX ZIP container; binary XLS is unsupported");
  inspectZip(bytes);
  return run<WorkbookData>({ action: "read", bytes });
}

export async function writeXlsx(sheets: WorkbookSheet[]): Promise<Uint8Array> {
  const result = await run<{ bytes: Uint8Array }>({ action: "write", sheets });
  const bytes =
    result.bytes instanceof Uint8Array
      ? result.bytes
      : new Uint8Array(result.bytes as unknown as ArrayBuffer);
  if (bytes.byteLength > maxFileBytes)
    throw Error("Exported XLSX file exceeds 16 MiB");
  return bytes;
}
