import { exportCatalogCsv, parseCsv, writeCsv } from "./catalog-csv";
import type { Snapshot } from "./service";
import { readXlsx, writeXlsx } from "./xlsx";
import { fieldIds } from "./presentation";
import type { CsvImportRow } from "./catalog-csv";
import type { Answer, Cell } from "./answers";
import type { PresentationData, StoredUsage } from "./presentation";
import { randomUUID } from "node:crypto";
import type { Identification } from "./service";

export async function exportCatalogXlsx(catalog: Snapshot) {
  const csv = exportCatalogCsv(catalog);
  const table = parseCsv(csv.content);
  return {
    bytes: await writeXlsx([
      {
        name: "Gear42",
        rows: [table.headers, ...table.rows],
      },
    ]),
    warnings: csv.warnings,
  };
}

export async function previewCatalogXlsx(bytes: Uint8Array) {
  const workbook = await readXlsx(bytes);
  if (workbook.sheets[0]?.name === "Manifest")
    throw Error("Complete XLSX import is not available yet");
  if (workbook.sheets.length !== 1 || workbook.sheets[0].name !== "Gear42")
    throw Error("Expected a one-sheet Gear42 simple exchange workbook");
  const [headers, ...rows] = workbook.sheets[0].rows;
  if (!headers?.length) throw Error("Workbook has no header row");
  return writeCsv({ headers, rows });
}

export async function previewCompleteCatalogXlsx(
  bytes: Uint8Array,
  catalog: Snapshot,
) {
  const workbook = await readCompleteCatalogXlsx(bytes);
  return previewCompleteCatalogImport(workbook, catalog);
}

const json = (value: unknown) => JSON.stringify(value ?? null);
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export type CompleteWorkbook = {
  catalog: string;
  articles: Record<string, string>[];
  answers: Record<string, string>[];
  presentations: Record<string, string>[];
  images: Record<string, string>[];
};

export type CompleteXlsxPlan = {
  profile: "gear42.complete/1";
  catalog: string;
  token: string;
  batch: string;
  rows: CsvImportRow[];
  warnings: string[];
  workbook: CompleteWorkbook;
};

function table(
  sheet: { name: string; rows: string[][] } | undefined,
  expected: string[],
) {
  if (
    !sheet ||
    !sheet.rows.length ||
    JSON.stringify(sheet.rows[0]) !== JSON.stringify(expected)
  )
    throw Error("Invalid complete XLSX table headers");
  return sheet.rows.slice(1).map((values) => {
    if (values.length !== expected.length)
      throw Error("Invalid complete XLSX table row width");
    return Object.fromEntries(
      expected.map((header, index) => [header, values[index]]),
    );
  });
}

export async function readCompleteCatalogXlsx(
  bytes: Uint8Array,
): Promise<CompleteWorkbook> {
  const workbook = await readXlsx(bytes);
  const names = ["Manifest", "Articles", "Answers", "Presentation", "Images"];
  if (
    JSON.stringify(workbook.sheets.map((sheet) => sheet.name)) !==
    JSON.stringify(names)
  )
    throw Error("Expected a gear42.complete/1 workbook");
  const manifest = table(workbook.sheets[0], ["key", "value"]);
  if (new Set(manifest.map(({ key }) => key)).size !== manifest.length)
    throw Error("Duplicate complete XLSX manifest key");
  const metadata = new Map(manifest.map(({ key, value }) => [key, value]));
  if (metadata.get("profile") !== "gear42.complete/1")
    throw Error("Unsupported complete XLSX profile");
  const catalog = metadata.get("catalog_id") ?? "";
  if (!uuid.test(catalog))
    throw Error("Invalid complete XLSX catalog identity");
  const articles = table(workbook.sheets[1], [
    "article_id",
    "revision",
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
    "identification_json",
  ]);
  const answers = table(workbook.sheets[2], [
    "article_id",
    "property_id",
    "answer_id",
    "answer_order",
    "cell_id",
    "cell_order",
    "cell_json",
  ]);
  const presentations = table(workbook.sheets[3], [
    "article_id",
    "revision",
    "short_fr",
    "short_en",
    "detail_fr_json",
    "detail_en_json",
    "uses_json",
  ]);
  const images = table(workbook.sheets[4], [
    "article_id",
    "image_id",
    "sha256",
    "source",
    "credit",
    "rights",
  ]);
  if (new Set(articles.map((row) => row.article_id)).size !== articles.length)
    throw Error("Duplicate article identity in complete XLSX");
  for (const row of articles) {
    if (
      !uuid.test(row.article_id) ||
      !/^\d+$/.test(row.revision) ||
      !row.code.trim()
    )
      throw Error("Invalid complete XLSX article identity");
    const identity = JSON.parse(row.identification_json);
    if (!identity || identity.code !== row.code || !uuid.test(identity.family))
      throw Error("Invalid complete XLSX identification");
    const identityKeys = [
      "reference",
      "code",
      "history",
      "brand",
      "brandId",
      "model",
      "translation",
      "sku",
      "alternatives",
      "previous",
      "family",
      "secondary",
      "tags",
      "archived",
      "kind",
      "refs",
      "symbols",
    ].sort();
    if (
      JSON.stringify(Object.keys(identity).sort()) !==
      JSON.stringify(identityKeys)
    )
      throw Error("Unexpected complete XLSX identification fields");
    if (
      identity.family !== row.family_id ||
      identity.brandId !== row.brand_id ||
      String(identity.kind) !== row.kind ||
      !Array.isArray(identity.refs) ||
      !Array.isArray(identity.symbols)
    )
      throw Error("Inconsistent complete XLSX identification");
    for (const ref of identity.refs)
      if (
        !ref ||
        JSON.stringify(Object.keys(ref).sort()) !==
          JSON.stringify(["obsolete", "source", "url", "value"])
      )
        throw Error("Unexpected complete XLSX reference fields");
  }
  const articleIds = new Set(articles.map((row) => row.article_id));
  const answerCells = new Set<string>();
  for (const row of answers) {
    if (
      !articleIds.has(row.article_id) ||
      !uuid.test(row.property_id) ||
      !uuid.test(row.answer_id)
    )
      throw Error("Invalid complete XLSX answer identity");
    if (row.cell_id && !uuid.test(row.cell_id))
      throw Error("Invalid complete XLSX cell identity");
    if (
      !Number.isInteger(Number(row.answer_order)) ||
      !Number.isInteger(Number(row.cell_order))
    )
      throw Error("Invalid complete XLSX answer ordering");
    if (row.cell_json) {
      const cell = JSON.parse(row.cell_json);
      if (
        !cell ||
        cell.id !== row.cell_id ||
        !uuid.test(cell.property) ||
        (cell.property !== row.property_id && !uuid.test(cell.role)) ||
        "meta" in cell
      )
        throw Error("Invalid or private complete XLSX cell data");
      const cellKeys = [
        "id",
        "role",
        "property",
        "text",
        "en",
        "unit",
        "end",
        "endUnit",
        "op",
        "minus",
        "plus",
        "relative",
        "openLow",
        "openHigh",
      ].sort();
      if (
        JSON.stringify(Object.keys(cell).sort()) !==
        JSON.stringify(cellKeys.filter((key) => key in cell).sort())
      )
        throw Error("Unexpected complete XLSX cell fields");
      const key = row.article_id + ":" + row.cell_id;
      if (answerCells.has(key))
        throw Error("Duplicate complete XLSX cell identity");
      answerCells.add(key);
    }
  }
  for (const row of [...presentations, ...images])
    if (!articleIds.has(row.article_id))
      throw Error("Invalid complete XLSX article reference");
  for (const row of images)
    if (
      !uuid.test(row.image_id) ||
      !/^[\da-f]{64}$/i.test(row.sha256) ||
      !["unknown", "allowed", "denied"].includes(row.rights)
    )
      throw Error("Invalid complete XLSX image reference");
  return { catalog, articles, answers, presentations, images };
}

export function previewCompleteCatalogImport(
  workbook: CompleteWorkbook,
  catalog: Snapshot,
): CompleteXlsxPlan {
  const seenCodes = new Set<string>();
  const seenArticles = new Set<string>();
  const rows = workbook.articles.map((source, index): CsvImportRow => {
    const identification = JSON.parse(source.identification_json) as Record<
      string,
      unknown
    >;
    const code = source.code.trim().normalize("NFC");
    const messages: string[] = [];
    const changes: { field: string; value: string }[] = [];
    if (!code || seenCodes.has(code))
      return {
        line: index + 2,
        code,
        action: "duplicate",
        changes,
        messages: ["Missing or duplicate article code"],
      };
    seenCodes.add(code);
    const byId =
      workbook.catalog === catalog.id
        ? catalog.articles.find((article) => article.id === source.article_id)
        : undefined;
    const byCode = catalog.articles.filter(
      (article) =>
        article.identification?.code.normalize("NFC") === code ||
        article.identification?.history.some(
          (alias) => alias.normalize("NFC") === code,
        ),
    );
    const brandId = source.brand_id;
    const sku = source.sku.normalize("NFC");
    const bySku =
      brandId && sku
        ? catalog.articles.filter(
            (article) =>
              article.identification?.brandId === brandId &&
              article.identification.sku.normalize("NFC") === sku,
          )
        : [];
    let item = byId ?? byCode[0];
    if (
      byCode.length > 1 ||
      bySku.length > 1 ||
      (item && byCode.length && byCode[0].id !== item.id) ||
      (item && bySku.length && bySku[0].id !== item.id)
    )
      return {
        line: index + 2,
        code,
        action: "conflict",
        changes,
        messages: ["Article identity is ambiguous"],
      };
    if (!item && bySku.length === 1) item = bySku[0];
    if (item && seenArticles.has(item.id))
      return {
        line: index + 2,
        code,
        article: item.id,
        revision: item.revision,
        action: "duplicate",
        changes,
        messages: ["Article matched more than once"],
      };
    if (item) seenArticles.add(item.id);
    const family = catalog.directory.family.some(
      (entry) => entry.id === source.family_id,
    );
    const brand =
      !source.brand_id ||
      catalog.directory.brand.some((entry) => entry.id === source.brand_id);
    if (!family) messages.push("Unknown family ID");
    if (!brand) messages.push("Unknown brand ID");
    for (const id of [
      ...(identification.secondary as string[]),
      ...(identification.tags as string[]),
    ])
      if (!catalog.directory.dictionary.some((entry) => entry.id === id))
        messages.push("Unknown identification dictionary ID " + id);
    if (item?.identification?.archived)
      messages.push("Archived article cannot be imported");
    const compare = (field: string, next: string, previous: string) => {
      if (next && next !== previous) changes.push({ field, value: next });
    };
    if (item) {
      compare("name", source.name, item.name);
      compare("family_id", source.family_id, item.identification!.family);
      compare("brand_id", source.brand_id, item.identification!.brandId);
      compare("kind", source.kind, String(item.identification!.kind));
      compare("model", source.model, item.identification!.model);
      compare("sku", source.sku, item.identification!.sku);
      compare(
        "translation",
        source.translation,
        item.identification!.translation,
      );
      compare(
        "impedance_ohm",
        source.impedance_ohm,
        item.impedance === null ? "" : String(item.impedance),
      );
      compare(
        "net_kg",
        source.net_kg,
        item.net_kg === null ? "" : String(item.net_kg),
      );
      for (const key of [
        "history",
        "alternatives",
        "previous",
        "secondary",
        "tags",
        "symbols",
      ] as const) {
        const next = JSON.stringify(identification[key]);
        const previous = JSON.stringify(item.identification![key]);
        if (next !== previous)
          changes.push({ field: "identification:" + key, value: next });
      }
      const refs = (values: Identification["refs"]) =>
        JSON.stringify(
          values.map(({ source, value, url, obsolete }) => ({
            source,
            value,
            url,
            obsolete,
          })),
        );
      if (
        refs(identification.refs as Identification["refs"]) !==
        refs(item.identification!.refs)
      )
        changes.push({ field: "identification:refs", value: "changed" });
    } else {
      for (const [field, value] of Object.entries({
        name: source.name,
        family_id: source.family_id,
        brand_id: source.brand_id,
        kind: source.kind,
        model: source.model,
        sku: source.sku,
        translation: source.translation,
        impedance_ohm: source.impedance_ohm,
        net_kg: source.net_kg,
      }))
        if (value !== "") changes.push({ field, value });
    }
    if (!/^[0-4]$/.test(source.kind)) messages.push("Invalid article kind");
    for (const answer of workbook.answers.filter(
      (row) => row.article_id === source.article_id,
    )) {
      if (
        !catalog.directory.dictionary.some(
          (entry) =>
            entry.id === answer.property_id && entry.category === "property",
        )
      )
        messages.push("Unknown property ID " + answer.property_id);
      if (answer.cell_json) {
        const incoming = JSON.parse(answer.cell_json) as Cell;
        const current = item?.answers
          ?.flatMap((entry) => entry.cells)
          .find((cell) => cell.id === incoming.id);
        const { meta: _meta, ...publicCurrent } = current ?? {};
        if (
          current?.meta?.locked &&
          JSON.stringify(publicCurrent) !== JSON.stringify(incoming)
        )
          messages.push("Protected cell changed · " + incoming.id);
        else if (JSON.stringify(publicCurrent) !== JSON.stringify(incoming))
          changes.push({ field: "cell:" + incoming.id, value: incoming.text });
      }
    }
    const presentation = workbook.presentations.find(
      (row) => row.article_id === source.article_id,
    );
    if (presentation && item) {
      const uses = JSON.parse(presentation.uses_json) as {
        id: string;
        fr: string;
        en: string;
      }[];
      if (
        presentation.short_fr &&
        presentation.short_fr !== item.presentation.short.fr
      )
        changes.push({
          field: "presentation:short_fr",
          value: presentation.short_fr,
        });
      if (
        presentation.short_en &&
        presentation.short_en !== item.presentation.short.en
      )
        changes.push({
          field: "presentation:short_en",
          value: presentation.short_en,
        });
      if (
        presentation.detail_fr_json !== "null" &&
        presentation.detail_fr_json !==
          JSON.stringify(item.presentation.detail.fr)
      )
        changes.push({ field: "presentation:detail_fr", value: "changed" });
      if (
        presentation.detail_en_json !== "null" &&
        presentation.detail_en_json !==
          JSON.stringify(item.presentation.detail.en)
      )
        changes.push({ field: "presentation:detail_en", value: "changed" });
      for (const use of uses)
        if (
          use.fr &&
          !item.presentation.uses.some(
            (current) =>
              current.id === use.id &&
              current.label.fr === use.fr &&
              current.label.en === use.en,
          )
        )
          changes.push({ field: "presentation:use:" + use.id, value: use.fr });
    }
    const image = workbook.images.find(
      (row) => row.article_id === source.article_id,
    );
    if (
      image &&
      (!item?.image ||
        item.image.id !== image.image_id ||
        item.image.hash !== image.sha256)
    )
      messages.push("Image reference unresolved; existing image is preserved");
    const invalid = messages.some(
      (message) =>
        message.startsWith("Unknown ") || message.startsWith("Invalid "),
    );
    const conflict = messages.some(
      (message) =>
        message.startsWith("Protected ") ||
        message.startsWith("Archived ") ||
        message.includes("ambiguous"),
    );
    if (!item && (!source.name.trim() || !family || !brand))
      messages.push("New article requires a known family and brand");
    const action = invalid
      ? "invalid"
      : conflict
        ? "conflict"
        : !item && (!source.name.trim() || !family || !brand)
          ? "invalid"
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
    profile: "gear42.complete/1",
    catalog: catalog.id,
    token: catalog.token,
    batch: randomUUID(),
    rows,
    warnings: [
      "Private notes, proofs and image bytes are excluded. Empty cells preserve current values; unresolved image references are ignored.",
    ],
    workbook,
  };
}

export function applyCompleteCatalogArticle(
  catalog: Snapshot,
  current: Snapshot["articles"][number],
  sourceId: string,
  workbook: CompleteWorkbook,
): import("./service").Details {
  const source = workbook.articles.find((row) => row.article_id === sourceId);
  if (!source) throw Error("Missing complete XLSX article");
  const imported = JSON.parse(source.identification_json) as Record<
    string,
    any
  >;
  const identification = { ...current.identification! };
  for (const key of [
    "history",
    "alternatives",
    "previous",
    "secondary",
    "tags",
    "symbols",
  ])
    (identification as unknown as Record<string, unknown>)[key] = imported[key];
  identification.code = source.code;
  identification.family = source.family_id;
  identification.brandId = source.brand_id;
  identification.brand =
    catalog.directory.brand.find((brand) => brand.id === source.brand_id)
      ?.name ?? "";
  identification.kind = Number(source.kind);
  identification.model = source.model || identification.model;
  identification.sku = source.sku || identification.sku;
  identification.translation = source.translation || identification.translation;
  identification.refs = imported.refs.map(
    (ref: Identification["refs"][number]) => ({
      ...ref,
      note:
        current.identification!.refs.find(
          (old) => old.source === ref.source && old.value === ref.value,
        )?.note ?? "",
    }),
  );
  const answers = structuredClone(current.answers ?? []) as Answer[];
  const sourceAnswers = workbook.answers.filter(
    (row) => row.article_id === sourceId,
  );
  const groups = new Map<string, typeof sourceAnswers>();
  for (const row of sourceAnswers) {
    const key = row.answer_id;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  for (const [answerId, entries] of groups) {
    const property = entries[0].property_id;
    let answer = answers.find((row) => row.id === answerId);
    if (!answer) {
      answer = { id: answerId, property, cells: [] };
      answers.push(answer);
    }
    if (answer.property !== property)
      throw Error("Complete XLSX answer identity conflict");
    for (const entry of entries) {
      if (!entry.cell_json) continue;
      const cell = JSON.parse(entry.cell_json) as Cell;
      const old = answer.cells.find((value) => value.id === cell.id);
      const { meta: _oldMeta, ...oldPublic } = old ?? {};
      if (
        old?.meta?.locked &&
        JSON.stringify(oldPublic) !== JSON.stringify(cell)
      )
        throw Error("Protected complete XLSX cell changed");
      const same = old && JSON.stringify(oldPublic) === JSON.stringify(cell);
      const value: Cell = same
        ? { ...cell, meta: old.meta }
        : {
            ...cell,
            meta: { origin: "xlsx", method: "import", verification: "pending" },
          };
      const index = answer.cells.findIndex((row) => row.id === cell.id);
      if (index < 0) answer.cells.push(value);
      else answer.cells[index] = value;
    }
  }
  const existingPresentation = structuredClone(current.presentation);
  const presentation = workbook.presentations.find(
    (row) => row.article_id === sourceId,
  );
  if (presentation) {
    const applyText = (old: PresentationData["short"], value: string) =>
      value && value !== old.fr
        ? { ...old, fr: value, revision: old.revision + 1, confirmed: false }
        : old;
    existingPresentation.short = applyText(
      existingPresentation.short,
      presentation.short_fr,
    );
    if (
      presentation.short_en &&
      presentation.short_en !== existingPresentation.short.en
    )
      existingPresentation.short = {
        ...existingPresentation.short,
        en: presentation.short_en,
        confirmed: false,
      };
    for (const [locale, key] of [
      ["fr", "detail_fr_json"],
      ["en", "detail_en_json"],
    ] as const) {
      const raw = presentation[key];
      if (!raw || raw === "null") continue;
      const next = JSON.parse(raw) as PresentationData["detail"]["fr"];
      const old = existingPresentation.detail;
      if (JSON.stringify(old[locale]) !== JSON.stringify(next)) {
        const updated = {
          ...old,
          [locale]: next,
          revision: old.revision + 1,
          confirmed: false,
        };
        existingPresentation.detail = updated;
      }
    }
    const uses = JSON.parse(presentation.uses_json) as {
      id: string;
      shared: boolean;
      fr: string;
      en: string;
    }[];
    for (const incoming of uses) {
      if (!incoming.fr && !incoming.en) continue;
      const old = existingPresentation.uses.find(
        (use) => use.id === incoming.id,
      );
      const label: StoredUsage["label"] = old
        ? { ...old.label }
        : { fr: "", en: "", revision: 1, sourceRevision: 1, confirmed: false };
      if (incoming.fr && incoming.fr !== label.fr) {
        label.fr = incoming.fr;
        label.revision++;
        label.confirmed = false;
      }
      if (incoming.en && incoming.en !== label.en) {
        label.en = incoming.en;
        label.confirmed = false;
      }
      if (old) old.label = label;
      else
        existingPresentation.uses.push({
          id: incoming.id,
          shared: incoming.shared,
          label,
        });
    }
  }
  return {
    ...current,
    name: source.name || current.name,
    identification,
    impedance:
      source.impedance_ohm !== ""
        ? Number(source.impedance_ohm)
        : current.impedance,
    net_kg: source.net_kg !== "" ? Number(source.net_kg) : current.net_kg,
    answers,
    presentationEdit: { value: existingPresentation },
  };
}

export async function exportCompleteCatalogXlsx(catalog: Snapshot) {
  const articles = catalog.articles;
  const answerRows: (string | number | boolean | null)[][] = [];
  const imageRows: (string | number | boolean | null)[][] = [];
  const presentationRows: (string | number | boolean | null)[][] = [];
  for (const article of articles) {
    for (const [answerOrder, answer] of (article.answers ?? []).entries()) {
      if (!answer.cells.length) {
        answerRows.push([
          article.id,
          answer.property,
          answer.id,
          answerOrder,
          "",
          -1,
          "",
        ]);
        continue;
      }
      for (const [cellOrder, cell] of answer.cells.entries()) {
        const { meta: _privateProvenance, ...publicCell } = cell;
        answerRows.push([
          article.id,
          answer.property,
          answer.id,
          answerOrder,
          cell.id,
          cellOrder,
          json(publicCell),
        ]);
      }
    }
    const photo = article.image;
    if (photo)
      imageRows.push([
        article.id,
        photo.id,
        photo.hash,
        photo.source,
        photo.credit,
        photo.rights,
      ]);
    const detail = article.presentation.detail;
    const short = article.presentation.short;
    presentationRows.push([
      article.id,
      article.revision ?? 0,
      short.fr,
      short.en,
      json(detail.fr),
      json(detail.en),
      json(
        article.presentation.uses.map(({ id, shared, label }) => ({
          id,
          shared,
          fr: label.fr,
          en: label.en,
        })),
      ),
    ]);
  }
  const articleRows = articles.map((article) => {
    const identification = article.identification!;
    const publicIdentification = {
      reference: identification.reference,
      code: identification.code,
      history: identification.history,
      brand: identification.brand,
      brandId: identification.brandId,
      model: identification.model,
      translation: identification.translation,
      sku: identification.sku,
      alternatives: identification.alternatives,
      previous: identification.previous,
      family: identification.family,
      secondary: identification.secondary,
      tags: identification.tags,
      archived: identification.archived,
      kind: identification.kind,
      refs: identification.refs.map(({ source, value, url, obsolete }) => ({
        source,
        value,
        url,
        obsolete,
      })),
      symbols: identification.symbols,
    };
    return [
      article.id,
      article.revision ?? 0,
      article.code,
      article.name,
      identification.family,
      identification.brandId,
      identification.kind,
      identification.model,
      identification.sku,
      identification.translation,
      article.impedance,
      article.net_kg,
      json(publicIdentification),
    ];
  });
  return writeXlsx([
    {
      name: "Manifest",
      rows: [
        ["key", "value"],
        ["profile", "gear42.complete/1"],
        ["catalog_id", catalog.id],
        ["image_policy", "references-only; content is not included"],
        ["private_notes", "excluded"],
        ["proofs", "excluded"],
        [
          "system_properties",
          JSON.stringify([fieldIds.impedance, fieldIds.net_kg]),
        ],
      ],
    },
    {
      name: "Articles",
      rows: [
        [
          "article_id",
          "revision",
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
          "identification_json",
        ],
        ...articleRows,
      ],
    },
    {
      name: "Answers",
      rows: [
        [
          "article_id",
          "property_id",
          "answer_id",
          "answer_order",
          "cell_id",
          "cell_order",
          "cell_json",
        ],
        ...answerRows,
      ],
    },
    {
      name: "Presentation",
      rows: [
        [
          "article_id",
          "revision",
          "short_fr",
          "short_en",
          "detail_fr_json",
          "detail_en_json",
          "uses_json",
        ],
        ...presentationRows,
      ],
    },
    {
      name: "Images",
      rows: [
        ["article_id", "image_id", "sha256", "source", "credit", "rights"],
        ...imageRows,
      ],
    },
  ]);
}

const completeSheetNames = [
  "Manifest",
  "Articles",
  "Answers",
  "Presentation",
  "Images",
] as const;

export async function exportCompleteCatalogCsv(catalog: Snapshot) {
  const workbook = await readXlsx(await exportCompleteCatalogXlsx(catalog));
  return Object.fromEntries(
    workbook.sheets.map((sheet) => {
      const [headers, ...rows] = sheet.rows;
      const protectedRows =
        sheet.name !== "Articles"
          ? rows
          : rows.map((row) =>
              row.map((value, index) => {
                const header = headers[index];
                return ["code", "name", "model", "sku", "translation"].includes(
                  header,
                ) && /^[\u0000-\u0020]*(?:[=+@]|-(?:$|[^\d.]))/.test(value)
                  ? "'" + value
                  : value;
              }),
            );
      return [sheet.name + ".csv", writeCsv({ headers, rows: protectedRows })];
    }),
  );
}

export async function previewCompleteCatalogCsv(
  files: Record<string, string>,
  catalog: Snapshot,
) {
  if (
    Object.keys(files).sort().join("|") !==
    completeSheetNames
      .map((name) => name + ".csv")
      .sort()
      .join("|")
  )
    throw Error("Incomplete complete CSV bundle");
  const sheets = completeSheetNames.map((name) => {
    const parsed = parseCsv(files[name + ".csv"]);
    if (name === "Articles") {
      for (const field of ["code", "name", "model", "sku", "translation"]) {
        const index = parsed.headers.indexOf(field);
        if (index < 0) continue;
        for (const row of parsed.rows)
          if (
            row[index].startsWith("'") &&
            /^[\u0000-\u0020]*(?:[=+@]|-(?:$|[^\d.]))/.test(row[index].slice(1))
          )
            row[index] = row[index].slice(1);
      }
    }
    return { name, rows: [parsed.headers, ...parsed.rows] };
  });
  return previewCompleteCatalogXlsx(await writeXlsx(sheets), catalog);
}
