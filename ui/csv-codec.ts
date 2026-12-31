export type BrowserCsvTable = { headers: string[]; rows: string[][] };

export function parseBrowserCsv(
  input: string,
  configuredSeparator?: "," | ";",
): BrowserCsvTable {
  if (typeof input !== "string" || input.length > 16 * 1024 * 1024)
    throw Error("Invalid CSV");
  const text = input.replace(/^\uFEFF/, "");
  let commas = 0,
    semicolons = 0,
    quoted = false;
  for (
    let i = 0;
    i < text.length && text[i] !== "\n" && text[i] !== "\r";
    i++
  ) {
    if (text[i] === '"') {
      if (quoted && text[i + 1] === '"') i++;
      else quoted = !quoted;
    } else if (!quoted && text[i] === ",") commas++;
    else if (!quoted && text[i] === ";") semicolons++;
  }
  const separator = configuredSeparator ?? (semicolons > commas ? ";" : ",");
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    inQuotes = false,
    closed = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
        closed = true;
      } else cell += ch;
    } else if (closed && ch === separator) {
      row.push(cell);
      cell = "";
      closed = false;
    } else if (closed && (ch === "\n" || ch === "\r")) {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      closed = false;
      if (ch === "\r" && text[i + 1] === "\n") i++;
    } else if (closed) throw Error("Unexpected text after CSV quote");
    else if (ch === '"' && !cell) inQuotes = true;
    else if (ch === '"') throw Error("Unexpected CSV quote");
    else if (ch === separator) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      if (ch === "\r" && text[i + 1] === "\n") i++;
      if (rows.length > 100000) throw Error("CSV too large");
    } else cell += ch;
  }
  if (inQuotes) throw Error("Unclosed CSV quote");
  if (cell || row.length || closed) {
    row.push(cell);
    rows.push(row);
  }
  while (rows.length && rows.at(-1)!.every((value) => !value)) rows.pop();
  if (!rows.length) throw Error("Empty CSV");
  const headers = rows.shift()!.map((value) => value.trim());
  if (
    headers.length > 200 ||
    rows.length > 100000 ||
    headers.some((value) => !value) ||
    new Set(headers).size !== headers.length ||
    rows.some((entry) => entry.length !== headers.length)
  )
    throw Error("Invalid CSV table");
  return { headers, rows };
}

export function writeBrowserCsv(table: BrowserCsvTable) {
  const quote = (value: string) =>
    /[",\r\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
  return (
    [table.headers, ...table.rows]
      .map((row) => {
        if (row.length !== table.headers.length)
          throw Error("CSV row width mismatch");
        return row.map(quote).join(",");
      })
      .join("\r\n") + "\r\n"
  );
}
