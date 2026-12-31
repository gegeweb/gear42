import { randomUUID } from "node:crypto";
import { definition, makeRow, numeric } from "./answers";
import type { Snapshot, Details } from "./service";
import { fieldIds } from "./presentation";
import { selectable } from "./dictionary";

export type CsvTable = { headers: string[]; rows: string[][] };
const fixed = [
  "code",
  "name",
  "family_id",
  "brand_id",
  "kind",
  "model",
  "sku",
  "translation",
  "impedance_ohm",
  "net_kg",
];
const propertyHeader = /^property:([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i;
const translatedPropertyHeader =
  /^property_en:([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i;

export type CsvChange = { field: string; value: string };
export type CsvImportRow = {
  line: number;
  code: string;
  action:
    "create" | "update" | "unchanged" | "duplicate" | "conflict" | "invalid";
  article?: string;
  revision?: number;
  changes: CsvChange[];
  messages: string[];
};
export type CsvImportPlan = {
  catalog: string;
  token: string;
  source: string;
  batch: string;
  rows: CsvImportRow[];
  warnings: string[];
  supplier?: { profile: string; source: string; lines: Record<string, number> };
  approved?: Record<string, string[]>;
  overrides?: Record<string, Record<string, string>>;
  dispositions?: Record<string, Record<string, "reject" | "defer">>;
};

function decimal(value: string, allowNegative = false) {
  const text = value.trim().replace(",", ".");
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text))
    throw Error("Invalid number");
  const result = Number(text);
  if (!Number.isFinite(result) || (!allowNegative && result < 0))
    throw Error("Invalid number");
  return String(result);
}

function formulaLike(value: string) {
  return /^[\u0000-\u0020]*(?:[=+@]|-(?:$|[^\d.]))/.test(value);
}

function exportCell(value: string, forceText = false) {
  if (!value) return value;
  if (forceText) return value.startsWith("'") ? "'" + value : "'" + value;
  if (value.startsWith("'") && formulaLike(value.slice(1))) return "'" + value;
  return formulaLike(value) ? "'" + value : value;
}

function importCell(value: string, forceText = false) {
  if (forceText && value.startsWith("'")) return value.slice(1);
  if (value.startsWith("''") && formulaLike(value.slice(2)))
    return value.slice(1);
  return value.startsWith("'") && formulaLike(value.slice(1))
    ? value.slice(1)
    : value;
}

function eligibleProperties(c: Snapshot) {
  return c.directory.dictionary.filter(
    (p) =>
      p.category === "property" &&
      !p.archived &&
      !p.multiple &&
      p.form === "single" &&
      p.kind !== "compound" &&
      !p.policy.formula &&
      p.id !== fieldIds.impedance &&
      p.id !== fieldIds.net_kg,
  );
}

export function exportCatalogCsv(c: Snapshot) {
  const properties = eligibleProperties(c);
  const headers = [
    ...fixed,
    ...properties.map((p) => "property:" + p.id),
    ...properties
      .filter((p) => p.translatable)
      .map((p) => "property_en:" + p.id),
    ...properties.filter((p) => !!p.quantity).map((p) => "unit:" + p.id),
  ];
  const warnings = c.articles.flatMap((a) => [
    ...(a.answers ?? [])
      .filter(
        (r, index, rows) =>
          !properties.some((p) => p.id === r.property) ||
          r.cells.length !== 1 ||
          rows.findIndex((other) => other.property === r.property) !== index,
      )
      .map((r) => definition(c.directory, r.property).name),
    ...(a.identification!.alternatives.length ||
    a.identification!.history.length ||
    a.identification!.previous.length ||
    a.identification!.refs.length ||
    a.identification!.symbols.length ||
    a.identification!.secondary.length ||
    a.identification!.tags.length
      ? ["Additional identification values"]
      : []),
  ]);
  const rows = c.articles.map((a) => {
    const byProperty = new Map((a.answers ?? []).map((r) => [r.property, r]));
    const values = new Map<string, string>([
      ["code", a.identification!.code],
      ["name", a.name],
      ["family_id", a.identification!.family],
      ["brand_id", a.identification!.brandId],
      ["kind", String(a.identification!.kind)],
      ["model", a.identification!.model],
      ["sku", a.identification!.sku],
      ["translation", a.identification!.translation],
      ["impedance_ohm", a.impedance === null ? "" : String(a.impedance)],
      ["net_kg", a.net_kg === null ? "" : String(a.net_kg)],
    ]);
    for (const p of properties) {
      const row = byProperty.get(p.id);
      if (row?.cells.length === 1) {
        values.set("property:" + p.id, row.cells[0].text);
        if (p.translatable)
          values.set("property_en:" + p.id, row.cells[0].en ?? "");
        if (row.cells[0].unit) values.set("unit:" + p.id, row.cells[0].unit);
      }
    }
    return headers.map((key) => {
      const property = key.startsWith("property:")
        ? properties.find((p) => "property:" + p.id === key)
        : undefined;
      const forceText =
        ["code", "name", "model", "sku", "translation"].includes(key) ||
        key.startsWith("property_en:") ||
        property?.kind === "text";
      return exportCell(values.get(key) ?? "", forceText);
    });
  });
  return {
    content: writeCsv({ headers, rows }),
    warnings: [
      ...new Set(warnings),
      "Images, descriptions, relationships, local rules and repeated or compound properties are not represented.",
    ],
  };
}

export function templateCatalogCsv(c: Snapshot) {
  const properties = eligibleProperties(c);
  const headers = [
    ...fixed,
    ...properties.map((p) => "property:" + p.id),
    ...properties
      .filter((p) => p.translatable)
      .map((p) => "property_en:" + p.id),
    ...properties.filter((p) => !!p.quantity).map((p) => "unit:" + p.id),
  ];
  const values: Record<string, string> = {
    code: "EXAMPLE-DO-NOT-IMPORT",
    name: "Article fictif · à supprimer",
    family_id: c.directory.family[0]?.id ?? "",
    kind: "0",
  };
  return writeCsv({
    headers,
    rows: [
      headers.map((h) =>
        exportCell(
          values[h] ?? "",
          ["code", "name", "model", "sku", "translation"].includes(h),
        ),
      ),
    ],
  });
}

export function previewCatalogCsv(source: string, c: Snapshot): CsvImportPlan {
  const table = parseCsv(source);
  const properties = eligibleProperties(c);
  const allowed = new Set(fixed);
  const mapped = new Map(properties.map((p) => [p.id, p]));
  for (const p of properties) {
    allowed.add("property:" + p.id);
    if (p.translatable) allowed.add("property_en:" + p.id);
    if (p.quantity) allowed.add("unit:" + p.id);
  }
  if (!table.headers.includes("code")) throw Error("CSV requires code column");
  const unknown = table.headers.filter((h) => !allowed.has(h));
  const seen = new Set<string>();
  const seenArticles = new Set<string>();
  const rows = table.rows.map((values, index): CsvImportRow => {
    const data = Object.fromEntries(
      table.headers.map((h, i) => [h, values[i]]),
    );
    const code = importCell(data.code, true).trim();
    const messages: string[] = [];
    const changes: CsvChange[] = [];
    if (!code)
      return {
        line: index + 2,
        code,
        action: "invalid",
        changes,
        messages: ["Missing code"],
      };
    const normalized = code.normalize("NFC");
    if (seen.has(normalized))
      return {
        line: index + 2,
        code,
        action: "duplicate",
        changes,
        messages: ["Duplicate code in file"],
      };
    seen.add(normalized);
    const sameCode = c.articles.find(
      (a) =>
        a.identification?.code.normalize("NFC") === normalized ||
        a.identification?.history.some(
          (v) => v.normalize("NFC") === normalized,
        ),
    );
    const brandId = importCell(data.brand_id ?? "").trim();
    const sku = importCell(data.sku ?? "", true).trim();
    const skuMatches =
      brandId && sku
        ? c.articles.filter(
            (a) =>
              a.identification?.brandId === brandId &&
              a.identification.sku.normalize("NFC") === sku.normalize("NFC"),
          )
        : [];
    let item = sameCode;
    let protectedValue = false;
    if (item?.identification?.archived)
      return {
        line: index + 2,
        code,
        action: "conflict",
        article: item.id,
        revision: item.revision,
        changes,
        messages: ["Archived article cannot be imported"],
      };
    if (
      skuMatches.length > 1 ||
      (sameCode && skuMatches.length === 1 && skuMatches[0].id !== sameCode.id)
    )
      return {
        line: index + 2,
        code,
        action: "conflict",
        changes,
        messages: ["Code and brand/SKU identify different articles"],
      };
    if (!item && skuMatches.length === 1) {
      item = skuMatches[0];
      messages.push("Matched by brand and SKU");
      if (
        item.identification?.code.normalize("NFC") !== normalized &&
        !item.identification?.history.some(
          (v) => v.normalize("NFC") === normalized,
        )
      )
        messages.push("Current article code is preserved");
    }
    if (item && seenArticles.has(item.id))
      return {
        line: index + 2,
        code,
        action: "duplicate",
        article: item.id,
        revision: item.revision,
        changes,
        messages: ["Article matched by more than one row"],
      };
    if (item) seenArticles.add(item.id);
    for (const h of table.headers) {
      if (h === "code" || h.startsWith("unit:")) continue;
      const mappedProperty = h.startsWith("property:")
        ? mapped.get(h.slice("property:".length))
        : undefined;
      const forceText =
        ["name", "model", "sku", "translation"].includes(h) ||
        h.startsWith("property_en:") ||
        mappedProperty?.kind === "text";
      const raw = importCell(data[h], forceText);
      const value = raw.trim();
      if (!value) continue;
      if (h === "family_id" && !c.directory.family.some((f) => f.id === value))
        messages.push("Unknown family ID");
      else if (
        h === "brand_id" &&
        !c.directory.brand.some((b) => b.id === value)
      )
        messages.push("Unknown brand ID");
      else if (h === "kind" && !/^[0-4]$/.test(value))
        messages.push("Invalid kind");
      else if (h === "impedance_ohm" || h === "net_kg") {
        try {
          const normalizedValue = decimal(value);
          const oldValue =
            h === "impedance_ohm" ? item?.impedance : item?.net_kg;
          if (h === "impedance_ohm" && item?.impedanceMeta?.locked) {
            if (Number(normalizedValue) !== oldValue) {
              protectedValue = true;
              changes.push({ field: h, value: normalizedValue });
            }
          } else if (!item || Number(normalizedValue) !== oldValue)
            changes.push({ field: h, value: normalizedValue });
        } catch {
          messages.push("Invalid number in " + h);
        }
      } else if (h.startsWith("property:")) {
        const match = propertyHeader.exec(h);
        const p = match && mapped.get(match[1]);
        if (!p) messages.push("Unmapped property " + h);
        else {
          try {
            let normalizedValue = raw;
            if (numeric(p)) {
              normalizedValue = decimal(value, p.delta);
              if (
                p.kind === "integer" &&
                !Number.isSafeInteger(Number(normalizedValue))
              )
                throw Error("Invalid integer");
            }
            if (p.kind === "boolean") {
              if (!["true", "false"].includes(value.toLowerCase()))
                throw Error("Invalid boolean");
              normalizedValue = value.toLowerCase();
            }
            if (p.kind === "choice") {
              const option = c.directory.dictionary.find((d) => d.id === value);
              const family =
                data.family_id?.trim() || item?.identification?.family || "";
              if (!option || !selectable(option, p.id, family, c))
                throw Error("Invalid option");
            }
            const unit = data["unit:" + p.id]?.trim();
            if (
              unit &&
              !c.directory.units.some(
                (u) => u.id === unit && u.quantity === p.quantity,
              )
            )
              throw Error("Invalid unit");
            const old = item?.answers?.find((a) => a.property === p.id);
            const cell = old?.cells[0];
            const locked = !!old?.meta?.locked || !!cell?.meta?.locked;
            const nextUnit = unit || cell?.unit || "";
            if (
              locked &&
              (cell?.text !== normalizedValue || (cell.unit ?? "") !== nextUnit)
            ) {
              protectedValue = true;
              changes.push({ field: h, value: normalizedValue });
              if (unit) changes.push({ field: "unit:" + p.id, value: unit });
            } else if (
              cell?.text !== normalizedValue ||
              (cell.unit ?? "") !== nextUnit ||
              !old
            ) {
              changes.push({ field: h, value: normalizedValue });
              if (unit) changes.push({ field: "unit:" + p.id, value: unit });
            }
          } catch {
            messages.push("Invalid value in " + h);
          }
        }
      } else if (h.startsWith("property_en:")) {
        const match = translatedPropertyHeader.exec(h);
        const p = match && mapped.get(match[1]);
        const old = p && item?.answers?.find((a) => a.property === p.id);
        const cell = old?.cells[0];
        const baseText =
          (p && data["property:" + p.id]?.trim()) || cell?.text.trim();
        if (!p?.translatable || !baseText)
          messages.push("Invalid property translation in " + h);
        else if ((cell?.en ?? "") !== raw) {
          if (old?.meta?.locked || cell?.meta?.locked) {
            protectedValue = true;
            messages.push("Protected value: explicit unlock required");
          } else changes.push({ field: h, value: raw });
        }
      } else if (fixed.includes(h)) {
        const previous: string = !item
          ? ""
          : ({
              name: item.name,
              family_id: item.identification!.family,
              brand_id: item.identification!.brandId,
              kind: String(item.identification!.kind),
              model: item.identification!.model,
              sku: item.identification!.sku,
              translation: item.identification!.translation,
              impedance_ohm:
                item.impedance === null ? "" : String(item.impedance),
              net_kg: item.net_kg === null ? "" : String(item.net_kg),
            }[h] ?? "");
        if (!item || previous !== value) changes.push({ field: h, value });
      }
    }
    if (unknown.length)
      messages.push("Unsupported columns: " + unknown.join(", "));
    const invalid =
      messages.some((m) => /Unknown |Invalid |Unmapped /.test(m)) ||
      (!item && (!data.name?.trim() || !data.family_id?.trim()));
    if (!item && (!data.name?.trim() || !data.family_id?.trim()))
      messages.push("New articles require name and family_id");
    if (protectedValue)
      messages.push("Protected value: explicit unlock required");
    const action = invalid
      ? "invalid"
      : protectedValue
        ? "conflict"
        : item
          ? changes.length
            ? "update"
            : "unchanged"
          : "create";
    return {
      line: index + 2,
      code,
      action,
      article: item?.id,
      revision: item?.revision,
      changes,
      messages,
    };
  });
  return {
    catalog: c.id,
    token: c.token,
    source,
    batch: randomUUID(),
    rows,
    warnings: [
      ...(unknown.length
        ? ["Unsupported columns are ignored: " + unknown.join(", ")]
        : []),
      "Empty cells preserve current values. Images, descriptions, relationships, local rules and repeated or compound properties are not imported.",
    ],
  };
}

export function applyCsvChanges(
  c: Snapshot,
  item: Snapshot["articles"][number],
  changes: CsvChange[],
): Details {
  const data: Details = {
    ...item,
    revision: item.revision,
    name: item.name,
    description: item.description,
    impedance: item.impedance,
    net_kg: item.net_kg,
  };
  const identification = { ...item.identification! };
  const answers = structuredClone(item.answers ?? []);
  let answerTouched = false;
  const properties = new Map(eligibleProperties(c).map((p) => [p.id, p]));
  const ordered = [...changes].sort((a, b) => {
    const rank = (field: string) =>
      field.startsWith("property:")
        ? 0
        : field.startsWith("property_en:")
          ? 1
          : field.startsWith("unit:")
            ? 2
            : 3;
    return rank(a.field) - rank(b.field);
  });
  for (const { field, value } of ordered) {
    if (field === "name") data.name = value;
    else if (field === "family_id") identification.family = value;
    else if (field === "brand_id") {
      const brand = c.directory.brand.find((b) => b.id === value)!;
      identification.brandId = brand.id;
      identification.brand = brand.name;
    } else if (field === "model") identification.model = value;
    else if (field === "kind") identification.kind = Number(value);
    else if (field === "sku") identification.sku = value;
    else if (field === "translation") identification.translation = value;
    else if (field === "impedance_ohm") {
      data.impedance = Number(value);
      data.impedanceInput = undefined;
      data.impedanceMeta = {
        origin: "csv",
        method: "import",
        verification: "pending",
      };
    } else if (field === "net_kg") data.net_kg = Number(value);
    else if (field.startsWith("property_en:")) {
      const id = field.slice("property_en:".length);
      const p = properties.get(id);
      if (!p?.translatable) throw Error("Unsupported property translation");
      const row = answers.find((a) => a.property === id);
      if (!row?.cells[0].text.trim())
        throw Error("Property translation requires a base value");
      row.cells[0].en = value;
      row.cells[0].meta = {
        origin: "csv",
        method: "import",
        verification: "pending",
      };
      answerTouched = true;
    } else if (field.startsWith("property:")) {
      const id = field.slice("property:".length);
      const p = properties.get(id);
      if (!p) throw Error("Unsupported property mapping");
      let row = answers.find((a) => a.property === id);
      if (!row) {
        row = makeRow(p, c.directory);
        answers.push(row);
      }
      row.cells[0].text = value;
      row.cells[0].meta = {
        origin: "csv",
        method: "import",
        verification: "pending",
      };
      answerTouched = true;
    } else if (field.startsWith("unit:")) {
      const id = field.slice("unit:".length);
      const row = answers.find((a) => a.property === id);
      if (row) row.cells[0].unit = value;
    }
  }
  data.identification = identification;
  if (answerTouched) data.answers = answers;
  return data;
}

function delimiter(text: string) {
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
    } else if (!quoted) {
      if (text[i] === ",") commas++;
      if (text[i] === ";") semicolons++;
    }
  }
  return semicolons > commas ? ";" : ",";
}

export function parseCsv(input: string): CsvTable {
  if (typeof input !== "string") throw Error("Invalid CSV");
  const text = input.replace(/^\uFEFF/, "");
  if (text.length > 16 * 1024 * 1024) throw Error("CSV exceeds 16 MiB");
  const sep = delimiter(text),
    rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false,
    closedQuote = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
        closedQuote = true;
      } else cell += ch;
    } else if (closedQuote && ch === sep) {
      row.push(cell);
      cell = "";
      closedQuote = false;
    } else if (closedQuote && (ch === "\n" || ch === "\r")) {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      closedQuote = false;
      if (ch === "\r" && text[i + 1] === "\n") i++;
    } else if (closedQuote) throw Error("Unexpected text after CSV quote");
    else if (ch === '"' && cell === "") quoted = true;
    else if (ch === '"') throw Error("Unexpected CSV quote");
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      if (ch === "\r" && text[i + 1] === "\n") i++;
      if (rows.length > 100000) throw Error("CSV exceeds 100000 rows");
    } else cell += ch;
  }
  if (quoted) throw Error("Unclosed CSV quote");
  if (cell || row.length || closedQuote) {
    row.push(cell);
    rows.push(row);
  }
  while (rows.length && rows.at(-1)!.every((v) => !v)) rows.pop();
  if (!rows.length) throw Error("Empty CSV");
  const headers = rows.shift()!.map((v) => v.trim());
  if (headers.length > 200 || rows.length > 100000)
    throw Error("CSV exceeds import limits");
  if (headers.some((v) => !v) || new Set(headers).size !== headers.length)
    throw Error("Invalid or duplicate CSV header");
  if (rows.some((r) => r.length !== headers.length))
    throw Error("CSV row width mismatch");
  return { headers, rows };
}

export function writeCsv(table: CsvTable, sep = ",") {
  if (sep !== "," && sep !== ";") throw Error("Invalid CSV delimiter");
  const quote = (value: string) => {
    const text = String(value);
    return /["\r\n]/.test(text) || text.includes(sep)
      ? '"' + text.replace(/"/g, '""') + '"'
      : text;
  };
  return (
    [table.headers, ...table.rows]
      .map((row) => {
        if (row.length !== table.headers.length)
          throw Error("CSV row width mismatch");
        return row.map(quote).join(sep);
      })
      .join("\r\n") + "\r\n"
  );
}
