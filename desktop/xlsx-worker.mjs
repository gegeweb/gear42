import { parentPort, workerData } from "node:worker_threads";
import { loadWorkbook, workbookToBytes } from "@office-kit/xlsx/io";
import { fromBuffer } from "@office-kit/xlsx/node";
import {
  createWorkbook,
  addWorksheet,
  getSheet,
  sheetNames,
} from "@office-kit/xlsx/workbook";
import {
  appendRows,
  getValueExtent,
  iterRows,
} from "@office-kit/xlsx/worksheet";
import { getCoordinate } from "@office-kit/xlsx/cell";

const maxSheets = 16;
const maxRows = 100_000;
const maxColumns = 256;
const maxCells = 1_000_000;

function primitive(value, sheet, row, col) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "boolean")
    return String(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw Error("Non-finite cell value");
    return String(value);
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object" && value.kind === "formula")
    throw Error(
      `Formula cells are not imported (${sheet}!${getCoordinate({ row, col })})`,
    );
  if (typeof value === "object" && value.kind === "rich-text")
    return value.runs.map((run) => run.text).join("");
  if (typeof value === "object" && value.kind === "error")
    throw Error(
      `Excel error cell is not imported (${sheet}!${getCoordinate({ row, col })})`,
    );
  if (typeof value === "object" && value.kind === "duration")
    throw Error(
      `Duration cells are not supported (${sheet}!${getCoordinate({ row, col })})`,
    );
  throw Error(
    `Unsupported cell value (${sheet}!${getCoordinate({ row, col })})`,
  );
}

async function read() {
  const workbook = await loadWorkbook(
    fromBuffer(new Uint8Array(workerData.bytes)),
    {
      decompressionLimits: {
        maxEntryUncompressedBytes: 32 * 1024 * 1024,
        maxTotalUncompressedBytes: 64 * 1024 * 1024,
        maxCompressionRatio: 500,
      },
      contentLimits: { maxCells, maxRows },
    },
  );
  const names = sheetNames(workbook);
  if (!names.length || names.length > maxSheets)
    throw Error("Workbook must contain between 1 and 16 sheets");
  const sheets = [];
  let cellCount = 0;
  for (const name of names) {
    const worksheet = getSheet(workbook, name);
    if (!worksheet) throw Error(`Unsupported worksheet type: ${name}`);
    const extent = getValueExtent(worksheet);
    if (!extent) {
      sheets.push({ name, rows: [] });
      continue;
    }
    const rows = extent.maxRow,
      columns = extent.maxCol;
    if (rows > maxRows || columns > maxColumns || rows * columns > maxCells)
      throw Error(`Worksheet exceeds import limits: ${name}`);
    cellCount += rows * columns;
    if (cellCount > maxCells) throw Error("Workbook exceeds import cell limit");
    const data = [];
    let rowIndex = 0;
    let codeColumn = -1;
    for (const row of iterRows(worksheet, {
      minRow: 1,
      maxRow: rows,
      minCol: 1,
      maxCol: columns,
    })) {
      rowIndex++;
      if (rowIndex === 1)
        codeColumn = row.findIndex(
          (cell) =>
            typeof cell?.value === "string" &&
            cell.value.trim().toLowerCase() === "code",
        );
      else if (codeColumn >= 0 && typeof row[codeColumn]?.value === "number")
        throw Error(
          `Product codes must be stored as text (${name}!${getCoordinate({ row: rowIndex, col: codeColumn + 1 })})`,
        );
      data.push(
        row.map((cell, index) =>
          primitive(cell?.value, name, rowIndex, index + 1),
        ),
      );
    }
    sheets.push({ name, rows: data });
  }
  return { sheets };
}

async function write() {
  const { sheets } = workerData;
  if (!Array.isArray(sheets) || !sheets.length || sheets.length > maxSheets)
    throw Error("Invalid workbook sheets");
  const workbook = createWorkbook();
  let totalCells = 0;
  for (const sheet of sheets) {
    if (
      !sheet ||
      typeof sheet.name !== "string" ||
      !Array.isArray(sheet.rows) ||
      sheet.rows.length > maxRows
    )
      throw Error("Invalid worksheet");
    let width = 0;
    for (const row of sheet.rows) {
      if (
        !Array.isArray(row) ||
        row.some(
          (v) =>
            v !== null &&
            typeof v !== "string" &&
            typeof v !== "number" &&
            typeof v !== "boolean",
        )
      )
        throw Error("Invalid worksheet row");
      width = Math.max(width, row.length);
    }
    if (width > maxColumns) throw Error("Worksheet exceeds column limit");
    totalCells += sheet.rows.length * width;
    if (totalCells > maxCells) throw Error("Workbook exceeds cell limit");
    const worksheet = addWorksheet(workbook, sheet.name);
    appendRows(worksheet, sheet.rows);
  }
  return { bytes: await workbookToBytes(workbook) };
}

try {
  const result = workerData.action === "read" ? await read() : await write();
  parentPort.postMessage({ ok: true, ...result });
} catch (error) {
  parentPort.postMessage({
    ok: false,
    error: error instanceof Error ? error.message : String(error),
  });
}
