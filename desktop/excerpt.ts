import {
  makeRow,
  interval,
  numeric,
  renderCell,
  type Answer,
  type Meta,
} from "./answers";
import type { Directory } from "./directory";
import type { Effective } from "./nomenclature";
import type { Snapshot, Identification } from "./service";
import { fieldIds, uuid } from "./presentation";
import { compare, referenceNumber, formatNumber, project } from "./measures";

export type Reading = { value: string; meta?: Meta };
export type EvidenceLine = {
  source: string;
  line: string;
  position: string;
  method: "paste" | "file" | "pdf" | "catalog" | "assisted";
  date: string;
};
export type Decision = EvidenceLine & {
  alternatives?: EvidenceLine[];
  id: string;
  property: string;
  role?: string;
  name: string;
  previous: string;
  value: string;
  confidence: number;
  action: "accept" | "correct" | "reject" | "defer";
  createdProperty?: boolean;
  discovery?: boolean;
  physicalField?:
    | "width_mm"
    | "height_mm"
    | "depth_mm"
    | "net_weight_kg"
    | "dimensions_mm"
    | "dimensions_use_mm";
  reason: string;
};
const clean = (s: string) =>
  s.trim().normalize("NFC").toLowerCase().replace(/\s+/g, " ");
type Identity = Pick<Identification, "model" | "brand" | "sku">;
export function localLines(c: Snapshot, id: string, target: Identity) {
  const result: EvidenceLine[] = [];
  if (!target.brand.trim() || !target.model.trim()) return result;
  for (const a of c.articles) {
    const d = a.identification;
    if (
      !d ||
      a.id === id ||
      d.archived ||
      d.review !== 2 ||
      (["model", "brand", "sku"] as const).some(
        (k) => clean(d[k]) !== clean(target[k]),
      )
    )
      continue;
    const add = (line: string) =>
      result.push({
        line,
        source: a.code,
        position: "R" + a.revision,
        date: new Date().toISOString(),
        method: "catalog",
      });
    for (const row of a.answers ?? []) {
      const def = c.directory.dictionary.find((p) => p.id === row.property);
      const cell = row.cells[0];
      if (
        def &&
        numeric(def) &&
        !def.multiple &&
        def.form === "single" &&
        !def.policy.formula &&
        cell?.text
      )
        add(
          def.code +
            ": " +
            cell.text +
            " " +
            (c.directory.units.find((u) => u.id === cell.unit)?.symbol ?? ""),
        );
    }
    if (a.impedance != null) add("Impédance: " + a.impedance + " Ω");
  }
  return result;
}
export function suggestions(
  dir: Directory,
  rules: Effective[],
  answers: Answer[],
  excerpt: string,
  en: boolean,
  impedance?: Reading,
  identity?: Identity,
) {
  const lines = excerpt.split(/\r?\n/).slice(0, 500);
  const context = new Map<string, boolean>();
  const parsed = lines.map((line, index) => {
    if (line.length > 1000) return;
    const parts = line
      .trim()
      .split(/[;\t]/)
      .map((s) => s.trim());
    if (parts.length === 3 && /^[-+]?\d/.test(parts[1])) line = parts.join(" ");
    else if (parts.length === 4 && identity) {
      if (clean(parts[0]) !== clean(identity.model)) return;
      line = parts.slice(1).join(" ");
    } else if (parts.length === 2) line = parts.join(": ");
    const header = line.match(
      /^\s*(modèle|model|marque|brand|sku)\s*[:=]\s*(.*)$/i,
    );
    if (header && identity) {
      const key = /^mod/i.test(header[1])
        ? "model"
        : /^sku/i.test(header[1])
          ? "sku"
          : "brand";
      context.set(
        key,
        !!identity[key] && clean(header[2]) === clean(identity[key]),
      );
      return;
    }
    if ([...context.values()].includes(false)) return;
    const m = line.match(
      /^\s*(.+?)(?:\s*[:=]\s*|\s+)([+-]?\d+(?:[.,]\d+)?)\s*(.*?)\s*$/,
    );
    if (m)
      return {
        index,
        label: clean(m[1]),
        text: m[2],
        symbol: m[3].normalize("NFC"),
      };
  });
  const found = rules.flatMap((r) => {
    const p = r.property,
      imp = p.id === fieldIds.impedance;
    if (
      r.state !== "active" ||
      r.values.requirement === "na" ||
      p.id === fieldIds.net_kg ||
      !numeric(p) ||
      p.multiple ||
      p.form !== "single" ||
      p.policy.formula
    )
      return [];
    const names = [
      p.name,
      p.en,
      p.code,
      ...p.aliases.split(","),
      ...p.aliasesEn.split(","),
    ]
      .map(clean)
      .filter(Boolean);
    const row = answers.find((a) => a.property === p.id),
      old = row?.cells[0];
    const reference = dir.units.find(
      (u) => u.quantity === p.quantity && u.reference,
    );
    return parsed.flatMap((m) => {
      if (!m || !names.includes(m.label)) return [];
      const units = dir.units.filter(
        (u) =>
          u.quantity === p.quantity && u.symbol.normalize("NFC") === m.symbol,
      );
      if (p.quantity ? units.length !== 1 : !!m.symbol) return [];
      const unit = units[0],
        next = row ? structuredClone(row) : makeRow(p, dir),
        cell = next.cells[0];
      cell.text = m.text;
      cell.unit = unit?.id;
      try {
        const nominal = interval(dir, p, cell).nominal!;
        const normalized = reference ? project(nominal, reference) : nominal;
        const previous = imp
          ? impedance?.value
            ? impedance.value + " Ω"
            : ""
          : old
            ? renderCell(dir, old, en)
            : "";
        const same = imp
          ? !!impedance?.value &&
            referenceNumber(m.text, unit) === Number(impedance.value)
          : !!old?.text &&
            compare(interval(dir, p, old).nominal!, nominal) === 0n;
        return [
          {
            index: m.index,
            name: (en && p.en) || p.name,
            line: lines[m.index].trim(),
            previous,
            value:
              formatNumber(normalized, en ? "en" : "fr", 12) +
              (reference ? " " + reference.symbol : ""),
            exact: nominal.n + "/" + nominal.d,
            same,
            locked: !!(imp
              ? impedance?.meta?.locked
              : row?.meta?.locked || old?.meta?.locked),
            next,
            imp,
            confidence: [p.name, p.en, p.code].map(clean).includes(m.label)
              ? 2
              : 1,
            number: imp ? referenceNumber(m.text, unit) : undefined,
          },
        ];
      } catch {
        return [];
      }
    });
  });
  const counts = new Map<number, number>();
  for (const m of found) counts.set(m.index, (counts.get(m.index) ?? 0) + 1);
  return found.filter((m) => counts.get(m.index) === 1);
}
export function proof(d: Decision) {
  return {
    id: d.id,
    version: 1,
    reference: [d.source, d.position, d.date, d.line, d.reason]
      .filter(Boolean)
      .join(" · "),
  };
}
export function pendingMeta(meta: Meta | undefined, d: Decision): Meta {
  return {
    ...meta,
    source: undefined,
    origin: d.method === "assisted" ? "manufacturer" : meta?.origin,
    method: d.method === "assisted" ? "assisted_extraction" : "import",
    confidence: d.confidence,
    verification: "pending",
    proofs: [...(meta?.proofs ?? []), proof(d)],
  };
}
export function checkDecisions(
  list: Decision[],
  answers: Answer[],
  meta: Meta | undefined,
  validating: boolean,
) {
  if (
    !Array.isArray(list) ||
    list.length > 500 ||
    new Set(list.map((d) => d.id)).size !== list.length
  )
    throw Error("Invalid decisions");
  for (const d of list) {
    if (
      !uuid.test(d.id) ||
      (!uuid.test(d.property) &&
        !(
          d.discovery === true &&
          d.method === "assisted" &&
          !d.property.trim() &&
          (["reject", "defer"].includes(d.action) ||
            (!!d.physicalField && ["accept", "correct"].includes(d.action)))
        )) ||
      (d.role !== undefined && !uuid.test(d.role)) ||
      (d.physicalField !== undefined &&
        ![
          "width_mm",
          "height_mm",
          "depth_mm",
          "net_weight_kg",
          "dimensions_mm",
          "dimensions_use_mm",
        ].includes(d.physicalField)) ||
      ![d.source, d.line, d.position, d.name, d.value, d.date].every(
        (s) => typeof s === "string" && s.trim() && s.length <= 1000,
      ) ||
      !Number.isFinite(Date.parse(d.date)) ||
      !["accept", "correct", "reject", "defer"].includes(d.action) ||
      !["file", "pdf", "paste", "catalog", "assisted"].includes(d.method) ||
      ![1, 2].includes(d.confidence) ||
      (d.action === "correct" && !d.reason?.trim()) ||
      typeof d.previous !== "string" ||
      typeof d.reason !== "string" ||
      d.reason.length > 500
    )
      throw Error("Invalid proposal");
    if (
      d.alternatives &&
      (!Array.isArray(d.alternatives) ||
        !d.reason.trim() ||
        d.alternatives.length > 500 ||
        d.alternatives.some(
          (e) =>
            ![e.source, e.line, e.position, e.date, e.method].every(
              (s) => typeof s === "string" && s.trim() && s.length <= 1000,
            ),
        ))
    )
      throw Error("Invalid arbitration");
    if ((d.action === "accept" || d.action === "correct") && !d.physicalField) {
      const cells =
        d.property === fieldIds.impedance
          ? [meta]
          : answers
              .flatMap((answer) => answer.cells)
              .filter(
                (cell) =>
                  cell.property === d.property &&
                  (!d.role || cell.role === d.role),
              )
              .map((cell) => cell.meta);
      if (
        validating ||
        !cells.some(
          (cell) =>
            cell?.verification === "pending" &&
            cell.proofs?.some(
              (p) =>
                p.id === d.id &&
                p.version === 1 &&
                p.reference === proof(d).reference,
            ),
        )
      )
        throw Error("Proposal requires review");
    }
  }
}
